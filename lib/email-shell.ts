// L'enveloppe de TOUS les emails de l'appli : un seul endroit pour changer
// leur allure. Mêmes couleurs que l'appli (rose clair), des tables et des
// styles dans la page, parce qu'un client mail ne lit rien d'autre.
// Pur (aucun accès serveur) : utilisable dans l'aperçu du composeur.

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app";

/** Couleurs des emails, calées sur le thème « douce » de l'appli (app/globals.css). */
export const EMAIL_COLORS = {
  page: "#FDF5F6",
  card: "#FFFFFF",
  soft: "#FCEEF2",
  line: "#F3D9E2",
  title: "#29141E",
  text: "#3B2530",
  muted: "#7A5F6B",
  accent: "#C43D6E",
} as const;

// Lien de désinscription Brevo : la balise {{ unsubscribe }} n'est remplacée
// que dans une CAMPAGNE (sendCoachCampaign). Ne pas l'activer pour un envoi
// transactionnel (test, 1-1, emails de service), où elle resterait en clair.
export const BREVO_UNSUBSCRIBE_TAG = "{{ unsubscribe }}";

// Emplacement du lien de désinscription dans le pied de page : remplacé par
// addUnsubscribeLink() pour les emails non essentiels envoyés un par un.
export const UNSUBSCRIBE_MARKER = "<!--ep-unsubscribe-->";

function unsubscribeLinkHtml(href: string): string {
  return `<br /><a href="${href}" style="color:${EMAIL_COLORS.muted};text-decoration:underline;">Ne plus recevoir ces emails</a>`;
}

/** Ajoute le lien personnel de désinscription à un email déjà habillé par wrapBrandedEmail. */
export function addUnsubscribeLink(html: string, url: string): string {
  const safe = url.replace(/"/g, "&quot;");
  if (html.includes(UNSUBSCRIBE_MARKER)) return html.replace(UNSUBSCRIBE_MARKER, unsubscribeLinkHtml(safe));
  const i = html.lastIndexOf("</body>");
  const link = `<p style="text-align:center;font-size:11px;">${unsubscribeLinkHtml(safe).replace("<br />", "")}</p>`;
  return i === -1 ? html + link : html.slice(0, i) + link + html.slice(i);
}

export function wrapBrandedEmail(bodyHtml: string, opts: { unsubscribe?: boolean } = {}): string {
  const unsubscribe = opts.unsubscribe ? unsubscribeLinkHtml(BREVO_UNSUBSCRIBE_TAG) : UNSUBSCRIBE_MARKER;
  const c = EMAIL_COLORS;
  return `<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
  </head>
  <body style="margin:0;padding:0;background:${c.page};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.page};">
      <tr>
        <td align="center" style="padding:28px 16px 16px;">
          <img src="${APP_URL}/logo-email.jpg" alt="EP Coaching" width="48" height="48" style="display:block;border-radius:14px;" />
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:0 12px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${c.card};border:1px solid ${c.line};border-radius:22px;">
            <tr>
              <td style="padding:28px 24px;color:${c.text};font-size:15px;line-height:1.6;">
                ${bodyHtml}
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:0 16px 32px;color:${c.muted};font-size:12px;line-height:1.7;">
          EP Coaching${unsubscribe}
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
