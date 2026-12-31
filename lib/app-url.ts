// L'adresse publique de l'appli, à un seul endroit (25/12/2026). Pour passer
// sur un nom de domaine : mettre NEXT_PUBLIC_APP_URL dans Vercel, c'est tout
// côté code. L'ancienne adresse reste reconnue : les liens déjà postés, envoyés
// par mail ou installés sur un téléphone doivent s'ouvrir pour toujours.

export const FIRST_APP_URL = "https://ep-coaching.vercel.app";

/** Une adresse mal écrite dans les réglages ne doit jamais casser les liens. */
export function cleanAppUrl(raw: string | undefined): string {
  const v = raw?.trim();
  if (!v) return FIRST_APP_URL;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.hostname === "localhost" ? u.origin : FIRST_APP_URL;
  } catch {
    return FIRST_APP_URL;
  }
}

export const APP_URL = cleanAppUrl(process.env.NEXT_PUBLIC_APP_URL);

/** Les autres adresses qui montrent la même appli. */
const OTHER_HOSTS = [new URL(FIRST_APP_URL).host, "ep-coaching-ep-coaching.vercel.app"];

/**
 * Une page ouverte par une autre adresse renvoie vers la principale (les
 * cookies sont propres à chaque adresse : passer de l'une à l'autre
 * déconnectait). Lu par next.config.ts : le renvoi se fait avant l'appli, sans
 * rien consommer. Jamais touchés : /api et /.well-known (un cron ou un
 * connecteur perd sa clé en changeant d'adresse), les fichiers, et une action
 * en cours sur une page déjà ouverte.
 */
export function hostRedirects(appUrl = APP_URL) {
  const main = new URL(appUrl);
  return OTHER_HOSTS.filter((h) => h !== main.host).map((value) => ({
    source: "/:path((?!api/|api$|_next/)[^.]*)",
    has: [{ type: "host" as const, value: value.replaceAll(".", "\\.") }],
    missing: [{ type: "header" as const, key: "next-action" }],
    destination: `${main.origin}/:path`,
    permanent: true,
  }));
}
