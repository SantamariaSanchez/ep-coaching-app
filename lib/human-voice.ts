// Voix humaine des messages générés par l'IA de l'appli (relances, coach IA,
// email au lead). Retour d'Emmanuel (09/12) : « ça fait beaucoup trop IA ».
// Deux couches : des consignes ajoutées au prompt système, puis un nettoyage
// déterministe du texte avant envoi (ce que le modèle laisse passer quand même).
// Fichier pur, testé dans lib/__tests__/human-voice.test.ts.

/** Consignes ajoutées à chaque prompt système qui écrit à un client ou un lead. */
export const HUMAN_VOICE_RULES = `Écris comme un coach qui tape un message sur son téléphone, pas comme un assistant.
- Phrases courtes, tutoiement, mots du quotidien. « En fait », « du coup », « ouais » sont permis.
- Aucun emoji, aucun tiret cadratin, aucun gras, aucune liste à puces, aucun titre.
- Jamais « N'hésite pas », « Je suis là pour toi », « Super question », « Excellente question », « Bravo pour », « Ensemble », « aventure », « parcours », « voyage », « Prends soin de toi ».
- Jamais de contraste « ce n'est pas X, c'est Y » ni « le problème n'est pas X ».
- Pas de morale ni de phrase de motivation générique en fin de message : termine sur l'action ou la question.`;

const OPENERS = /^(?:(?:super|excellente|tr[eè]s bonne|bonne) question|merci pour ton message|merci de ton message|je comprends tout [àa] fait|je comprends parfaitement)\s*[!.,:]*\s*/i;
const CLOSERS = /\s*(?:n['’]h[ée]site (?:surtout )?pas [^.!?\n]*[.!]?|je suis l[àa] pour toi[^.!?\n]*[.!]?|on est ensemble[^.!?\n]*[.!]?|prends soin de toi[^.!?\n]*[.!]?)\s*$/i;
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu;

/** Nettoie un message généré : emojis, tirets cadratins, markdown, formules d'assistant. */
export function humanizeGenerated(raw: string): string {
  let t = (raw ?? "").replace(/\r\n/g, "\n");
  t = t.replace(EMOJI, "");
  t = t.replace(/\s*[—–]\s*/g, ", ");
  t = t.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1");
  t = t.replace(/^#{1,6}\s+/gm, "").replace(/^\s*[-*•]\s+/gm, "");
  t = t.replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ");
  // Les formules d'ouverture et de fin d'assistant, répétées si besoin.
  for (let i = 0; i < 3; i++) {
    const before = t;
    t = t.trim().replace(OPENERS, "").replace(CLOSERS, "");
    if (t === before.trim()) break;
  }
  t = t.replace(/,\s*([.!?])/g, "$1").replace(/\n{3,}/g, "\n\n").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

/** Retire les emojis d'un titre ou d'un texte court (notifications) sans toucher au reste. */
export function stripEmoji(raw: string): string {
  return (raw ?? "").replace(EMOJI, "").replace(/[ \t]{2,}/g, " ").replace(/^[ \t]+|[ \t]+$/gm, "").trim();
}
