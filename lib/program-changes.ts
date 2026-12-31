// « Ce qui change dans ton programme » (29/12/2026) : la notification disait
// « regarde les changements » et aucun écran ne les montrait. Même principe que
// lib/plan-changes.ts (nutrition) : l'appareil garde ce qu'elle a vu la
// dernière fois, on compare. Fonctions pures, testées.

export interface ProgramLine {
  day: string;
  name: string;
  target: string;
  notes: string;
}

export type ProgramChange =
  | { kind: "ajout"; day: string; name: string; target: string }
  | { kind: "retrait"; day: string; name: string }
  | { kind: "jour"; name: string; from: string; to: string }
  | { kind: "reglage"; day: string; name: string; from: string; to: string }
  | { kind: "consigne"; day: string; name: string };

interface DayLike {
  day_label: string;
  exercises: { name: string; sets: number | null; reps: string | null; notes?: string | null }[];
}

export function programSnapshot(days: DayLike[]): ProgramLine[] {
  return days.flatMap((d) =>
    d.exercises.map((e) => ({
      day: d.day_label,
      name: e.name,
      target: [e.sets, e.reps?.trim()].filter(Boolean).join(" × "),
      notes: e.notes?.trim() ?? "",
    }))
  );
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Une ligne par exercice : le même jour d'abord, sinon le même nom un autre jour. */
export function diffPrograms(before: ProgramLine[], after: ProgramLine[]): ProgramChange[] {
  const left = [...before];
  const take = (test: (l: ProgramLine) => boolean) => {
    const i = left.findIndex(test);
    return i < 0 ? null : left.splice(i, 1)[0];
  };
  // Les exercices restés à leur place partent en premier : un doublon ajouté un
  // autre jour ne doit pas voler la ligne de celui qui n'a pas bougé.
  const inPlace = after.map((n) => take((l) => same(l.name, n.name) && same(l.day, n.day)));
  const out: ProgramChange[] = [];
  after.forEach((n, i) => {
    const kept = inPlace[i];
    const old = kept ?? take((l) => same(l.name, n.name));
    if (!old) return void out.push({ kind: "ajout", day: n.day, name: n.name, target: n.target });
    if (!kept) out.push({ kind: "jour", name: n.name, from: old.day, to: n.day });
    if (old.target !== n.target) out.push({ kind: "reglage", day: n.day, name: n.name, from: old.target, to: n.target });
    if (n.notes && old.notes !== n.notes) out.push({ kind: "consigne", day: n.day, name: n.name });
  });
  for (const l of left) out.push({ kind: "retrait", day: l.day, name: l.name });
  return out;
}

/** Un programme refait de zéro n'est pas une liste de changements : il se lit en entier. */
export function isNewProgram(before: ProgramLine[], after: ProgramLine[]): boolean {
  const names = new Set(before.map((l) => l.name.trim().toLowerCase()));
  const kept = after.filter((l) => names.has(l.name.trim().toLowerCase())).length;
  return after.length > 0 && kept < after.length / 2;
}
