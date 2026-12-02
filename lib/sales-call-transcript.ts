// Transcript d'un appel de vente (onglet Appel de vente) : un transcript collé
// veut dire que l'appel a eu lieu, et ses questions sont des contenus à faire.

export const TRANSCRIPT_MAX = 60000;

/**
 * Questions trouvées dans un transcript, une par ligne, sans doublon.
 * Retire les étiquettes de locuteur (« Coach : », « [00:12] Sarah : »).
 * Le coach relit la liste avant de l'envoyer au Studio : ses propres questions
 * peuvent y être.
 */
export function questionsFromTranscript(transcript: string, max = 20): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const sentences = transcript
    .replace(/\r/g, "")
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(\[[^\]]*\]\s*)?([\p{L}' .-]{1,30}\s*:\s+)?/u, ""))
    .flatMap((l) => l.match(/[^.!?…]*\?/g) ?? []);
  for (const raw of sentences) {
    const q = raw.trim().replace(/\s+/g, " ");
    if (q.length < 12 || q.length > 200) continue;
    const key = q.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
    if (out.length >= max) break;
  }
  return out;
}

/** Ce qu'un transcript enregistré change sur l'appel. */
export function transcriptSideEffects(
  transcript: string | null,
  current: { show_up: boolean | null; prospect_questions: string | null }
): { show_up?: boolean; prospect_questions?: string } {
  if (!transcript || !transcript.trim()) return {};
  const out: { show_up?: boolean; prospect_questions?: string } = {};
  if (current.show_up === null) out.show_up = true;
  if (!current.prospect_questions?.trim()) {
    const qs = questionsFromTranscript(transcript);
    if (qs.length) out.prospect_questions = qs.join("\n");
  }
  return out;
}
