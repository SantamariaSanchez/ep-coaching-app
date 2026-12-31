// Une ligne d'email au fondateur : <strong> et les liens de l'appli passent,
// toute autre balise est affichée comme du texte. Un nom d'inscription qui
// contient du HTML ne peut donc plus glisser un faux lien dans sa boîte, même
// si l'appelant a oublié escapeHtml.
import { APP_URL, FIRST_APP_URL } from "@/lib/app-url";

const ALLOWED = [APP_URL, FIRST_APP_URL].map((u) => `<a href="${u}/`);

export function adminLine(line: string): string {
  return line.replace(/<(?!\/?strong>|\/a>)/gi, (lt, at: number) => (ALLOWED.some((a) => line.startsWith(a, at)) ? lt : "&lt;"));
}
