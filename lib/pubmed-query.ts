// PubMed n'est indexé qu'en anglais : on tape en français, l'appli traduit les
// mots courants de la muscu et de la nutrition. Un mot inconnu part tel quel
// (« creatine », « leucine », un nom d'auteur).
const FR_EN: [RegExp, string][] = [
  [/\b(perte de (gras|graisse|poids)|maigrir|perdre du (gras|poids)|sèche)\b/gi, "fat loss"],
  [/\b(prise de (muscle|masse)|hypertrophie|prendre du muscle)\b/gi, "muscle hypertrophy"],
  [/\b(cycle menstruel|règles|cycle)\b/gi, "menstrual cycle"],
  [/\b(jeûne intermittent|jeûne)\b/gi, "intermittent fasting"],
  [/\bcourbatures?\b/gi, "delayed onset muscle soreness"],
  [/\b(repos entre (les )?séries|temps de repos)\b/gi, "rest interval resistance training"],
  [/\b(musculation|muscu)\b/gi, "resistance training"],
  [/\bprotéines?\b/gi, "protein intake"],
  [/\bcréatine\b/gi, "creatine supplementation"],
  [/\bcaféine\b/gi, "caffeine"],
  [/\bglucides?\b/gi, "carbohydrate"],
  [/\blipides?\b/gi, "dietary fat"],
  [/\bfibres?\b/gi, "dietary fiber"],
  [/\bsommeil\b/gi, "sleep"],
  [/\bfaim\b/gi, "appetite"],
  [/\b(fessiers?|fesses)\b/gi, "gluteus maximus"],
  [/\bcuisses?\b/gi, "quadriceps"],
  [/\bdos\b/gi, "latissimus dorsi"],
  [/\bventre\b/gi, "abdominal fat"],
  [/\bétirements?\b/gi, "stretching"],
  [/\béchauffement\b/gi, "warm-up"],
  [/\bmarche\b/gi, "walking"],
  [/\bpas par jour\b/gi, "daily steps"],
  [/\bcardio\b/gi, "aerobic exercise"],
  [/\bséries\b/gi, "training volume sets"],
  [/\bfréquence\b/gi, "training frequency"],
  [/\b(échec musculaire|échec)\b/gi, "training to failure"],
  [/\b(femmes?|filles?)\b/gi, "women"],
  [/\bdébutante?s?\b/gi, "untrained"],
  [/\bgrossesse\b/gi, "pregnancy"],
  [/\bménopause\b/gi, "menopause"],
];
const SMALL = /(^|\s)(le|la|les|l'|de|du|des|d'|et|ou|à|au|aux|en|un|une|pour|sur|avec|chez|dans)(?=\s|$)/gi;

export function toPubMedQuery(input: string): string {
  // \b ne connaît pas les accents : on borne les mots nous-mêmes.
  let s = ` ${input.trim().toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ")} `;
  for (const [re, en] of FR_EN) {
    const body = re.source.replace(/^\\b/, "").replace(/\\b$/, "");
    s = s.replace(new RegExp(`(^|[\\s'])(?:${body})(?=[\\s,.?!]|$)`, "gi"), `$1${en}`);
  }
  return s.replace(/\b([ld])'/g, " ").replace(SMALL, " ").replace(/[?!.,]/g, " ").replace(/\s+/g, " ").trim();
}
