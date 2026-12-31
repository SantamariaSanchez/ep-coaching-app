// Une personne qui lit un guide ne voit jamais d'où vient une phrase : ni
// auteur, ni année, ni DOI. Les sources restent dans la colonne « sources »,
// pour le coach. 446 guides sur 1 013 portaient leur référence dans le texte
// (25/12/2026) ; le nettoyage se fait à la lecture, donc les prochains guides
// écrits par une routine sont propres aussi.

const YEAR = "(?:19|20)\\d{2}[a-z]?";
const NAME = "\\p{Lu}[\\p{L}'’-]+";
const ONE = `(?:(?:van|von|de|di|del|der|den|el)\\s+)*${NAME}(?:\\s+${NAME})?`;
const AUTHORS = `${ONE}(?:(?:\\s*,\\s*|\\s+et\\s+|\\s*&\\s*)${ONE})*`;
const ET_AL = `${AUTHORS}\\s+et al\\.?(?:\\s*,?\\s*${YEAR})?(?:\\s+et\\s+${YEAR})?`;

const re = (source: string, flags = "gu") => new RegExp(source, flags);

const DOI = /\s*[,;]?\s*(?:https?:\/\/(?:dx\.)?doi\.org\/|\bdoi\s*:?\s*)10\.\d{4,9}\/(?:\([^()\s]*\)|[^\s(),;\]"»])+/giu;
const EMPTY_PARENS = /\s*\([\s,;.]*\)/gu;
const CITED = re(`(?:^|[\\s,;])((?:selon\\s+|d['’]après\\s+|voir\\s+)?(?:${ET_AL}|${AUTHORS}\\s*,?\\s*${YEAR}(?![-\\d])))`, "u");
// « (essai contrôlé, 2023, Physical Therapy) », « (revues, 2018 et 2022) » : que la référence.
const YEAR_JOURNAL = re(`${YEAR}\\s*,\\s*(?:The\\s+)?\\p{Lu}[\\p{L}&]+`, "u");
const STUDY_ONLY = re(`^\\s*(?:une?\\s+)?(?:revues?|études?|essais?|méta-analyses?)(?:\\s+[\\p{L}'’-]+){0,3}(?:\\s+de\\s+\\d+\\s+\\p{L}+)?\\s*,?\\s*(?:de\\s+)?${YEAR}(?:\\s+et\\s+${YEAR})?\\s*$`, "u");
const ENDS_ET_AL = re(`${ET_AL}\\s*$`, "u");

function cleanParens(inner: string): string {
  if (re(`^\\s*${YEAR}(?:\\s*(?:,|et|;)\\s*${YEAR})*\\s*$`, "u").test(inner)) return "";
  if (STUDY_ONLY.test(inner) || YEAR_JOURNAL.test(inner)) return "";
  const hit = CITED.exec(inner);
  if (!hit) return `(${inner})`;
  const before = inner.slice(0, hit.index).replace(/[\s,;:]+$/u, "").replace(/\s+(?:et|de|selon|dont|par)$/u, "").trim();
  // Un reste sans vraie phrase (« Int J ») est encore un nom de revue.
  return before.split(/\s+/).length >= 2 && /(?:^|\s)\p{Ll}{4,}/u.test(before) ? `(${before})` : "";
}

// Un nom de revue : des mots en capitale reliés par « of », « and », « la », « & »…
const JOURNAL_WORD = "\\p{Lu}[\\p{L}'’]*";
const JOURNAL = `${JOURNAL_WORD}(?:,?\\s+(?:(?:of|and|in|the|for|on|de|et|&)\\s+)*${JOURNAL_WORD})*`;
const IN_JOURNAL = `,?\\s+(?:publi|paru)ée?s?\\s+(?:en\\s+${YEAR}\\s+)?dans\\s+(?:la\\s+revue\\s+|les?\\s+|la\\s+|the\\s+|l['’])?${JOURNAL}(?:\\s+en\\s+${YEAR})?`;

function cleanPlain(text: string): string {
  return text
    .replace(re(`\\bSelon\\s+PubMed,\\s+(une?)\\b`), (_m, a: string) => a[0].toUpperCase() + a.slice(1))
    .replace(re(IN_JOURNAL), "")
    .replace(re(`\\bSelon\\s+la\\s+(?:grande\\s+)?(méta-analyse|revue|étude)\\s+d(?:e\\s+|['’])${ET_AL}`), "Selon une $1")
    .replace(re(`\\bSelon\\s+${ET_AL}`), "Selon une étude")
    .replace(re(`\\s*,?\\s*(?:selon|d['’]après)\\s+${ET_AL}`), "")
    .replace(re(`\\s+d(?:e\\s+|['’])${ET_AL}`), "")
    .replace(re(`(^|[.!?:]\\s+)${ET_AL}`), "$1Des chercheurs")
    .replace(re(ET_AL), "des chercheurs");
}

/** Le texte d'un guide sans aucune référence, et avec les mots d'Emmanuel. */
export function readableGuideText(raw: string): string {
  const text = raw.replace(DOI, "").replace(EMPTY_PARENS, "");
  const parts = text.split(/(\([^()]*\))/u);
  let out = "";
  parts.forEach((part, i) => {
    if (!part.startsWith("(") || i % 2 === 0) {
      out += cleanPlain(part);
      return;
    }
    // « Dupont et al. (Revue, 2021, 351 personnes) » : tout le bloc est la source.
    const kept = ENDS_ET_AL.test(parts[i - 1] ?? "") ? "" : cleanParens(part.slice(1, -1));
    if (kept) out += kept;
    else out = out.replace(/\s+$/u, "");
  });
  if (out === raw) return emmanuelWords(raw);
  return emmanuelWords(out)
    .replace(/\s+([.,)])/gu, "$1")
    .replace(/([,;])\s*([.;])/gu, "$2")
    .replace(/ {2,}/gu, " ")
    .trim();
}

// « Glucides », jamais « féculents » ; jamais de tiret long.
function emmanuelWords(text: string): string {
  return text
    .replace(/légumes non féculents/giu, "légumes verts")
    .replace(/\b(\d+) féculents?\b/giu, "$1 sources de glucides")
    .replace(/\bun féculent blanc\b/gu, "le pain ou le riz blanc")
    .replace(/\b(U|u)n seul féculent\b/gu, "$1ne seule source de glucides")
    .replace(/\b(U|u)n féculent\b/gu, "$1ne source de glucides")
    .replace(/\b(L|l)e féculent\b/gu, "$1es glucides")
    .replace(/\bFéculents?\b/gu, "Glucides")
    .replace(/\bféculents?\b/gu, "glucides")
    .replace(/\s+—\s+voici/gu, " : voici")
    .replace(/\s+—\s+/gu, ", ");
}

/** Passe tout le contenu d'un guide (sections, listes, quiz), à n'importe quelle profondeur. */
export function readableGuideContent<T>(value: T): T {
  if (typeof value === "string") return readableGuideText(value) as T;
  if (Array.isArray(value)) return value.map((v) => readableGuideContent(v)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, readableGuideContent(v)])) as T;
  }
  return value;
}
