import { test } from "node:test";
import assert from "node:assert/strict";
import { latestMeasures } from "@/lib/measures-view";
import type { Measurement } from "@/utils/measurements";

const m = (measured_at: string, v: Partial<Measurement>) => ({ id: measured_at, client_id: "c", measured_at, ...v }) as Measurement;

test("une mesure absente de la dernière prise garde sa dernière valeur connue", () => {
  const rows = latestMeasures([m("2026-12-20", { weight: 60 }), m("2026-11-20", { weight: 62, waist: 72 }), m("2026-10-20", { waist: 74.5 })]);
  assert.deepEqual(rows.map((r) => [r.key, r.value, r.delta, r.since]), [["weight", 60, -2, "2026-11-20"], ["waist", 72, -2.5, "2026-10-20"]]);
});

test("une seule prise : aucun écart inventé", () => {
  assert.equal(latestMeasures([m("2026-12-20", { hips: 96 })])[0].delta, null);
});

test("2 méthodes de masse grasse ne se comparent pas", () => {
  const rows = latestMeasures([m("2026-12-20", { body_fat: 24, body_fat_method: "dexa" }), m("2026-11-20", { body_fat: 28, body_fat_method: "balance" })]);
  assert.equal(rows[0].delta, null);
});
