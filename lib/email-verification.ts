import { createAdminClient } from "@/lib/supabase-admin";
import { sendBrevoEmail } from "@/utils/brevo";
import { escapeHtml } from "@/lib/sanitize";
import { wrapBrandedEmail } from "@/lib/mailing-audience";
import { APP_URL } from "@/lib/app-url";

// Vérification d'email sans casser l'inscription en 30 secondes.
//
// Le compte reste créé avec email_confirm: true côté Supabase Auth : la
// personne est connectée immédiatement et accède à tout, comme avant. La
// vérification réelle est suivie séparément dans profiles.email_verified_at.
//
// On génère un lien à usage unique avec generateLink (qui n'envoie rien) puis
// on l'envoie nous mêmes via Brevo, déjà branché sur le reste de l'app. Le
// lien pointe sur /auth/verifier-email qui consomme le jeton avec verifyOtp.


// Seul vrai email de bienvenue qu'un membre rattaché à un coach humain
// reçoit (le message de bienvenue généré par IA dans lib/ai-coach-welcome.ts
// ne se déclenche, lui, que pour un coach IA). Avant le 2026-08-30, ce
// contenu se limitait à un lien de confirmation sec ; une première réécriture
// a ajouté un accueil et 3 actions, jugée encore "nulle" par retour direct
// du 2026-08-31. Réécrit le 2026-09-01 : le problème n'était pas la
// structure (accueil + 3 actions, gardée) mais le ton, trop générique et
// corporate SaaS ("ton compte est déjà actif") au lieu de refléter le vrai
// positionnement EP Coaching (surinformation/conseils contradictoires,
// comprendre pour décider soi même) et la vraie preuve de légitimité
// disponible aujourd'hui : Santamaria s'applique à lui même ce qu'il
// enseigne (pilier "preuve par l'exécution", voir 📊 Stratégie Contenu
// Instagram sur Notion), en l'absence de tout témoignage client à ce jour
// (0 client payant, jamais en inventer). Sujet de l'email aussi changé :
// "Confirme ton adresse email" seul ne donnait aucune raison d'ouvrir.
// 26/12/2026 : une question à laquelle répondre. On apprend ce qui la bloque, et
// une réponse aide les mails suivants à arriver dans sa boîte principale.
export function verificationEmailHtml(firstName: string, link: string): string {
  const body = `<h1 style="margin:0 0 14px;font-size:20px;font-weight:600;color:#29141E;line-height:1.3;">${escapeHtml(firstName)}, t'es dedans</h1>
<p style="margin:0 0 4px;">Confirme juste que c'est bien ton adresse, pour ne jamais perdre l'accès à ton suivi.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0 22px;"><tr><td style="border-radius:999px;background:#C43D6E;"><a href="${link}" style="display:inline-block;padding:13px 30px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">Confirmer mon email</a></td></tr></table>
<p style="margin:0 0 20px;">Après, une seule chose à faire aujourd'hui : ton premier bilan, il prend 2 minutes. C'est lui qui nous sert de point de départ.</p>
<p style="margin:0 0 20px;">Et réponds à ce mail en une phrase : c'est quoi le plus dur pour toi en ce moment ? C'est moi qui lis.</p>
<p style="margin:0;font-size:12px;color:#7A5F6B;">Tu n'as pas créé de compte ? Ignore ce message.</p>`;
  return wrapBrandedEmail(body);
}

// Envoie (ou renvoie) l'email de vérification. Ne lève jamais : l'appelant la
// déclenche en tâche de fond, un échec ne doit pas bloquer une inscription.
export async function sendVerificationEmail(
  email: string,
  fullName?: string | null
): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });

    const tokenHash = data?.properties?.hashed_token;
    if (error || !tokenHash) return false;

    const link = `${APP_URL}/auth/verifier-email?token_hash=${encodeURIComponent(tokenHash)}`;
    const firstName = (fullName ?? "").trim().split(" ")[0] || "toi";

    return await sendBrevoEmail({
      to: email,
      subject: `${firstName}, bienvenue chez EP Coaching (encore une étape)`,
      htmlContent: verificationEmailHtml(firstName, link),
    });
  } catch {
    return false;
  }
}

// Source unique de vérité pour "cet email est il vérifié".
export function isEmailVerified(
  profile: { email_verified_at?: string | null } | null | undefined
): boolean {
  return !!profile?.email_verified_at;
}
