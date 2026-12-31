// Le coach écrit un mail comme un message : des lignes, « {prénom} », un lien
// collé. L'appli en fait le HTML de l'envoi, et retrouve le texte d'un modèle ou
// d'un ancien mail. Pur, donc testé (mail-text.test.ts).

const FIRST_NAME = "{{contact.PRENOM}}";
const FIRST_NAME_RE = /\{\{\s*contact\.(?:PRENOM|FIRSTNAME)\s*\}\}/g;
export const NAME_TOKEN = "{prénom}";

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unescape = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

function inline(text: string): string {
  return escape(text)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, '$1<a href="$2">$2</a>')
    .replace(/\{pr[ée]nom\}/gi, FIRST_NAME);
}

export function mailToHtml(text: string): string {
  return text.replace(/\r/g, "").split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean)
    .map((p) => `<p>${p.split("\n").map(inline).join("<br>")}</p>`).join("");
}

export function mailToText(html: string): string {
  return unescape(
    html
      .replace(/<a\s[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, (_, href: string, label: string) => (label === href ? href : `[${label}](${href})`))
      .replace(/<(?:b|strong)>(.*?)<\/(?:b|strong)>/gi, "**$1**")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<li[^>]*>/gi, "\n• ")
      .replace(/<\/(?:p|div|h[1-6]|ul|ol)>/gi, "\n\n")
      .replace(/<[^>]+>/g, "")
  ).replace(FIRST_NAME_RE, NAME_TOKEN).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** L'objet part tel quel, sauf le prénom. */
export const subjectToBrevo = (s: string) => s.replace(/\{pr[ée]nom\}/gi, FIRST_NAME);
export const subjectToText = (s: string) => s.replace(FIRST_NAME_RE, NAME_TOKEN);

/**
 * Un mail à 1 personne ne passe pas par une campagne : personne ne remplit le
 * prénom à notre place. Sans prénom connu, l'espace d'avant part avec lui.
 */
export function fillFirstName(s: string, fullName: string | null | undefined): string {
  const first = fullName?.trim().split(/\s+/)[0] ?? "";
  return first ? s.replace(FIRST_NAME_RE, first) : s.replace(/[ ]?\{\{\s*contact\.(?:PRENOM|FIRSTNAME)\s*\}\}/g, "");
}
