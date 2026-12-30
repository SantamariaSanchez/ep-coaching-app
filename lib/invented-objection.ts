// « Oui mais… » : Emmanuel l'a refusé le 30/12/2026 (« arrête avec tes oui, ça c'est des
// mots interdits »). Mesuré le même jour : 66 de nos 146 reels, 7 vrais reels sur 407. Une
// objection que personne n'a posée, puis sa réponse, donnait le même plan à tous les textes.
// Fichier pur, testé.

const OBJECTION = [
  /(?<!\p{L})(?:oui|ouais)(?:[\s,.…]|bah|ben|bon)*\smais(?!\p{L})/iu,
  /(?<!\p{L})tu vas me (?:dire|r[ée]pondre)(?!\p{L})/iu,
  /«\s*(?:mais moi|et si (?:je|j'|on|ma|mon|mes)|bah du coup|ok,? mais)(?!\p{L})[^»\n]*»/iu,
];

export function findInventedObjection(text: string | null | undefined): string | null {
  const clean = (text ?? "").replace(/’/g, "'");
  for (const re of OBJECTION) {
    const m = clean.match(re);
    if (m) return m[0].trim();
  }
  return null;
}

export function inventedObjectionRefusal(...texts: (string | null | undefined)[]): string | null {
  const found = texts.map(findInventedObjection).find(Boolean);
  if (!found) return null;
  return `Refusé : « ${found} ». Emmanuel ne veut plus d'objection inventée suivie de sa réponse. Dis l'argument directement (« Si ça t'arrive tous les week-ends, ta diète est trop dure »), et suis l'ordre de la transcription au lieu d'ajouter ce morceau. Rien n'a été enregistré.`;
}
