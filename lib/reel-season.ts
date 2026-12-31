/**
 * Reels liés à une date (22/12/2026). Le frein du Studio n'est pas l'écriture
 * mais le tournage : un reel de Noël tourné le 27 est perdu. Le titre dit la
 * saison, chaque saison a une fenêtre de tournage (mois-jour, heure de Paris).
 * Dans la fenêtre : en tête de session, le plus pressé d'abord. En dehors : à
 * la fin, sans rien supprimer (il ressert l'année suivante).
 *
 * 23/12/2026 : le titre ne suffit pas (« Un cadeau ou un souvenir », « La séance
 * pour te punir », qui se passe le 26 décembre). Sans date dans le titre, on lit
 * l'ouverture (premier paragraphe). Le reste du texte ne compte pas : « janvier »
 * cité au milieu d'un reel intemporel n'en fait pas un reel de janvier.
 *
 * 25/12/2026 : tourner et poster n'ont pas la même date limite. « Ton repas de Noël »,
 * déjà tourné, passait tout en bas de « À poster » le matin de Noël.
 */
const SEASONS: { re: RegExp; from: string; to: string; post?: string }[] = [
  { re: /\b2[56] decembre/, from: "12-20", to: "12-28" },
  { re: /entre noel et/, from: "12-18", to: "12-31" },
  { re: /restes? de noel/, from: "12-20", to: "12-28" },
  { re: /entre les fetes/, from: "12-18", to: "12-31" },
  // « Tu peux faire la fête le 31 » (26/12/2026) : classé « janvier » par son ouverture, il restait à tourner jusqu'au 15.
  { re: /\ble 31\b(?! (janvier|mars|mai|juillet|aout|octobre))/, from: "12-18", to: "12-30", post: "12-31" },
  { re: /avant janvier/, from: "12-01", to: "12-29", post: "12-31" },
  { re: /\bjanvier\b|nouvel an|nouvelle annee|bonnes? resolutions?/, from: "12-15", to: "01-15", post: "01-20" },
  { re: /\bnoel\b/, from: "12-01", to: "12-24", post: "12-26" },
  { re: /\breveillon\b|\bles fetes\b/, from: "12-01", to: "12-30", post: "12-31" },
  { re: /\bdecembre\b/, from: "12-01", to: "12-28", post: "12-31" },
];
/** « Changer ton physique en 2027 » : un reel de nouvelle année, pour l'année qui arrive ou qui commence. */
const NEW_YEAR = { from: "12-15", to: "01-15", post: "01-20" };

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const DAY = 86_400_000;

function parisDay(now: Date): { y: number; md: string; t: number } {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return { y: Number(iso.slice(0, 4)), md: iso.slice(5), t: Date.parse(`${iso}T00:00:00Z`) };
}

function seasonOf(text: string | null | undefined, now: Date) {
  const t = plain(text ?? "");
  const { y, md } = parisDay(now);
  return SEASONS.find((s) => s.re.test(t)) ?? (new RegExp(`\\ben ${md >= "07-01" ? y + 1 : y}\\b`).test(t) ? NEW_YEAR : undefined);
}

/** Premier paragraphe du script : ce qui est dit en ouvrant. */
const opening = (content: string | null | undefined) => (content ?? "").trim().split(/\n\s*\n/)[0];

/**
 * null : reel intemporel. Sinon le nombre de jours qui restent pour le tourner
 * (0 = dernier jour), ou -1 si on est hors de sa saison.
 */
export function daysLeftToFilm(title: string | null | undefined, now: Date, content?: string | null): number | null {
  const season = seasonOf(title, now) ?? seasonOf(opening(content), now);
  return season ? daysLeft(season.from, season.to, now) : null;
}

/** La même chose pour un reel déjà tourné : un repas de Noël se poste encore le 25 et le 26. */
export function daysLeftToPost(title: string | null | undefined, now: Date, content?: string | null): number | null {
  const season = seasonOf(title, now) ?? seasonOf(opening(content), now);
  return season ? daysLeft(season.from, season.post ?? season.to, now) : null;
}

/** Le texte parle d'une période (« en janvier ») où on est en ce moment. */
export function seasonOpen(content: string | null | undefined, now: Date): boolean {
  const season = seasonOf(content, now);
  return !!season && daysLeft(season.from, season.to, now) >= 0;
}

function daysLeft(from: string, to: string, now: Date): number {
  const { y, md, t } = parisDay(now);
  const wraps = from > to;
  const open = wraps ? md >= from || md <= to : md >= from && md <= to;
  if (!open) return -1;
  const endYear = wraps && md >= from ? y + 1 : y;
  return Math.round((Date.parse(`${endYear}-${to}T00:00:00Z`) - t) / DAY);
}

/**
 * Reels de saison d'abord (le plus pressé en tête), puis les intemporels, puis les hors saison.
 * `sort` range les intemporels en sachant ce qui passe juste avant eux.
 */
export function seasonFirst<T extends { title?: string | null; platform?: string | null; content?: string | null; status?: string | null }>(rows: T[], now: Date, sort: (rows: T[], before: T[]) => T[] = (r) => r): T[] {
  const dated = rows.map((row) => ({ row, left: (row.platform ?? "reel") !== "reel" ? null : row.status === "tourne" ? daysLeftToPost(row.title, now, row.content) : daysLeftToFilm(row.title, now, row.content) }));
  const soon = dated.filter((d) => d.left !== null && d.left >= 0).sort((a, b) => a.left! - b.left!).map((d) => d.row);
  return [...soon, ...sort(dated.filter((d) => d.left === null).map((d) => d.row), soon), ...dated.filter((d) => d.left === -1).map((d) => d.row)];
}

/** Étiquette du Studio, ou null quand le reel n'est pas pressé. */
export function seasonLabel(left: number | null): string | null {
  if (left === null || left < 0 || left > 10) return null;
  return left === 0 ? "Dernier jour" : `Encore ${left} j`;
}
