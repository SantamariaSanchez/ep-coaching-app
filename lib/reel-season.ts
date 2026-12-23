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
 */
const SEASONS: { re: RegExp; from: string; to: string }[] = [
  { re: /\b2[56] decembre/, from: "12-20", to: "12-28" },
  { re: /entre noel et/, from: "12-18", to: "12-31" },
  { re: /restes? de noel/, from: "12-20", to: "12-28" },
  { re: /entre les fetes/, from: "12-18", to: "12-31" },
  { re: /\bjanvier\b|nouvel an|nouvelle annee|bonnes? resolutions?/, from: "12-15", to: "01-15" },
  { re: /\bnoel\b|\breveillon\b|\bles fetes\b/, from: "12-01", to: "12-24" },
  { re: /\bdecembre\b/, from: "12-01", to: "12-28" },
];

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const DAY = 86_400_000;

function parisDay(now: Date): { y: number; md: string; t: number } {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return { y: Number(iso.slice(0, 4)), md: iso.slice(5), t: Date.parse(`${iso}T00:00:00Z`) };
}

const seasonOf = (text: string | null | undefined) => SEASONS.find((s) => s.re.test(plain(text ?? "")));

/** Premier paragraphe du script : ce qui est dit en ouvrant. */
const opening = (content: string | null | undefined) => (content ?? "").trim().split(/\n\s*\n/)[0];

/**
 * null : reel intemporel. Sinon le nombre de jours qui restent pour le tourner
 * (0 = dernier jour), ou -1 si on est hors de sa saison.
 */
export function daysLeftToFilm(title: string | null | undefined, now: Date, content?: string | null): number | null {
  const season = seasonOf(title) ?? seasonOf(opening(content));
  if (!season) return null;
  const { y, md, t } = parisDay(now);
  const wraps = season.from > season.to;
  const open = wraps ? md >= season.from || md <= season.to : md >= season.from && md <= season.to;
  if (!open) return -1;
  const endYear = wraps && md >= season.from ? y + 1 : y;
  return Math.round((Date.parse(`${endYear}-${season.to}T00:00:00Z`) - t) / DAY);
}

/** Reels de saison d'abord (le plus pressé en tête), puis les intemporels, puis les hors saison. */
export function seasonFirst<T extends { title?: string | null; platform?: string | null; content?: string | null }>(rows: T[], now: Date): T[] {
  const dated = rows.map((row) => ({ row, left: (row.platform ?? "reel") === "reel" ? daysLeftToFilm(row.title, now, row.content) : null }));
  return [
    ...dated.filter((d) => d.left !== null && d.left >= 0).sort((a, b) => a.left! - b.left!),
    ...dated.filter((d) => d.left === null),
    ...dated.filter((d) => d.left === -1),
  ].map((d) => d.row);
}

/** Étiquette du Studio, ou null quand le reel n'est pas pressé. */
export function seasonLabel(left: number | null): string | null {
  if (left === null || left < 0 || left > 10) return null;
  return left === 0 ? "Dernier jour" : `Encore ${left} j`;
}
