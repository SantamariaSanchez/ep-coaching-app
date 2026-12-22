/**
 * Reels liés à une date (22/12/2026). Le frein du Studio n'est pas l'écriture
 * mais le tournage : un reel de Noël tourné le 27 est perdu. Le titre dit la
 * saison, chaque saison a une fenêtre de tournage (mois-jour, heure de Paris).
 * Dans la fenêtre : en tête de session, le plus pressé d'abord. En dehors : à
 * la fin, sans rien supprimer (il ressert l'année suivante).
 */
const SEASONS: { re: RegExp; from: string; to: string }[] = [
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

/**
 * null : reel intemporel. Sinon le nombre de jours qui restent pour le tourner
 * (0 = dernier jour), ou -1 si on est hors de sa saison.
 */
export function daysLeftToFilm(title: string | null | undefined, now: Date): number | null {
  const season = SEASONS.find((s) => s.re.test(plain(title ?? "")));
  if (!season) return null;
  const { y, md, t } = parisDay(now);
  const wraps = season.from > season.to;
  const open = wraps ? md >= season.from || md <= season.to : md >= season.from && md <= season.to;
  if (!open) return -1;
  const endYear = wraps && md >= season.from ? y + 1 : y;
  return Math.round((Date.parse(`${endYear}-${season.to}T00:00:00Z`) - t) / DAY);
}

/** Reels de saison d'abord (le plus pressé en tête), puis les intemporels, puis les hors saison. */
export function seasonFirst<T extends { title?: string | null; platform?: string | null }>(rows: T[], now: Date): T[] {
  const dated = rows.map((row) => ({ row, left: (row.platform ?? "reel") === "reel" ? daysLeftToFilm(row.title, now) : null }));
  return [
    ...dated.filter((d) => d.left !== null && d.left >= 0).sort((a, b) => a.left! - b.left!),
    ...dated.filter((d) => d.left === null),
    ...dated.filter((d) => d.left === -1),
  ].map((d) => d.row);
}
