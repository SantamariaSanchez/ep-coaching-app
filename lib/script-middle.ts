// La relance du milieu : l'endroit où on part.
//
// La capture du compte (25/12/2026) le dit : 8 vues sur 10 viennent de gens qui
// ne suivent pas, ce n'est donc pas la diffusion qui manque, c'est la 1re phrase
// et la relance. Sur 30 relances relevées dans les transcriptions, 21 commencent
// par « Et », « Mais », « Sauf » ou « Donc », et les autres posent une question
// ou font entendre quelqu'un. On regarde si une phrase fait ça entre 35 et 65 %
// du texte. C'est une remarque, jamais un refus.
const TURN = /^(?:«\s*)?(?:et|mais|sauf|donc|alors|du coup|par contre|parce que|le pire|la vraie question|tu vas me dire|on va te dire|maintenant|là)(?![\p{L}])/iu;

export function middleSentences(content: string, from = 0.35, to = 0.65): string[] {
  const sentences = content.replace(/\r/g, "").split(/(?<=[.!?…]»?)\s+|\n+/u).map((s) => s.trim()).filter(Boolean);
  const size = (s: string) => s.split(/\s+/).filter(Boolean).length;
  const total = sentences.reduce((n, s) => n + size(s), 0);
  let before = 0;
  return sentences.filter((s) => {
    const at = total ? before / total : 0;
    before += size(s);
    return at >= from && at <= to;
  });
}

export function hasRelaunch(content: string): boolean {
  return middleSentences(content).some((s) => s.includes("?") || s.includes("«") || TURN.test(s));
}

export function middleNote(platform: string, content: string): string | null {
  if (platform !== "reel" || !content.trim() || hasRelaunch(content)) return null;
  const [first] = middleSentences(content);
  return `Rien ne relance au milieu${first ? ` (autour de « ${first.slice(0, 70)} »)` : ""} : c'est là qu'on part. Va chercher la relance de la transcription (« Et le pire, c'est… », « Mais c'est pas ça le problème », une question, l'objection dite tout haut), et écris-la avant de filmer.`;
}
