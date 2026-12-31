// Le retour de check-in tient en 2 choses : ce que le coach a vu, et un seul
// geste pour la semaine. Pas de note : une note sur 10 fait craindre le
// prochain bilan, un geste dit quoi faire. Le tout reste un seul texte en
// base (coach_notes), pour que les anciens retours s'affichent tels quels.
const MARK = "Ton geste de la semaine : ";

export function joinReply(seen: string, gesture: string): string {
  const s = seen.trim();
  const g = gesture.trim().replace(/\s+/g, " ");
  if (!g) return s;
  return s ? `${s}\n\n${MARK}${g}` : `${MARK}${g}`;
}

export function splitReply(text: string | null | undefined): { seen: string; gesture: string } {
  const full = (text ?? "").trim();
  const at = full.lastIndexOf(MARK);
  if (at === -1) return { seen: full, gesture: "" };
  const gesture = full.slice(at + MARK.length).trim();
  // Un texte écrit après le geste : on ne coupe pas, rien ne doit se perdre.
  if (gesture.includes("\n")) return { seen: full, gesture: "" };
  return { seen: full.slice(0, at).trim(), gesture };
}

/** Le geste tant qu'il sert : 7 jours après le retour du coach, puis il s'efface. */
export function currentGesture(row: { coach_notes: string | null; coach_replied_at: string | null } | null | undefined, now: Date = new Date()): string {
  if (!row?.coach_replied_at) return "";
  const age = now.getTime() - new Date(row.coach_replied_at).getTime();
  return age >= 0 && age < 7 * 86400000 ? splitReply(row.coach_notes).gesture : "";
}
