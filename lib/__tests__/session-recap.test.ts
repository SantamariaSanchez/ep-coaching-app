import test from "node:test";
import assert from "node:assert/strict";
import { bestSet, ENERGY_WORDS, FEELING_WORDS, FIRST_TIME_MIN_DAYS, liftsSinceFirst, liftsSinceLast, spanOf, wordFor } from "../session-recap";

const s = (weight: number | null, reps: number | null) => ({ weight, reps });

test("la meilleure série est la plus lourde, puis celle qui a le plus de répétitions", () => {
  assert.deepEqual(bestSet([s(40, 8), s(42.5, 6), s(42.5, 7), s(null, null)]), s(42.5, 7));
  assert.equal(bestSet([]), null);
});

test("on montre ce qui a monté : plus lourd, ou plus de répétitions au même poids", () => {
  const prev: Record<string, ReturnType<typeof s>[]> = { Presse: [s(40, 10)], Curl: [s(8, 10)], Rowing: [s(30, 12)], Pompes: [s(null, 8)] };
  const lifts = liftsSinceLast(
    [
      { name: "Presse", sets: [s(45, 8)] },
      { name: "Curl", sets: [s(8, 12)] },
      { name: "Rowing", sets: [s(27.5, 15)] },
      { name: "Pompes", sets: [s(null, 10)] },
      { name: "Nouveau", sets: [s(20, 10)] },
    ],
    (n) => prev[n] ?? []
  );
  assert.deepEqual(lifts.map((l) => l.name), ["Presse", "Curl", "Pompes"]);
});

test("une séance moins bonne ne donne aucune ligne", () => {
  assert.deepEqual(liftsSinceLast([{ name: "Presse", sets: [s(35, 10)] }], () => [s(40, 10)]), []);
});

test("le ressenti se lit en mots, et une question sans réponse reste vide", () => {
  assert.equal(wordFor(FEELING_WORDS, 4), "Bien");
  assert.equal(wordFor(ENERGY_WORDS, 1), "À plat");
  assert.equal(wordFor(FEELING_WORDS, 9), "Super");
  assert.equal(wordFor(FEELING_WORDS, null), null);
});

test("un jour sans rien de mieux, on montre d'où elle part, les plus gros écarts d'abord", () => {
  const start: Record<string, { days: number; sets: ReturnType<typeof s>[] }> = {
    Presse: { days: 35, sets: [s(40, 10)] },
    Curl: { days: 35, sets: [s(5, 12)] },
    Rowing: { days: 35, sets: [s(30, 12)] },
    Pompes: { days: 120, sets: [s(null, 3)] },
    Mollets: { days: 40, sets: [s(20, 10)] },
  };
  const lifts = liftsSinceFirst(
    [
      { name: "Presse", sets: [s(60, 8)] },
      { name: "Curl", sets: [s(10, 10)] },
      { name: "Rowing", sets: [s(25, 12)] },
      { name: "Pompes", sets: [s(null, 11)] },
      { name: "Mollets", sets: [s(25, 10)] },
      { name: "Nouveau", sets: [s(20, 10)] },
    ],
    (n) => start[n] ?? null
  );
  // Rowing a baissé, Nouveau n'a pas de début : jamais montrés. 3 lignes au plus.
  assert.deepEqual(lifts.map((l) => l.name), ["Curl", "Presse", "Mollets"]);
  assert.equal(lifts[0].days, 35);
});

test("rien n'a bougé depuis le début : aucune ligne, donc aucun reproche", () => {
  assert.deepEqual(liftsSinceFirst([{ name: "Presse", sets: [s(40, 10)] }], () => ({ days: 60, sets: [s(40, 10)] })), []);
});

test("le temps se dit en semaines, puis en mois", () => {
  assert.deepEqual(spanOf(FIRST_TIME_MIN_DAYS), { count: 3, unit: "semaines" });
  assert.deepEqual(spanOf(62), { count: 8, unit: "semaines" });
  assert.deepEqual(spanOf(130), { count: 4, unit: "mois" });
});
