import { test } from "node:test";
import assert from "node:assert/strict";
import { platesPerSide, totalFromPlates, formatPerSide, isPlateLoaded, defaultBar } from "../plates";

test("platesPerSide : 100 kg sur barre de 20 = 25 + 15 par côté", () => {
  assert.deepEqual(platesPerSide(100, 20), { perSide: [25, 15], remainderPerSide: 0 });
  assert.deepEqual(platesPerSide(62.5, 20), { perSide: [20, 1.25], remainderPerSide: 0 });
  assert.deepEqual(platesPerSide(20, 20).perSide, []);
  assert.deepEqual(platesPerSide(15, 20).perSide, []);
});

test("platesPerSide : le reste est signalé quand on ne tombe pas pile", () => {
  const r = platesPerSide(61, 20);
  assert.deepEqual(r.perSide, [20]);
  assert.equal(r.remainderPerSide, 0.5);
});

test("platesPerSide : presse sans barre", () => {
  assert.deepEqual(platesPerSide(140, 0).perSide, [25, 25, 20]);
});

test("totalFromPlates est l'inverse de platesPerSide", () => {
  for (const total of [40, 57.5, 100, 132.5, 180]) {
    const { perSide } = platesPerSide(total, 20);
    assert.equal(totalFromPlates(20, perSide), total);
  }
});

test("formatPerSide regroupe les disques identiques", () => {
  assert.equal(formatPerSide([25, 25, 20, 2.5]), "2 × 25 + 20 + 2,5");
  assert.equal(formatPerSide([]), "");
});

test("isPlateLoaded : barres et presses oui, haltères, poulies et machines non", () => {
  for (const n of ["Squat barre", "Squat", "Soulevé de terre roumain", "Hip thrust", "Développé couché", "Presse à cuisses", "Hack squat", "Rowing barre", "Squat pendulaire", "Smith squat", "Curl barre EZ", "Développé couché à la Smith"]) {
    assert.equal(isPlateLoaded(n), true, n);
  }
  for (const n of [
    "Développé couché haltères", "Tirage vertical poulie", "Tirage vertical prise large", "Squat bulgare haltères", "Squat goblet",
    "Leg extension", "Leg curl assis", "Hip thrust machine", "Chest press", "Curl biceps", "Élévations latérales",
    "Traction barre fixe", "Rowing T-bar", "Landmine press", "Extension triceps à la poulie", "Pompes", "Fentes marchées haltères",
    "Rowing assis machine", "Abduction hanche machine", "Kickback à la poulie",
  ]) {
    assert.equal(isPlateLoaded(n), false, n);
  }
});

test("defaultBar : 0 sur presse et hack, 20 sur barre", () => {
  assert.equal(defaultBar("Presse à cuisses"), 0);
  assert.equal(defaultBar("Hack squat"), 0);
  assert.equal(defaultBar("Squat barre"), 20);
  assert.equal(defaultBar("Curl barre EZ"), 10);
});
