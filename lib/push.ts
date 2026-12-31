import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase-admin";
import { isWithinQuietHours } from "@/lib/quiet-hours";
import { sanitizeWindow } from "@/lib/agenda-engine";
import { sendNativePush } from "@/lib/native-push";
import { localizeForRecipient } from "@/lib/notification-i18n";
import { stripEmoji } from "@/lib/human-voice";

function initVapid() {
  if (
    process.env.VAPID_EMAIL &&
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
    process.env.VAPID_PRIVATE_KEY
  ) {
    webpush.setVapidDetails(
      process.env.VAPID_EMAIL,
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
  }
}

export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  url?: string,
  // "alarm" : traité différemment côté service worker (public/sw.js) — la
  // notif reste affichée tant qu'elle n'est pas fermée (requireInteraction),
  // vibre, et surtout déclenche un vrai son d'alarme joué en boucle dans
  // l'appli si un onglet est ouvert (Notification.silent seul ne "sonne"
  // pas vraiment, juste un bip discret du système). Voir components/ui/AlarmPlayer.tsx.
  type?: "alarm",
  // Id du schedule_blocks concerné — uniquement utile pour type "alarm" :
  // transmis jusqu'au bouton "Arrêter" (AlarmPlayer) et à l'action
  // "stop-alarm" de la notification (sw.js) pour qu'ils puissent acquitter
  // le bon bloc via /api/client/schedule-blocks/ack-alarm et stopper
  // l'escalade (voir app/api/cron/schedule-block-notify).
  blockId?: string
): Promise<{ ok: boolean; reason?: string }> {
  try {
    initVapid();
    const supabase = createAdminClient();
    // Dans la langue du destinataire, web comme natif (voir lib/notification-i18n.ts).
    ({ title, body } = await localizeForRecipient(userId, title, body));
    // Sans emoji (09/12), après la traduction dont les clés en contiennent.
    title = stripEmoji(title);
    body = stripEmoji(body);

    // .maybeSingle(), pas .single() : l'immense majorité des utilisateurs
    // n'ont aucune ligne ici (push jamais activé), un cas normal et attendu,
    // pas une erreur. Avec .single(), PostgREST répond 406 sur 0 ligne — sans
    // vérifier `error` (juste `data`), un appelant qui ne teste que
    // `reason === "no subscription"` (voir weekly-reengagement) ratait ce
    // cas et ne repartait jamais sur le repli email. Trouvé en creusant
    // pourquoi last_reengagement_notified_at n'était renseigné pour AUCUN
    // client après un mois de cron hebdomadaire, alors que les emails de
    // vérification (même sendBrevoEmail) arrivent bien à tout le monde.
    // Tous les appareils de la personne (un abonnement par appareil).
    const [{ data: subs }, { data: own }] = await Promise.all([
      supabase.from("push_subscriptions").select("id, subscription, quiet_hours_start, quiet_hours_end").eq("user_id", userId),
      supabase.from("user_settings").select("timezone, agenda_day_start, agenda_day_end").eq("user_id", userId).maybeSingle(),
    ]);
    const all = (subs ?? []) as { id: string; subscription: unknown; quiet_hours_start: number | null; quiet_hours_end: number | null }[];
    const data = all[0] ?? null;

    // Appli native (iOS/Android) : envoyée en plus du push web, en
    // respectant les mêmes heures de silence (sauf réveil).
    const quiet =
      type !== "alarm" &&
      isWithinQuietHours(data?.quiet_hours_start, data?.quiet_hours_end, new Date(), {
        tz: own?.timezone,
        awake: own?.agenda_day_start == null ? null : sanitizeWindow(own.agenda_day_start, own.agenda_day_end),
      });
    const nativeSent = quiet ? 0 : await sendNativePush(userId, { title, body, url, type, blockId }).catch(() => 0);

    if (!data?.subscription) {
      return nativeSent > 0 ? { ok: true } : { ok: false, reason: "no subscription" };
    }

    // Item 50 : coupe uniquement le push (qui sonne/vibre) — la notif
    // in-app (cloche) est enregistrée séparément par notifyUser() et n'est
    // jamais affectée, elle attendra que l'utilisateur rouvre l'appli.
    // Reason distincte de "no subscription" : les appelants qui font un
    // repli email sur cette chaîne précise (ex. weekly-reengagement) ne
    // doivent pas changer de comportement ici.
    //
    // JAMAIS pour un réveil (type "alarm") : les heures de silence existent
    // pour ne pas déranger PENDANT le sommeil, exactement la plage horaire
    // où un réveil doit justement sonner. Sans cette exception, un réveil
    // programmé à 6h avec des heures de silence couvrant 6h (ex. 22h-7h,
    // le défaut) ne partirait jamais — bug réel trouvé en creusant le
    // retour direct 2026-09-09 "je me suis pas reveiller".
    if (quiet) {
      return { ok: false, reason: "quiet hours" };
    }

    // Retour direct 2026-09-09 ("la notif de 17h n'est jamais arrivée") :
    // les logs pg_cron/pg_net confirment que ce cron a bien tourné à
    // l'heure et que webpush.sendNotification n'a jamais levé d'erreur
    // (FCM a donc accepté le message) — le problème n'est pas ici. Mais par
    // défaut web-push n'envoie aucun header Urgency, et sans lui Android
    // peut légitimement repousser la remise en Doze/économie de batterie
    // (FCM ne traite en priorité que les messages marqués high-priority).
    // Pour tout ce qui est daté (repas, réveil, live), une notif qui arrive
    // en retard ou jamais est aussi inutile qu'une notif jamais envoyée :
    // urgency "high" demande une remise immédiate, et un TTL court évite
    // qu'un envoi resté en attente ne "rattrape" son retard bien après coup
    // (une notif "repas 17h" livrée à 19h n'a plus de sens).
    // sentAt : le service worker renvoie un accusé de réception (voir
    // /api/push/ack) pour mesurer le retard réel de livraison sur l'appareil.
    const sentAt = Date.now();
    const payload = JSON.stringify({ title, body, url: url ?? "/", type, blockId, sentAt });
    let delivered = 0;
    let lastError: unknown = null;
    for (const sub of all) {
      try {
        await webpush.sendNotification(sub.subscription as webpush.PushSubscription, payload, { urgency: "high", TTL: type === "alarm" ? 1800 : 900 });
        delivered++;
        await supabase.from("push_subscriptions").update({ last_sent_at: new Date(sentAt).toISOString() }).eq("id", sub.id);
      } catch (e) {
        const code = (e as { statusCode?: number })?.statusCode;
        // Appareil désabonné (404/410) : on l'oublie, les autres continuent.
        if (code === 404 || code === 410) await supabase.from("push_subscriptions").delete().eq("id", sub.id);
        else lastError = e;
      }
    }
    if (delivered > 0 || nativeSent > 0) return { ok: true };
    if (lastError) throw lastError;
    return { ok: false, reason: "subscription expired, removed" };
  } catch (e) {
    // Retour direct 2026-09-10 ("le réveil n'a pas sonné, aucune notif de
    // toute la journée") : cette erreur était avalée ici SANS AUCUNE trace
    // (ni log, ni champ consulté par l'appelant), impossible à diagnostiquer
    // après coup. web-push répond 404/410 quand l'endpoint est mort côté
    // navigateur/OS (désinstallation, OS réinitialisé, abonnement expiré) —
    // dans ce cas précis, la ligne push_subscriptions est definitivement
    // inutile et redemandera à chaque envoi : on la supprime pour que
    // PushPermission / PermissionsCard détectent l'absence d'abonnement et
    // proposent une réactivation, plutôt que d'échouer en boucle en silence.
    const statusCode = (e as { statusCode?: number })?.statusCode;
    const reason = e instanceof Error ? e.message : "unknown";
    console.error(`sendPushToUser failed for user ${userId} (type=${type ?? "normal"}):`, statusCode ?? "", reason);

    if (statusCode === 404 || statusCode === 410) {
      try {
        const supabase = createAdminClient();
        await supabase.from("push_subscriptions").delete().eq("user_id", userId);
      } catch {
        // best-effort, l'échec initial reste la priorité à faire remonter
      }
      return { ok: false, reason: "subscription expired, removed" };
    }

    return { ok: false, reason };
  }
}
