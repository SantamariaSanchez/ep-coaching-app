// Est-ce que ça se dit ? Compté sur les transcriptions déposées dans Notion.
//
// Emmanuel, 29/12/2026 : « ça se dit pas n'avoir pas de jus à la salle, car dans
// les transcriptions y'a pas ça, donc tous les endroits où y'a des mots ou
// tournures qui reviennent pas dans les transcriptions, c'est à supprimer ».
//
// Le fichier `assets/tournures.bin` ne contient aucune phrase : seulement des
// empreintes (filtre de Bloom) des suites de 1 à 3 mots dites au moins 1 fois, et
// de celles dites au moins 3 fois. On ne peut rien y relire. Il se refait avec
// `scripts/build-spoken-index.mts` quand le dépôt de transcriptions grossit.
// Une suite absente est sûre ; environ 1 suite sur 100 passe pour dite à tort.

export type SaidLevel = "souvent" | "rare" | "jamais";
export type Bloom = { bits: Uint8Array; size: number; hashes: number };
export type SpokenIndex = { transcriptions: number; words: number; once: Bloom; often: Bloom };

export const OFTEN = 3;
const MAX_GRAM = 3;
const WORD = /[a-zà-ÿ]+'|[a-zà-ÿ0-9]+/g;

// Conjugaisons, accords et personnes confondus : « t'es fatiguée » se compte avec « je suis fatigué ».
const FAMILIES: Record<string, string> = {
  être: "es est suis sont était étais êtes être étaient",
  avoir: "as a ai ont avait avais avez avons avoir avaient",
  aller: "vas va vais vont allez aller",
  faire: "fais fait font faisais faire faites",
  pouvoir: "peux peut peuvent pouvoir pouvez",
  vouloir: "veux veut veulent vouloir voulez",
  mettre: "mets met mettent mis mise mettre mettez",
  prendre: "prends prend pris prennent prendre prenez",
  dire: "dis dit disent dire dites",
  "<son>": "ton ta tes mon ma mes son sa ses leur leurs votre vos notre nos",
  "<se>": "te me se t m s",
  "<qui>": "vous tu je j il elle on ils elles nous",
  "<le>": "les le la l",
  "<un>": "une un des",
  de: "du d de",
  ce: "cette cet ces ce",
};
const IRREGULAR = new Map(Object.entries(FAMILIES).flatMap(([stem, forms]) => forms.split(" ").map((f) => [f, stem] as const)));
const ENDING = /(eraient|erions|erait|erais|eront|erons|erez|eras|era|erai|aient|ions|ait|ais|ant|ées|ée|és|é|er|ez|ent|ons|es|e|s|x|ir|it|is|ira|iras|issez|issent)$/;

export function spokenStem(word: string): string {
  const known = IRREGULAR.get(word);
  if (known) return known;
  if (/^\d+$/.test(word)) return "#";
  if (word.length <= 3) return word;
  const root = word.replace(ENDING, "");
  return root.length >= 3 ? root : word;
}

export function spokenWords(text: string): string[] {
  const flat = text.normalize("NFC").toLowerCase().replace(/[’ʼ]/g, "'").replace(/œ/g, "oe");
  return (flat.match(WORD) ?? []).map((w) => w.replace(/'$/, "")).filter(Boolean);
}

/** Les suites de 1 à 3 mots d'une transcription. */
export function spokenGrams(text: string): string[] {
  const stems = spokenWords(text).map(spokenStem);
  const out: string[] = [];
  for (let n = 1; n <= MAX_GRAM; n++) for (let i = 0; i + n <= stems.length; i++) out.push(stems.slice(i, i + n).join(" "));
  return out;
}

function fnv(text: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13;
  return h >>> 0;
}
function* places(bloom: Pick<Bloom, "size" | "hashes">, gram: string): Generator<number> {
  const a = fnv(gram, 0x811c9dc5), b = (fnv(gram, 0x1b873593) | 1) >>> 0;
  for (let i = 0; i < bloom.hashes; i++) yield (a + i * b) % bloom.size;
}
export const bloomHas = (bloom: Bloom, gram: string) => { for (const p of places(bloom, gram)) if (!(bloom.bits[p >> 3] & (1 << (p & 7)))) return false; return true; };

export function bloomOf(grams: string[]): Bloom {
  const size = Math.max(64, Math.ceil(grams.length * 9.6));
  const bloom = { bits: new Uint8Array(Math.ceil(size / 8)), size, hashes: 7 };
  for (const g of grams) for (const p of places(bloom, g)) bloom.bits[p >> 3] |= 1 << (p & 7);
  return bloom;
}

export function buildSpokenIndex(texts: string[]): SpokenIndex {
  const counts = new Map<string, number>();
  let words = 0;
  for (const text of texts) {
    words += spokenWords(text).length;
    for (const g of spokenGrams(text)) counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  return { transcriptions: texts.length, words, once: bloomOf([...counts.keys()]), often: bloomOf([...counts].filter(([, n]) => n >= OFTEN).map(([g]) => g)) };
}

export function packSpokenIndex(index: SpokenIndex): Uint8Array {
  const head = new Uint32Array([index.transcriptions, index.words, index.once.size, index.once.hashes, index.often.size, index.often.hashes]);
  const out = new Uint8Array(head.byteLength + index.once.bits.length + index.often.bits.length);
  out.set(new Uint8Array(head.buffer), 0);
  out.set(index.once.bits, head.byteLength);
  out.set(index.often.bits, head.byteLength + index.once.bits.length);
  return out;
}

export function unpackSpokenIndex(file: Uint8Array): SpokenIndex {
  const head = new DataView(file.buffer, file.byteOffset, 24);
  const [transcriptions, words, s1, h1, s2, h2] = Array.from({ length: 6 }, (_, i) => head.getUint32(i * 4, true));
  const cut = 24 + Math.ceil(s1 / 8);
  return { transcriptions, words, once: { bits: file.subarray(24, cut), size: s1, hashes: h1 }, often: { bits: file.subarray(cut, cut + Math.ceil(s2 / 8)), size: s2, hashes: h2 } };
}

const windows = (text: string): string[] => {
  const stems = spokenWords(text).map(spokenStem);
  const n = Math.min(MAX_GRAM, stems.length);
  return n ? Array.from({ length: stems.length - n + 1 }, (_, i) => stems.slice(i, i + n).join(" ")) : [];
};

/** Une expression courte : dite au moins 3 fois, 1 ou 2 fois, ou jamais. */
export function saidLevel(index: SpokenIndex, expression: string): SaidLevel {
  const parts = windows(expression);
  if (!parts.length || parts.some((g) => !bloomHas(index.once, g))) return "jamais";
  return parts.every((g) => bloomHas(index.often, g)) ? "souvent" : "rare";
}

/** Les mots d'un texte que personne ne dit, ni les transcriptions, ni la source suivie. */
export function unsaidWords(index: SpokenIndex, text: string, source?: string | null): string[] {
  const own = new Set(spokenWords(source ?? "").map(spokenStem));
  const bare = text.replace(/https?:\/\/\S+/g, " ");
  const seen = new Set<string>();
  return spokenWords(bare).filter((w) => {
    const stem = spokenStem(w);
    if (w.length < 4 || /\d/.test(w) || seen.has(stem) || own.has(stem) || bloomHas(index.once, stem)) return false;
    seen.add(stem);
    return true;
  });
}
