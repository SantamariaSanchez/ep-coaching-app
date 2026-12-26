import test from "node:test";
import assert from "node:assert/strict";
import { recentWeighs, weighUp } from "@/lib/weigh-up";

const log = (log_date: string, weight_morning: number | null) => ({ log_date, weight_morning });
const D = "2026-12-26";

test("le poids monte d'un jour à l'autre : la phrase, avec la moyenne de la semaine", () => {
  const before = recentWeighs([log("2026-12-25", 62), log("2026-12-24", 62.4), log("2026-12-22", 62.2)], D);
  assert.deepEqual(weighUp(D, 62.8, before), { average: 62.4 });
});

test("moins de 3 pesées dans la semaine : la phrase, sans moyenne", () => {
  assert.deepEqual(weighUp(D, 62.8, recentWeighs([log("2026-12-23", 62)], D)), { average: null });
  assert.deepEqual(weighUp(D, 62.8, recentWeighs([log("2026-12-19", 62), log("2026-12-18", 62)], D)), { average: null });
});

test("rien à dire : poids stable ou en baisse, première pesée, champ vide", () => {
  const before = recentWeighs([log("2026-12-25", 62)], D);
  assert.equal(weighUp(D, 62.2, before), null);
  assert.equal(weighUp(D, 61, before), null);
  assert.equal(weighUp(D, null, before), null);
  assert.equal(weighUp(D, 62.8, []), null);
});

test("forte hausse ou longue pause : on ne dit pas que c'est de l'eau", () => {
  assert.equal(weighUp(D, 65, recentWeighs([log("2026-12-25", 62)], D)), null);
  assert.equal(weighUp(D, 62.8, recentWeighs([log("2026-12-10", 62)], D)), null);
});

test("la pesée du jour et celles d'après ne comptent pas comme « avant »", () => {
  assert.deepEqual(recentWeighs([log(D, 63), log("2026-12-27", 63), log("2026-12-25", null), log("2026-12-24", 62)], D), [{ date: "2026-12-24", kg: 62 }]);
});
