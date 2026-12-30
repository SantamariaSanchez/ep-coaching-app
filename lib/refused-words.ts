// Les mots qu'Emmanuel a refusés en toutes lettres. Ils sortaient en simple remarque, et la
// routine LinkedIn en a encore enregistré 3 posts le 30/12/2026 : ici ils sont refusés.
// Une seule liste, avec ce qui se dit à la place. Fichier pur, testé.

const REFUSED: { re: RegExp; say: string }[] = [
  { re: /(?<!\p{L})(?:la|ta|ma|sa|une|les|tes|des|cette|sur)\s+balances?(?!\p{L})/iu, say: "ton poids, te peser" },
  { re: /(?<!\p{L})lundis?(?!\p{L})/iu, say: "demain, ta prochaine séance, la semaine d'après" },
  // Un plateau-repas reste un plateau.
  { re: /(?<!\p{L})plateaux?(?!\p{L})(?![\s-]+(?:repas|de|du|d'))/iu, say: "tu stagnes" },
  { re: /(?<!\p{L})f[ée]culents?(?!\p{L})/iu, say: "glucides" },
  { re: /(?<!\p{L})craqu(?:er|é|ée|és|ées|age|ages)(?!\p{L})/iu, say: "ce qui s'est passé (« t'as mangé un burger »)" },
  { re: /(?<!\p{L})carnets?(?!\p{L})/iu, say: "logbook" },
  { re: /(?<!\p{L})pas de jus(?!\p{L})(?!\s+d)/iu, say: "t'as pas d'énergie" },
];

export function findRefusedWord(text: string | null | undefined): { word: string; say: string } | null {
  const clean = (text ?? "").replace(/’/g, "'");
  for (const { re, say } of REFUSED) {
    const m = clean.match(re);
    if (m) return { word: m[0].trim(), say };
  }
  return null;
}

export function refusedWordRefusal(...texts: (string | null | undefined)[]): string | null {
  const found = texts.map(findRefusedWord).find(Boolean);
  if (!found) return null;
  return `Refusé : « ${found.word} ». Emmanuel ne le dit jamais. À la place : ${found.say}. Rien n'a été enregistré.`;
}
