import test from "node:test";
import assert from "node:assert/strict";
import { bestSet, ENERGY_WORDS, FEELING_WORDS, liftsSinceLast, wordFor } from "../session-recap";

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
