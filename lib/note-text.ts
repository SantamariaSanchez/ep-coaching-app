// Partie sans serveur des notes : types, tags, titres et rangement par date.

export type NoteKind = "note" | "capture" | "dictee" | "lien" | "tache";

export interface Note {
  id: string;
  title: string;
  body: string;
  tags: string[];
  kind: NoteKind;
  attachment_path: string | null;
  source_url: string | null;
  pinned: boolean;
  done: boolean;
  created_at: string;
  updated_at: string;
  /** URL signée de la capture (1 h), calculée à la lecture. */
  imageUrl?: string | null;
}

export interface NoteTag {
  name: string;
  color: string;
  description: string | null;
}

/** "#Idée-reel" → "idée-reel" (tags en minuscules, accents gardés). */
export function normalizeTag(raw: string): string {
  return raw.replace(/^#/, "").trim().toLowerCase().replace(/\s+/g, "-").replace(/[^\p{L}\p{N}_-]/gu, "").slice(0, 40);
}

/** Tags écrits dans le texte : #mot (lettres, chiffres, tirets). */
export function parseTags(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(^|\s)#([\p{L}\p{N}_-]{2,40})/gu)) out.add(normalizeTag(m[2]));
  return [...out];
}

/** Liens [[Titre d'une note]] présents dans le texte. */
export function parseLinks(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\[\[([^\]\n]{1,120})\]\]/g)) out.add(m[1].trim());
  return [...out];
}

// ── Mise en forme (24/12/2026) ─────────────────────────────────────────
// Une note est du texte Markdown : elle reste lisible partout (recherche,
// connecteur Claude, scripts), et l'éditeur en fait des titres et des cases.

/** Une ligne sans ses marques (#, -, [ ], >, **). */
export function plainLine(line: string): string {
  return line
    .replace(/^\s*(?:>\s*)*(?:#{1,6}\s+|[-*+]\s+\[[ xX]\]\s*|[-*+]\s+|\d+[.)]\s+)?/, "")
    .replace(/!?\[([^\]]*)\]\((?:[^()\s]|\([^)]*\))*\)/g, "$1")
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, "$2")
    .replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, "$1")
    .replace(/&nbsp;/g, " ")
    .trim();
}

const RULE = /^\s*(?:[-*_]\s*){3,}$/;
const BLOCK = /^\s*(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|>|\||```)/;

/** Anciennes notes : chaque retour à la ligne devient un vrai paragraphe. */
export function toMarkdown(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let fence = false;
  lines.forEach((l, i) => {
    if (/^\s*```/.test(l)) fence = !fence;
    out.push(l);
    const next = lines[i + 1];
    if (fence || !l.trim() || !next?.trim() || / {2}$|\\$/.test(l) || BLOCK.test(l) && BLOCK.test(next) || /^\s{2,}/.test(next)) return;
    out.push("");
  });
  return out.join("\n").trim();
}

/** Ce que l'éditeur rend, sans les échappements inutiles (« #idée\_reel »). */
export function cleanMarkdown(md: string): string {
  return md.replace(/([\p{L}\p{N}])\\_(?=[\p{L}\p{N}])/gu, "$1_").replace(/^&nbsp;$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
}

/** Cases cochées sur le total, null sans case. */
export function noteProgress(body: string): { done: number; total: number } | null {
  const boxes = body.match(/^\s*[-*+]\s+\[[ xX]\]/gm) ?? [];
  return boxes.length ? { done: boxes.filter((b) => /x\]$/i.test(b)).length, total: boxes.length } : null;
}

const EMOJI = /^(\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*)\s*/u;

/** « 🍓 Courses » : l'icône de la page, et son titre sans elle. */
export function splitIcon(title: string): { icon: string | null; title: string } {
  const m = title.match(EMOJI);
  return m ? { icon: m[1], title: title.slice(m[0].length) } : { icon: null, title };
}

/** Titre par défaut : première ligne, sans les #tags. */
export function deriveTitle(text: string): string {
  const first = plainLine(text.split("\n").find((l) => plainLine(l) && !RULE.test(l)) ?? "").replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, " ").trim();
  return first.length > 80 ? `${first.slice(0, 77).trimEnd()}...` : first;
}

// ── Affichage (23/12/2026) ─────────────────────────────────────────────

const TZ = "Europe/Paris";
const DEFAULT_TITLES = new Set(["", "capture", "photo", "note"]);
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

/** Titre lisible dans la liste : jamais « Capture » ni « Sans titre » tout seul. */
export function noteTitle(n: Pick<Note, "title" | "body" | "attachment_path" | "created_at">): string {
  if (!DEFAULT_TITLES.has(n.title.trim().toLowerCase())) return n.title.trim();
  const first = deriveTitle(n.body);
  if (first) return first;
  const day = new Date(n.created_at).toLocaleDateString("fr-FR", { timeZone: TZ, day: "numeric", month: "long" });
  return `${n.attachment_path ? "Photo" : "Note"} du ${day}`;
}

/** La note comme un seul texte : le titre est sa première ligne. */
export function noteText(n: Pick<Note, "title" | "body">): string {
  const title = n.title.trim();
  if (DEFAULT_TITLES.has(title.toLowerCase()) || deriveTitle(n.body) === title) return n.body;
  return n.body ? `${title}\n${n.body}` : title;
}

/** Le corps sans sa première ligne quand elle est déjà le titre. */
export function noteBody(n: Pick<Note, "title" | "body">): string {
  const title = n.title.trim();
  if (!title || deriveTitle(n.body) !== title) return n.body;
  const lines = n.body.split("\n");
  const i = lines.findIndex((l) => plainLine(l) && !RULE.test(l));
  // Un titre coupé (plus de 80 signes) : la ligne entière reste dans le corps.
  return plainLine(lines[i]).replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, " ").trim() === title && !/(^|\s)#[\p{L}\p{N}]/u.test(lines[i]) ? lines.slice(i + 1).join("\n").trim() : n.body;
}

/** La suite du texte sous le titre, sur une ligne. */
export function noteExcerpt(n: Pick<Note, "title" | "body">): string {
  const lines = noteText(n).split("\n").filter((l) => !RULE.test(l)).map(plainLine).filter(Boolean);
  return lines.slice(1).join(" ").replace(/\s+/g, " ").trim().slice(0, 160);
}

export function noteDate(iso: string, now: Date): string {
  const d = new Date(iso);
  if (dayKey(d) === dayKey(now)) return d.toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString("fr-FR", { timeZone: TZ, day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

/** Épinglées, puis par date : aujourd'hui, hier, sept jours, puis mois par mois. */
export function groupNotes<T extends Pick<Note, "pinned" | "updated_at">>(notes: T[], now: Date): { label: string; notes: T[] }[] {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000));
  const week = now.getTime() - 7 * 86_400_000;
  const groups = new Map<string, T[]>();
  const sorted = notes.slice().sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at));
  for (const n of sorted) {
    const d = new Date(n.updated_at);
    const month = d.toLocaleDateString("fr-FR", { timeZone: TZ, month: "long", year: "numeric" });
    const label = n.pinned ? "Épinglées" : dayKey(d) === today ? "Aujourd'hui" : dayKey(d) === yesterday ? "Hier" : d.getTime() >= week ? "7 derniers jours" : month.charAt(0).toUpperCase() + month.slice(1);
    groups.set(label, [...(groups.get(label) ?? []), n]);
  }
  return [...groups].map(([label, list]) => ({ label, notes: list }));
}
