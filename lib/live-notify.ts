// Email "Un appel a été programmé" envoyé au client invité à un live en
// tête-à-tête. Module serveur simple (pas "use server") : il n'est donc
// jamais exposé comme server action appelable depuis un navigateur, seul
// createLiveEvent (qui a déjà vérifié le coach et son client) l'appelle.
//
// Pourquoi il ne passe plus par notifyClientNewLiveEvent
// (ancien app/actions/notifications.ts, supprimé depuis) : ce dernier formatait l'horaire sans
// fuseau, donc en UTC sur Vercel, et l'email annonçait 16:00 pour un live
// à 18:00. L'horaire est désormais formaté ici, côté appelant, en heure de
// Paris (voir lib/live-time.ts).
import { sendBrevoEmail } from "@/utils/brevo";
import { escapeHtml } from "@/lib/sanitize";
import { formatLiveDateTime } from "@/lib/live-time";
import { wrapBrandedEmail } from "@/lib/email-shell";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app";

export async function sendLiveScheduledEmail(params: {
  to: string;
  clientName: string;
  title: string;
  startsAt: string;
}): Promise<boolean> {
  const firstName = params.clientName.trim().split(" ")[0] ?? "";
  const dateLabel = formatLiveDateTime(params.startsAt);
  // Titre et prénom viennent de saisies libres : échappés avant d'entrer
  // dans le HTML de l'email. Le sujet est du texte brut, pas du HTML.
  return sendBrevoEmail({
    to: params.to,
    subject: `Appel programmé : ${params.title} (${dateLabel})`,
    htmlContent: wrapBrandedEmail(`
        <h2 style="color:#29141E;margin-top:0;">📅 Un appel a été programmé</h2>
        <p>Bonjour${firstName ? ` ${escapeHtml(firstName)}` : ""},</p>
        <p>Ton coach a programmé <strong style="color:#29141E;">${escapeHtml(params.title)}</strong> le ${escapeHtml(dateLabel)} (heure de Paris).</p>
        <p style="color:#7A5F6B;font-size:13px;">La salle ouvre 10 minutes avant le début, depuis ton espace Live.</p>
        <a href="${APP_URL}/dashboard/client/live"
           style="background:#C43D6E;color:white;padding:12px 24px;border-radius:999px;
                  text-decoration:none;display:inline-block;margin-top:16px;font-weight:600;">
          Voir le détail
        </a>
      `),
  });
}
