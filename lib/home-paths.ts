import type { HomeDayData } from "@/lib/client-home";

// L'accueil « Aujourd'hui » est le même pour une cliente et pour le coach qui
// se suit lui-même (24/12) : seules les adresses changent. Fichier pur.

export interface HomePaths {
  program: string;
  nutrition: string;
  agenda: string;
  logbook: string;
  bilan: string;
}

const CLIENT = "/dashboard/client";
const SELF = "/dashboard/coach/moi";

export function homePaths(self = false): HomePaths {
  const base = self ? SELF : CLIENT;
  return {
    program: self ? `${SELF}/programme` : `${CLIENT}/program`,
    nutrition: `${base}/nutrition`,
    agenda: `${base}/agenda`,
    logbook: `${base}/logbook`,
    bilan: `${base}/bilan`,
  };
}

/** La même page, dans l'espace « Moi » du coach. */
export function selfPath(href: string): string {
  const from = homePaths();
  const to = homePaths(true);
  for (const k of Object.keys(from) as (keyof HomePaths)[]) {
    if (href === from[k] || href.startsWith(`${from[k]}?`)) return to[k] + href.slice(from[k].length);
  }
  return href;
}

/** Les liens de la journée, vers les pages « Moi » du coach. */
export function selfHomeDay(day: HomeDayData): HomeDayData {
  return {
    ...day,
    blocks: day.blocks.map((b) => ({ ...b, href: selfPath(b.href) })),
    todos: day.todos.map((x) => ({ ...x, href: selfPath(x.href) })),
  };
}
