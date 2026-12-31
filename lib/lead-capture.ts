// Capture d'un lead : sur un guide ouvert avec le lien reçu en DM
// (app/ressources/actions.ts) ou à la fin du diagnostic
// (app/diagnostic/actions.ts). Écrit en base avec le client admin (aucune
// session à ce stade), route le lead vers un setter, envoie le guide ou le
// résultat par email. La newsletter et la relance commerciale ne partent
// que si la personne a coché la case (consentement distinct, chantier Notion 48).
import { routeInboundLead } from "@/lib/staff-automation";
import { createAdminClient } from "@/lib/supabase-admin";
import { sendBrevoEmail, addBrevoContactToList, NEWSLETTER_LIST_ID } from "@/utils/brevo";
import { wrapBrandedEmail } from "@/lib/mailing-audience";
import { getLeadMagnet } from "@/lib/lead-magnets";
import { guideUrlWithKey } from "@/lib/guide-access";
import { maybeSendLeadQualification } from "@/lib/lead-qualification";
import { escapeHtml } from "@/lib/sanitize";
import { EATING_WATCH_PUBLIC } from "@/lib/eating-safety";
import type { DiagnosticResult } from "@/lib/diagnostic";
import { DIAGNOSTIC_LEAD_SLUG } from "@/lib/lead-followup";
import { pushFounder } from "@/lib/admin-notify";
import { notifyUser } from "@/lib/notify";
import { LEAD_ORIGIN_PLATFORMS, normalizeLeadPlatform, platformFromReferrerHost, UUID_RE, type LeadOriginInput, type LeadOriginPlatform } from "@/lib/lead-origin";
import { after } from "next/server";
import { APP_URL } from "@/lib/app-url";
import { GUIDE_PRICE_LABEL } from "@/lib/guide-price";
import { GUIDE_BOUGHT_SOURCE, GUIDE_PENDING_SOURCE } from "@/lib/guide-sale";

// Origine envoyée par le navigateur (voir lib/lead-origin.ts) : jamais crue
// telle quelle. Plateforme ramenée à la liste connue, script vérifié en base
// (un id inventé est ignoré), hôte du referrer tronqué.
async function resolveOrigin(
  supabase: ReturnType<typeof createAdminClient>,
  origin: LeadOriginInput | null | undefined
): Promise<{ origin_platform: string | null; origin_script_id: string | null; origin_referrer: string | null }> {
  const referrer = typeof origin?.referrer === "string" && /^[a-z0-9.-]{1,120}$/i.test(origin.referrer) ? origin.referrer.toLowerCase() : null;
  let scriptId: string | null = null;
  let scriptPlatform: string | null = null;
  if (typeof origin?.scriptId === "string" && UUID_RE.test(origin.scriptId)) {
    const { data } = await supabase.from("coach_scripts").select("id, platform").eq("id", origin.scriptId).maybeSingle();
    if (data) {
      scriptId = data.id as string;
      scriptPlatform = (data.platform as string | null) ?? null;
    }
  }
  const platform =
    normalizeLeadPlatform(typeof origin?.platform === "string" ? origin.platform : null) ??
    normalizeLeadPlatform(scriptPlatform) ??
    platformFromReferrerHost(referrer);
  return { origin_platform: platform, origin_script_id: scriptId, origin_referrer: referrer };
}

export async function captureLead({
  slug,
  email,
  phone,
  origin,
  source,
  newsletterOptIn = false,
  leadId,
}: {
  slug: string;
  email: string;
  phone: string | null;
  origin?: LeadOriginInput | null;
  /** « guide_a_payer » : l'email est gardé, rien n'est livré (lib/guide-sale.ts). */
  source: "ressources_public" | typeof GUIDE_PENDING_SOURCE | typeof GUIDE_BOUGHT_SOURCE;
  /** Case « recevoir la newsletter » cochée. Jamais déduite du téléchargement. */
  newsletterOptIn?: boolean;
  /** Achat : le contact de l'étape 1, ou un identifiant tiré du paiement. Le doublon est refusé par la base. */
  leadId?: string;
}): Promise<{ error?: string; leadId?: string; already?: boolean }> {
  const bought = source === GUIDE_BOUGHT_SOURCE;
  const pending = source === GUIDE_PENDING_SOURCE;
  const magnet = await getLeadMagnet(slug);
  if (!magnet) return { error: "Contenu introuvable." };

  try {
    const supabase = createAdminClient();
    const originFields = await resolveOrigin(supabase, origin);

    // Le même email revient sur le même guide sans avoir payé : même fiche.
    if (pending) {
      const { data: again } = await supabase
        .from("leads").select("id").eq("email", email).eq("lead_magnet_slug", slug).eq("source", GUIDE_PENDING_SOURCE)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (again) {
        if (newsletterOptIn) await joinNewsletter(supabase, again.id as string, email, slug);
        return { leadId: again.id as string, already: true };
      }
    }

    // Elle paie : sa fiche « pas encore payé » devient « acheté ». Stripe et la page
    // de retour arrivent ensemble, un seul des 2 fait passer la ligne.
    const upgraded = bought && leadId
      ? (await supabase.from("leads").update({ source: GUIDE_BOUGHT_SOURCE }).eq("id", leadId).eq("source", GUIDE_PENDING_SOURCE).select("id").maybeSingle()).data
      : null;

    const { data: leadRow, error } = upgraded ? { data: upgraded, error: null } : await supabase
      .from("leads")
      .insert({
        ...(leadId ? { id: leadId } : {}),
        lead_magnet_slug: slug,
        email: email || null,
        phone,
        source,
        ...originFields,
      })
      .select("id")
      .single();
    if (leadId && error?.code === "23505") return { leadId, already: true };
    if (error) return { error: "Erreur lors de l'enregistrement, réessaie." };

    // Le lead part directement dans le CRM d'un setter (voir
    // lib/staff-automation.ts). Sans setter actif, rien ne se passe : le
    // lead reste visible dans Administration > Leads.
    await routeInboundLead({
      source: "lead_magnet",
      externalId: `${upgraded ? "leadachat" : "leadmagnet"}:${leadRow.id}`,
      name: null,
      email: email || null,
      phone,
      stage: "nouveau",
      summary: `${bought ? `A acheté (${GUIDE_PRICE_LABEL})` : pending ? "A laissé son email, pas encore payé," : "A ouvert"} le guide "${magnet.title}".${originFields.origin_platform ? ` Arrivé depuis : ${LEAD_ORIGIN_PLATFORMS[originFields.origin_platform as LeadOriginPlatform] ?? originFields.origin_platform}.` : ""}`,
    });

    // Le propriétaire du guide le sait tout de suite (2026-10-13, retour
    // direct : « que j'aie direct les infos »). Guide officiel : le
    // fondateur ; guide d'un coach tiers : ce coach.
    const leadBody = `${email || phone || "Contact"} · guide « ${magnet.title} »${originFields.origin_platform ? ` · depuis ${LEAD_ORIGIN_PLATFORMS[originFields.origin_platform as LeadOriginPlatform] ?? originFields.origin_platform}` : ""}`;
    if (magnet.isOfficial) {
      pushFounder({ title: bought ? `Guide vendu, ${GUIDE_PRICE_LABEL}` : pending ? "🧲 Nouvel email, guide pas encore payé" : "🧲 Nouveau lead", body: leadBody, url: "/dashboard/coach/admin/leads" }).catch(() => {});
    } else {
      const { data: owner } = await supabase.from("lead_magnets").select("coach_id").eq("slug", slug).maybeSingle();
      if (owner?.coach_id) {
        after(() => notifyUser(owner.coach_id as string, { type: "lead_captured", title: "🧲 Nouveau lead", body: leadBody, url: "/dashboard/coach/ressources" }).catch(() => {}));
      }
    }

    const optedIn = !!email && newsletterOptIn;
    // Déjà fait à l'étape de l'email quand la fiche vient de là.
    if (optedIn && !upgraded) await joinNewsletter(supabase, leadRow.id as string, email, slug);

    if (email && !pending) {
      const appUrl = APP_URL;
      // Titre injecté dans du HTML : échappé (un titre de lead magnet de
      // coach tiers est une saisie libre). Le sujet reste du texte brut.
      const safeTitle = escapeHtml(magnet.title);
      const magnetUrl = guideUrlWithKey(appUrl, slug);
      after(() => sendBrevoEmail({
        to: email,
        subject: `${magnet.title} : ton contenu EP Coaching`,
        htmlContent: wrapBrandedEmail(`
          <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#C43D6E;">Ton guide</p>
          <h1 style="margin:0 0 16px;font-size:20px;font-weight:600;color:#29141E;line-height:1.3;">${safeTitle}</h1>
          <p style="margin:0 0 4px;">Il est ouvert. Tu peux y revenir quand tu veux avec ce bouton.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0;"><tr><td style="border-radius:999px;background:#C43D6E;"><a href="${magnetUrl}" style="display:inline-block;padding:13px 30px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">Lire le guide</a></td></tr></table>
          ${bought ? `<p style="margin:0 0 4px;color:#3B2530;">Payé : ${GUIDE_PRICE_LABEL}. Vendu par Emmanuel Peccoux EI, Annecy, TVA non applicable, article 293 B du CGI. Tu as 14 jours pour changer d'avis : réponds à cet email et je te rembourse. <a href="${appUrl}/legal/cgv" style="color:#C43D6E;">Conditions de vente</a></p>` : ""}
          ${optedIn ? `<p style="margin:0 0 4px;color:#3B2530;">Tu recevras aussi un email court par jour, avec une chose à faire le jour même. Tu te désabonnes en un clic.</p>` : ""}
          <p style="margin:16px 0 4px;">Et si tu veux un vrai suivi, l'appli est en essai gratuit.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 0;"><tr><td style="border-radius:999px;border:1px solid #F3D9E2;"><a href="${appUrl}/auth/client" style="display:inline-block;padding:12px 28px;font-size:15px;font-weight:600;color:#C43D6E;text-decoration:none;border-radius:999px;">Créer mon compte</a></td></tr></table>
        `),
      }).catch(() => {}));

      // Relance commerciale (agent Setter, lib/lead-qualification.ts) seulement avec
      // la case cochée, et jamais avant le paiement : elle parle du guide lu.
      if (optedIn && leadRow) {
        after(() => maybeSendLeadQualification(leadRow.id, email, magnet.title).catch(() => {}));
      }
    }

    return { leadId: leadRow.id as string };
  } catch (e) {
    console.error("captureLead error:", e);
    return { error: "Erreur inattendue, réessaie." };
  }
}

/** Case cochée : trace du consentement (date et point d'entrée), puis la liste. */
async function joinNewsletter(supabase: ReturnType<typeof createAdminClient>, leadId: string, email: string, slug: string) {
  await supabase
    .from("leads")
    .update({ newsletter_consent_at: new Date().toISOString(), newsletter_consent_source: `guide:${slug}` })
    .eq("id", leadId)
    .then(() => {}, () => {});
  after(() => addBrevoContactToList(email, NEWSLETTER_LIST_ID).catch(() => {}));
}

/** Fin du diagnostic : le lead entre dans le CRM et reçoit son résultat par email. */
export async function captureDiagnostic({ email, origin, result }: { email: string; origin?: LeadOriginInput | null; result: DiagnosticResult }): Promise<{ error?: string }> {
  try {
    const supabase = createAdminClient();
    const originFields = await resolveOrigin(supabase, origin);
    const { data: leadRow, error } = await supabase
      .from("leads")
      .insert({ lead_magnet_slug: DIAGNOSTIC_LEAD_SLUG, email, phone: null, source: "diagnostic", ...originFields })
      .select("id")
      .single();
    if (error) return { error: "Erreur lors de l'enregistrement, réessaie." };

    const from = originFields.origin_platform ? LEAD_ORIGIN_PLATFORMS[originFields.origin_platform as LeadOriginPlatform] ?? originFields.origin_platform : null;
    await routeInboundLead({
      source: "lead_magnet",
      externalId: `leadmagnet:${leadRow.id}`,
      name: null,
      email,
      phone: null,
      stage: "nouveau",
      summary: `A fait le diagnostic : « ${result.title} ».${from ? ` Arrivé depuis : ${from}.` : ""}`,
    });
    pushFounder({ title: "🧲 Nouveau lead", body: `${email} · diagnostic « ${result.title} »${from ? ` · depuis ${from}` : ""}`, url: "/dashboard/coach/admin/leads" }).catch(() => {});

    const appUrl = APP_URL;
    after(() => sendBrevoEmail({
      to: email,
      subject: "Ton résultat, et ta semaine",
      htmlContent: wrapBrandedEmail(diagnosticMail(result, appUrl)),
    }).catch(() => {}));
    return {};
  } catch (e) {
    console.error("captureDiagnostic error:", e);
    return { error: "Erreur inattendue, réessaie." };
  }
}

function diagnosticMail(result: DiagnosticResult, appUrl: string): string {
  const week = result.week.length
    ? `<p style="margin:20px 0 8px;font-weight:600;color:#29141E;">Cette semaine</p><ol style="margin:0;padding-left:20px;">${result.week.map((l) => `<li style="margin:0 0 8px;">${escapeHtml(l)}</li>`).join("")}</ol>`
    : "";
  return `
    <h1 style="margin:0 0 16px;font-size:20px;font-weight:600;color:#29141E;line-height:1.3;">${escapeHtml(result.title)}</h1>
    <p style="margin:0 0 4px;">${escapeHtml(result.explanation)}</p>
    ${result.safety === "watch" ? `<p style="margin:16px 0 0;">${escapeHtml(EATING_WATCH_PUBLIC)}</p>` : ""}
    ${week}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 0;"><tr><td style="border-radius:999px;background:#C43D6E;"><a href="${appUrl}/auth/client?src=email" style="display:inline-block;padding:13px 30px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">Suivre ma semaine dans l'appli</a></td></tr></table>
  `;
}
