import test from "node:test";
import assert from "node:assert/strict";
import { MOVEMENTS, isHomeMovement, missingMovements, movementLabel, movementOf, sessionMovements, variantsIn } from "../exercise-catalogue";
import { MACHINE_BRANDS, EQUIPMENT_OPTIONS } from "../exercise-library-content";
import { MUSCLE_GROUPS } from "../volume-data";

const gym = MOVEMENTS.filter((m) => !m.home);

test("catalogue court, sans doublon, sans marque, sans tiret cadratin", () => {
  assert.equal(new Set(MOVEMENTS.map((m) => m.name)).size, MOVEMENTS.length);
  assert.ok(gym.length <= 45, String(gym.length));
  for (const m of MOVEMENTS) {
    assert.doesNotMatch(m.name + m.how + (m.variants ?? []).join(), /[—–]/, m.name);
    for (const b of MACHINE_BRANDS) assert.ok(!m.name.includes(b), m.name);
    assert.ok((EQUIPMENT_OPTIONS as readonly string[]).includes(m.equipment), m.name);
  }
});

test("en salle : aucun poids du corps, aucun développé couché haltères", () => {
  for (const m of gym) assert.notEqual(m.equipment, "Poids du corps", m.name);
  assert.ok(!gym.some((m) => /développé.*halt/i.test(m.name)));
  assert.equal(isHomeMovement("Pompes"), true);
});

test("chaque muscle a au moins un mouvement de salle, les trapèzes sont dans le dos", () => {
  for (const g of MUSCLE_GROUPS) assert.ok(gym.some((m) => m.group === g), g);
  assert.ok(!(MUSCLE_GROUPS as readonly string[]).includes("Trapèzes"));
  assert.deepEqual([...new Set(gym.filter((m) => m.group === "Dos").map((m) => m.zone))], ["Grand dorsal", "Trapèzes, rhomboïdes"]);
});

test("chaque nom du catalogue retombe sur lui-même", () => {
  for (const m of MOVEMENTS) {
    assert.equal(movementOf(m.name)?.name, m.name);
    for (const v of m.variants ?? []) assert.equal(movementOf(movementLabel(m, [v]))?.group, m.group, `${m.name} ${v}`);
  }
});

test("un nom écrit à la main ou un ancien nom retrouve son mouvement", () => {
  const cases: [string, string][] = [
    ["Tirage vertical poulie haute (lat pulldown)", "Tirage vertical"], ["DC incline smith", "Développé incliné"], ["Chest press Technogym", "Développé horizontal"],
    ["Pec deck / Butterfly", "Écarté"], ["Reverse pec deck", "Oiseau"], ["Mollets à la presse", "Mollets debout"], ["Presse jambes pieds hauts", "Presse à cuisses pieds hauts"],
    ["RDL", "Soulevé de terre roumain"], ["Hip trust", "Hip thrust"], ["Low Row", "Tirage horizontal"], ["Leg curl couché", "Leg curl allongé"],
  ];
  for (const [name, move] of cases) assert.equal(movementOf(name)?.name, move, name);
  assert.equal(movementOf("Jongler"), null);
  assert.equal(movementOf(""), null);
});

test("précisions : ajoutées au nom, relues, et respect d'un nom écrit à la main", () => {
  const m = movementOf("Tirage vertical")!;
  assert.equal(movementLabel(m, ["1 bras", "prise serrée"]), "Tirage vertical prise serrée 1 bras");
  assert.deepEqual(variantsIn("Tirage vertical prise serrée 1 bras", m), ["prise serrée", "1 bras"]);
  assert.equal(variantsIn("Mon tirage", m), null);
});

test("rappel des mouvements d'une séance", () => {
  assert.ok(sessionMovements("Push 2").includes("Développé horizontal"));
  assert.ok(sessionMovements("Haut du corps A").includes("Tirage vertical"));
  assert.ok(sessionMovements("Bas").includes("Hip thrust"));
  assert.ok(sessionMovements("Dos et biceps").includes("Curl"));
  assert.deepEqual(sessionMovements("Séance A"), []);
  assert.ok(!missingMovements("Push", ["Chest press Matrix"]).includes("Développé horizontal"));
  for (const l of ["Push", "Pull", "Legs", "Haut", "Bas", "Full body", "Fessiers", "Pecs", "Épaules", "Bras", "Abdos", "Mollets", "Quadriceps", "Ischios"])
    for (const name of sessionMovements(l)) assert.ok(gym.some((m) => m.name === name), name);
});

test("rappel chez soi : jamais une machine, toujours de quoi remplir la séance", () => {
  const bare = new Set(MOVEMENTS.filter((m) => m.home && m.equipment === "Poids du corps").map((m) => m.name));
  const home = new Set(MOVEMENTS.filter((m) => m.home).map((m) => m.name));
  for (const [set, min] of [[bare, 5], [home, 7]] as const) {
    const list = missingMovements("Corps entier A", [], set);
    assert.ok(list.length >= min, list.join(", "));
    for (const l of ["Corps entier A", "Haut du corps", "Bas du corps", "Fessiers", "Jambes", "Dos, biceps", "Pecs, épaules, triceps"]) {
      const names = missingMovements(l, [], set);
      assert.ok(names.length > 0, l);
      for (const n of names) assert.ok(set.has(n), `${l} : ${n}`);
    }
  }
  assert.deepEqual(missingMovements("Fessiers", ["Pont fessier"], bare).includes("Pont fessier"), false);
});
