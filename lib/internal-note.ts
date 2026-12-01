// Notes de production dans le CTA (01/12) : 15 scripts avaient leurs « NOTE
// INTERNE » (hooks de test, titres candidats, consignes de tournage) collées
// au CTA, qui part tel quel dans la description publiée. Le CTA ne garde que
// la phrase dite ; la note va dans le brouillon du script (panneau Brouillon
// du Studio). Fichier pur, testé dans lib/__tests__/internal-note.test.ts.

const NOTE_RE = /\n*\s*(NOTE INTERNE\b[\s\S]*)$/i;

export function splitInternalNote(text: string | null | undefined): { clean: string | null; note: string | null } {
  if (!text) return { clean: text ?? null, note: null };
  const m = text.match(NOTE_RE);
  if (!m || m.index === undefined) return { clean: text, note: null };
  const clean = text.slice(0, m.index).trim();
  return { clean: clean || null, note: m[1].trim() };
}

/** Ajoute la note au brouillon existant, sans la dupliquer. */
export function appendToDraft(draft: string | null | undefined, note: string | null): string | null {
  if (!note) return draft ?? null;
  const base = (draft ?? "").trim();
  if (base.includes(note)) return base;
  return base ? `${base}\n\n${note}` : note;
}
