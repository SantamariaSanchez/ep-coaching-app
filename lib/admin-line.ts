// Une ligne d'email au fondateur : <strong> et les liens de l'appli passent,
// toute autre balise est affichée comme du texte. Un nom d'inscription qui
// contient du HTML ne peut donc plus glisser un faux lien dans sa boîte, même
// si l'appelant a oublié escapeHtml.
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app";
const ALLOWED = [APP_URL, "https://ep-coaching.vercel.app"].map((u) => `<a href="${u}/`);

export function adminLine(line: string): string {
  return line.replace(/<(?!\/?strong>|\/a>)/gi, (lt, at: number) => (ALLOWED.some((a) => line.startsWith(a, at)) ? lt : "&lt;"));
}
