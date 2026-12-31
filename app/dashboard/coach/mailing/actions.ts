"use server";

import { fillFirstName } from "@/lib/mail-text";
import { isRealAccount } from "@/lib/internal-accounts";
import { requireCoach } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { sendBrevoEmail } from "@/utils/brevo";
import { escapeLikePattern } from "@/lib/sanitize";
import {
  sendCoachCampaign,
  getCoachClientsForMailing,
  getBrevoLists,
  wrapBrandedEmail,
  type BrevoListSummary,
} from "@/lib/brevo-mailing";
import { refreshMailingStats, refreshManyMailingStats, type CampaignStats } from "@/lib/brevo-stats";
import { audienceToStorageKey, storageKeyToAudience, type MailingAudience } from "@/lib/mailing-audience";
import { revalidatePath } from "next/cache";

// Axe 2 (VISION.md) : mailing par coach.
//
// Mailing v2 (2026-08-18) : suite de l'audit (MASTERCLASS.md Axe V) et du
// retour direct de l'utilisateur — dupliquer un envoi, programmer, aperçu,
// bannière de marque automatique, et une audience choisie plutôt que
// toujours "mes clients actifs" (tous les membres / les coachs / une liste
// Brevo existante, réservé au propriétaire de la plateforme : ces
// audiences dépassent le périmètre d'un coach sur ses propres clients).

function validate(subject: string, htmlContent: string): string | null {
  if (!subject.trim()) return "Sujet requis.";
  if (subject.length > 150) return "Sujet trop long (150 caractères max).";
  if (!htmlContent.trim()) return "Message requis.";
  if (htmlContent.length > 20000) return "Message trop long.";
  return null;
}

// Les audiences au-delà de "mes clients actifs" touchent des personnes qui
// ne sont pas les propres clients du coach appelant — réservées au
// propriétaire de la plateforme, comme le reste des écrans multi-coach.
async function ensureAudienceAllowed(userId: string, audience: MailingAudience): Promise<string | null> {
  if (audience.type === "mes_clients_actifs") return null;
  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("is_platform_owner").eq("id", userId).maybeSingle();
  if (!(profile as { is_platform_owner: boolean | null } | null)?.is_platform_owner) {
    return "Cette audience est réservée au propriétaire de la plateforme.";
  }
  return null;
}

// audienceKey optionnel : "tous_les_membres"/"coachs" comptent un univers
// différent de "mes clients actifs" (voir ensureAudienceAllowed pour la
// même restriction appliquée à l'envoi réel). "liste_..." n'a pas besoin
// d'appel ici : le composeur a déjà totalSubscribers depuis brevoLists.
export async function getMailingRecipientCount(audienceKey: string = "mes_clients_actifs"): Promise<{ count: number; error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { count: 0, error: guard.error };

  const audience = storageKeyToAudience(audienceKey);
  const audienceError = await ensureAudienceAllowed(guard.userId, audience);
  if (audienceError) return { count: 0, error: audienceError };

  if (audience.type === "liste_existante") return { count: 0 };

  const admin = createAdminClient();
  if (audience.type === "tous_les_membres") {
    const { data } = await admin.from("profiles").select("email, is_ai_coach").eq("role", "client").not("email", "is", null);
    return { count: (data ?? []).filter(isRealAccount).length };
  }
  if (audience.type === "coachs") {
    const { data } = await admin.from("profiles").select("email, is_ai_coach").eq("role", "coach").not("email", "is", null);
    return { count: (data ?? []).filter(isRealAccount).length };
  }

  const clients = await getCoachClientsForMailing(guard.userId);
  return { count: clients.length };
}

// Listes Brevo déjà existantes (dont la newsletter historique), pour le
// sélecteur d'audience "liste Brevo existante" — réservé au propriétaire de
// la plateforme (voir ensureAudienceAllowed), pas la peine d'exposer un
// appel API Brevo à un coach qui n'en a de toute façon pas l'usage.
export async function getBrevoListsForComposer(): Promise<{ lists: BrevoListSummary[]; isPlatformOwner: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { lists: [], isPlatformOwner: false };

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("is_platform_owner").eq("id", guard.userId).maybeSingle();
  const isPlatformOwner = !!(profile as { is_platform_owner: boolean | null } | null)?.is_platform_owner;
  if (!isPlatformOwner) return { lists: [], isPlatformOwner: false };

  return { lists: await getBrevoLists(), isPlatformOwner: true };
}

// Envoi de test : sur soi-même uniquement, via l'email transactionnel déjà
// éprouvé (pas la voie campagne) — pour vérifier le rendu avant un vrai
// envoi. Habillé avec la même bannière de marque que l'envoi réel, pour
// que le test soit un vrai aperçu.
export async function sendTestMailing(subject: string, htmlContent: string): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const err = validate(subject, htmlContent);
  if (err) return { error: err };

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("email, full_name").eq("id", guard.userId).maybeSingle();
  const me = profile as { email: string | null; full_name: string | null } | null;
  if (!me?.email) return { error: "Email introuvable sur ton profil." };

  const ok = await sendBrevoEmail({ to: me.email, subject: `[TEST] ${fillFirstName(subject, me.full_name)}`, htmlContent: wrapBrandedEmail(fillFirstName(htmlContent, me.full_name)) });
  if (!ok) return { error: "Échec de l'envoi du test." };
  return { success: true };
}

export async function sendMailingToClients(
  subject: string,
  htmlContent: string,
  audienceKey: string = "mes_clients_actifs",
  scheduledAt?: string
): Promise<{ error?: string; success?: boolean; recipientCount?: number; failedSyncCount?: number; scheduled?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const err = validate(subject, htmlContent);
  if (err) return { error: err };

  const audience = storageKeyToAudience(audienceKey);
  const audienceError = await ensureAudienceAllowed(guard.userId, audience);
  if (audienceError) return { error: audienceError };

  if (scheduledAt) {
    const target = new Date(scheduledAt);
    if (isNaN(target.getTime()) || target.getTime() <= Date.now()) {
      return { error: "La date de programmation doit être dans le futur." };
    }
  }

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("full_name").eq("id", guard.userId).maybeSingle();
  const coachName = (profile as { full_name: string | null } | null)?.full_name ?? "Coach";
  const brandedHtml = wrapBrandedEmail(htmlContent, { unsubscribe: true });

  try {
    const { recipientCount, campaignId, failedSyncCount, scheduled } = await sendCoachCampaign(
      guard.userId,
      coachName,
      subject,
      brandedHtml,
      audience,
      scheduledAt
    );
    if (recipientCount === 0) return { error: "Aucun destinataire à qui envoyer pour cette audience." };

    await admin.from("coach_mailings").insert({
      coach_id: guard.userId,
      subject,
      html_content: htmlContent,
      audience: audienceToStorageKey(audience),
      scheduled_at: scheduledAt ?? null,
      recipient_count: recipientCount,
      brevo_campaign_id: campaignId,
      status: scheduled ? "scheduled" : "sent",
    });

    revalidatePath("/dashboard/coach/mailing");
    return { success: true, recipientCount, failedSyncCount, scheduled };
  } catch (e) {
    await admin.from("coach_mailings").insert({
      coach_id: guard.userId,
      subject,
      html_content: htmlContent,
      audience: audienceToStorageKey(audience),
      recipient_count: 0,
      status: "failed",
    });
    revalidatePath("/dashboard/coach/mailing");
    return { error: e instanceof Error ? e.message : "Erreur lors de l'envoi." };
  }
}

// Retour direct 2026-09-10 ("mets-moi des templates prêts à envoyer à qui
// je veux en un clic") : recherche d'UNE personne précise (nom ou email),
// pour un envoi 1-1 plutôt qu'un segment entier. Un coach standard ne
// cherche que parmi SES clients (même périmètre que "mes clients actifs"
// ailleurs sur cette page) ; le propriétaire de la plateforme cherche
// parmi tout le monde (membres et coachs confondus).
export interface MailingContactResult {
  id: string;
  name: string;
  email: string;
  role: string;
}

export async function searchMailingContacts(query: string): Promise<MailingContactResult[]> {
  const guard = await requireCoach();
  if (!guard.ok) return [];

  const q = query.trim();
  if (q.length < 2) return [];

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("is_platform_owner").eq("id", guard.userId).maybeSingle();
  const isPlatformOwner = !!(profile as { is_platform_owner: boolean | null } | null)?.is_platform_owner;

  // Virgules et parenthèses séparent les conditions d'un .or() : retirées.
  const pattern = `%${escapeLikePattern(q.replace(/[,()*"]/g, " ").trim())}%`;
  let builder = admin
    .from("profiles")
    .select("id, full_name, email, role")
    .not("email", "is", null)
    .or(`full_name.ilike.${pattern},email.ilike.${pattern}`)
    .limit(10);

  // Même restriction que le reste du composeur : un coach ne peut cibler
  // que ses propres clients par ce chemin, jamais un tiers au hasard.
  if (!isPlatformOwner) builder = builder.eq("coach_id", guard.userId).eq("role", "client");

  const { data } = await builder;
  return ((data ?? []) as { id: string; full_name: string | null; email: string; role: string }[]).map((r) => ({
    id: r.id,
    name: r.full_name ?? r.email,
    email: r.email,
    role: r.role,
  }));
}

// Envoi 1-1 : jamais via le circuit campagne/liste Brevo (sendCoachCampaign)
// — un envoi transactionnel direct (même mécanisme que sendTestMailing,
// déjà éprouvé), instantané, sans créer ni gérer de liste Brevo pour une
// seule personne.
export async function sendSingleMailing(
  subject: string,
  htmlContent: string,
  contactId: string
): Promise<{ error?: string; success?: boolean; recipientCount?: number }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const err = validate(subject, htmlContent);
  if (err) return { error: err };

  const admin = createAdminClient();
  const { data: coachProfile } = await admin
    .from("profiles")
    .select("is_platform_owner")
    .eq("id", guard.userId)
    .maybeSingle();
  const isPlatformOwner = !!(coachProfile as { is_platform_owner: boolean | null } | null)?.is_platform_owner;

  let contactQuery = admin.from("profiles").select("id, full_name, email, coach_id, role").eq("id", contactId);
  if (!isPlatformOwner) contactQuery = contactQuery.eq("coach_id", guard.userId).eq("role", "client");
  const { data: contact } = await contactQuery.maybeSingle();
  const target = contact as { id: string; full_name: string | null; email: string | null; coach_id: string | null; role: string } | null;
  if (!target?.email) return { error: "Contact introuvable ou hors de ton périmètre." };

  const ok = await sendBrevoEmail({ to: target.email, subject: fillFirstName(subject, target.full_name), htmlContent: wrapBrandedEmail(fillFirstName(htmlContent, target.full_name)) });
  if (!ok) {
    await admin.from("coach_mailings").insert({
      coach_id: guard.userId,
      subject,
      html_content: htmlContent,
      audience: `contact_${target.id}:${target.full_name ?? target.email}`,
      recipient_count: 0,
      status: "failed",
    });
    revalidatePath("/dashboard/coach/mailing");
    return { error: "Échec de l'envoi." };
  }

  await admin.from("coach_mailings").insert({
    coach_id: guard.userId,
    subject,
    html_content: htmlContent,
    audience: `contact_${target.id}:${target.full_name ?? target.email}`,
    recipient_count: 1,
    status: "sent",
  });

  revalidatePath("/dashboard/coach/mailing");
  return { success: true, recipientCount: 1 };
}

// Suivi de performance (2026-09-16) : lecture à la demande de l'API Brevo
// (jamais au chargement de la page, voir lib/brevo-stats.ts) — un coach ne
// peut rafraîchir que ses propres envois, d'où le .eq("coach_id", ...)
// même si createAdminClient() contourne la RLS.
export async function refreshMailingStatsAction(
  mailingId: string
): Promise<{ stats?: CampaignStats; fetchedAt?: string; error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const admin = createAdminClient();
  const { data } = await admin
    .from("coach_mailings")
    .select("id, brevo_campaign_id")
    .eq("id", mailingId)
    .eq("coach_id", guard.userId)
    .maybeSingle();
  const row = data as { id: string; brevo_campaign_id: number | null } | null;
  if (!row) return { error: "Envoi introuvable." };
  if (!row.brevo_campaign_id) {
    return { error: "Pas de campagne Brevo associée à cet envoi (envoi direct à une personne, sans statistiques)." };
  }

  const stats = await refreshMailingStats(row.id, row.brevo_campaign_id);
  if (!stats) return { error: "Impossible de récupérer les statistiques Brevo pour le moment. Réessaie plus tard." };

  revalidatePath("/dashboard/coach/mailing");
  return { stats, fetchedAt: new Date().toISOString() };
}

// Rafraîchit d'un coup les envois récents de l'historique (jusqu'à 10)
// plutôt que de cliquer campagne par campagne — reste séquentiel côté
// lib/brevo-stats.ts (voir refreshManyMailingStats pour le rate-limit
// Brevo, même logique que syncClientsToList dans lib/brevo-mailing.ts).
export async function refreshAllMailingStatsAction(): Promise<{ updated?: number; failed?: number; error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const admin = createAdminClient();
  const { data } = await admin
    .from("coach_mailings")
    .select("id, brevo_campaign_id")
    .eq("coach_id", guard.userId)
    .eq("status", "sent")
    .not("brevo_campaign_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(10);

  const rows = (data ?? []) as { id: string; brevo_campaign_id: number | null }[];
  const toRefresh = rows
    .filter((r) => r.brevo_campaign_id != null)
    .map((r) => ({ id: r.id, brevoCampaignId: r.brevo_campaign_id as number }));
  if (toRefresh.length === 0) return { updated: 0, failed: 0 };

  const { updated, failed } = await refreshManyMailingStats(toRefresh);

  revalidatePath("/dashboard/coach/mailing");
  return { updated, failed };
}
