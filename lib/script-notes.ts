// Remarques de style sur un script : elles informent, elles ne bloquent plus.
//
// Emmanuel, 25/12 : « les trucs qui te disent mot interdit, ça sert à rien, tu
// dois appliquer ce que disent les transcriptions ». Le Studio n'empêche donc
// plus d'enregistrer pour une tournure, un mot ou un titre. Ce qui bloque
// encore : la transcription d'origine, la durée du reel, et ce qui rendrait le
// script incohérent (points clés, description, format).

const HEADS = [
  /^Titre hook refusé, rien n'est enregistré\s*:\s*/i,
  /^(Titre|Sujet) refusé, rien n'est enregistré\s*:\s*/i,
  /^Refusé\s*:\s*/i,
  // Message en plusieurs lignes (tournures, accroche, thème, forme répétée) : la
  // 1re ligne annonce un refus qui n'a pas lieu, on garde les lignes utiles.
  /^Script refusé[^\n]*\n(?:- )?/i,
];
const TAILS = /\s*(Rien n'a été enregistré|Rien n'est enregistré|Rien n'a été modifié|Rien n'est modifié)\.?\s*$/i;

/** Un ancien refus devient une remarque : plus de « Refusé », plus de « rien n'est enregistré ». */
export function asNote(refusal: string | null | undefined): string | null {
  if (!refusal) return null;
  let note = refusal.trim();
  for (const head of HEADS) note = note.replace(head, "");
  note = note.replace(TAILS, "").trim();
  if (!note) return null;
  return note.charAt(0).toUpperCase() + note.slice(1);
}

export const NOTES_HEAD = "Remarques, rien n'est bloqué (à relire à voix haute, garde ce que la transcription dit vraiment) :";

/** Les remarques ajoutées à la réponse d'un enregistrement réussi. */
export function notesBlock(notes: (string | null | undefined)[]): string {
  const kept = [...new Set(notes.map(asNote).filter((n): n is string => !!n))];
  if (!kept.length) return "";
  return `\n\n${NOTES_HEAD}\n${kept.map((n) => `- ${n}`).join("\n")}`;
}
