import test from "node:test";
import assert from "node:assert/strict";
import { EXERCISE_LIBRARY_SEED } from "../exercise-library-seed";
import { generateProgramPlan, type GeneratedProgramPlan } from "../plan-generator";
import { sessionSetBudget, weeklySetsCeilingFor } from "../coaching-knowledge";
import { withCatalogue, type LibraryExercise } from "../../utils/exercise-library";

// N'importe qui ouvre l'appli : sans matériel, avec une douleur, avec 30
// minutes. Chacun doit recevoir de vraies séances (25/12/2026).

const LIB = EXERCISE_LIBRARY_SEED.map((e, i) => ({ id: String(i), ...e, position: null, microloadable: null, accessories: [] })) as unknown as LibraryExercise[];
const names = (p: GeneratedProgramPlan) => p.days.flatMap((d) => d.exercises.map((e) => e.name));
const setsOf = (d: GeneratedProgramPlan["days"][number]) => d.exercises.reduce((n, e) => n + Number(e.sets), 0);
const PAINS = ["genou", "dos", "épaule", "coude", "poignet", "hanche", "cheville", "nuque"];

test("chaque lieu, chaque rythme, chaque durée : jamais une séance vide ou de 2 exercices", () => {
  for (const place of ["salle", "domicile_equipe", "domicile_minimal"] as const) {
    for (let n = 2; n <= 6; n++) {
      for (const minutes of [30, 45, 60, 90]) {
        const plan = generateProgramPlan(n, LIB, null, null, place, null, { level: "debutant", sessionMinutes: minutes });
        for (const d of plan.days) {
          assert.ok(d.exercises.length >= 3, `${place} ${n}x${minutes} ${d.dayLabel} : ${d.exercises.length} exercices`);
          assert.ok(setsOf(d) >= 6, `${place} ${n}x${minutes} ${d.dayLabel} : ${setsOf(d)} séries`);
          assert.ok(setsOf(d) <= sessionSetBudget(minutes) + 1, `${place} ${n}x${minutes} ${d.dayLabel} déborde : ${setsOf(d)}`);
        }
      }
    }
  }
});

test("30 minutes : 3 exercices, et les grands muscles restent tous dans la semaine", () => {
  for (const place of ["salle", "domicile_equipe", "domicile_minimal"] as const) {
    for (const n of [2, 3, 4]) {
      const plan = generateProgramPlan(n, LIB, null, null, place, null, { level: "debutant", sessionMinutes: 30 });
      for (const d of plan.days) assert.equal(d.exercises.length, 3, `${place} ${n} ${d.dayLabel}`);
      for (const g of ["Quadriceps", "Dos", "Pectoraux"]) assert.ok(plan.weeklySetsByGroup[g] >= 2, `${place} ${n} : ${g}`);
      assert.ok((plan.weeklySetsByGroup.Fessiers ?? 0) + (plan.weeklySetsByGroup["Ischio-jambiers"] ?? 0) >= 2, `${place} ${n}`);
    }
  }
});

test("chez soi sans rien : aucun élastique, aucun haltère, et tout le corps travaille", () => {
  for (let n = 2; n <= 6; n++) {
    const plan = generateProgramPlan(n, LIB, null, null, "domicile_minimal", null, { level: "debutant", sessionMinutes: 45 });
    for (const name of names(plan)) assert.equal(LIB.find((e) => e.name === name)?.equipment, "Poids du corps", name);
    for (const g of ["Quadriceps", "Fessiers", "Ischio-jambiers", "Dos", "Pectoraux"]) assert.ok(plan.weeklySetsByGroup[g] >= 2, `${g} sur ${n} séances`);
  }
  const band = generateProgramPlan(3, LIB, null, null, "domicile_minimal", null, { level: "debutant", gymEquipment: ["resistance_bands"] });
  assert.ok(names(band).some((n) => /élastique/.test(n)), "l'élastique revient quand elle en a un");
});

test("chez soi avec du matériel : haltères, banc et élastiques, jamais une barre ni une machine", () => {
  for (let n = 2; n <= 6; n++) {
    const plan = generateProgramPlan(n, LIB, null, null, "domicile_equipe", null, { level: "debutant", sessionMinutes: 60 });
    for (const name of names(plan)) {
      const eq = LIB.find((e) => e.name === name)?.equipment ?? "";
      assert.ok(["Haltères", "Poids du corps", "Élastique"].includes(eq), `${name} ${eq}`);
    }
  }
});

test("fessiers en priorité : bien plus de séries, sur 2 séances, sans dépasser le temps ni le plafond", () => {
  for (const place of ["salle", "domicile_minimal"] as const) {
    for (const n of [3, 4]) {
      const opt = { level: "debutant" as const, sessionMinutes: 60 };
      const base = generateProgramPlan(n, LIB, null, null, place, null, opt);
      const plan = generateProgramPlan(n, LIB, null, null, place, null, { ...opt, priorityGroups: ["Fessiers"] });
      assert.ok(plan.weeklySetsByGroup.Fessiers >= base.weeklySetsByGroup.Fessiers + 2, `${place} ${n} : ${base.weeklySetsByGroup.Fessiers} puis ${plan.weeklySetsByGroup.Fessiers}`);
      assert.ok(plan.weeklySetsByGroup.Fessiers <= weeklySetsCeilingFor("debutant"));
      assert.ok(plan.days.filter((d) => d.exercises.some((e) => e.muscle_group === "Fessiers")).length >= 2);
      for (const d of plan.days) assert.ok(setsOf(d) <= sessionSetBudget(60) + 1, d.dayLabel);
    }
  }
});

test("une douleur retire les mouvements qui appuient dessus, et la séance reste complète", () => {
  const off: Record<string, RegExp> = {
    genou: /fente|leg extension|hack|pendulum/i,
    dos: /soulevé de terre|extension de hanche/i,
    épaule: /développé épaules|écarté|au-dessus de la tête/i,
    coude: /pupitre|au-dessus de la tête/i,
    poignet: /pompes|dips|poignet/i,
    hanche: /fente|pieds hauts|adduction/i,
    cheville: /fente|mollets/i,
    nuque: /shrug|pull-over|soulevé de terre/i,
  };
  for (const place of ["salle", "domicile_equipe", "domicile_minimal"] as const) {
    for (const pain of PAINS) {
      const plan = generateProgramPlan(3, LIB, null, null, place, pain, { level: "debutant", sessionMinutes: 60 });
      for (const n of names(plan)) assert.ok(!off[pain].test(n), `${place} ${pain} : ${n}`);
      for (const d of plan.days) assert.ok(d.exercises.length >= 3, `${place} ${pain} ${d.dayLabel} : ${d.exercises.length}`);
    }
  }
  // Tout à la fois : il reste de quoi s'entraîner en salle.
  const all = generateProgramPlan(2, LIB, null, null, "salle", PAINS.join(", "), { level: "debutant", sessionMinutes: 45 });
  for (const d of all.days) assert.ok(d.exercises.length >= 4, d.dayLabel);
});

test("une débutante lit des noms de séance qu'elle comprend", () => {
  const plan = generateProgramPlan(5, LIB, null, null, "salle", null, { level: "debutant" });
  for (const d of plan.days) assert.ok(!/push|pull|legs|full body/i.test(d.dayLabel), d.dayLabel);
});

test("un mouvement ajouté au catalogue est proposé avant sa ligne en base", () => {
  const known = LIB.filter((e) => e.name !== "Tirage sac à dos");
  const merged = withCatalogue(known, new Set(known.map((e) => e.name)));
  assert.ok(merged.some((e) => e.name === "Tirage sac à dos"));
  assert.equal(merged.length, LIB.length);
  // Archivé en base : il ne revient pas par la fenêtre.
  assert.ok(!withCatalogue(known, new Set(LIB.map((e) => e.name))).some((e) => e.name === "Tirage sac à dos"));
  // Base illisible : on ne fait pas semblant.
  assert.equal(withCatalogue([], new Set()).length, 0);
});
