import { test } from "node:test";
import assert from "node:assert/strict";
import { dateToWeek, datesToPhase, phaseToDates, weekToDate } from "../roadmap-template-weeks";
import { validateRoadmapInput } from "../roadmap-validation";
import { roadmapTemplateToApplyInput, type RoadmapTemplateWithDetails } from "../../utils/roadmap-templates";

const START = "2027-01-04";

test("2 phases qui se suivent dans un modèle ne tombent jamais le même jour", () => {
  const a = phaseToDates(START, { start_week_offset: 0, end_week_offset: 8 });
  const b = phaseToDates(START, { start_week_offset: 8, end_week_offset: 16 });
  assert.deepEqual(a, { start_date: "2027-01-04", end_date: "2027-02-28" });
  assert.equal(b.start_date, "2027-03-01");
});

test("semaines vers dates, puis dates vers semaines : on retombe sur le modèle", () => {
  for (const p of [{ start_week_offset: 0, end_week_offset: 1 }, { start_week_offset: 3, end_week_offset: 12 }]) {
    assert.deepEqual(datesToPhase(START, phaseToDates(START, p)), p);
  }
  for (const w of [1, 2, 12, 52]) assert.equal(dateToWeek(START, weekToDate(START, w)), w);
});

test("un modèle donné à une cliente passe la vérification de l'éditeur", () => {
  const template: RoadmapTemplateWithDetails = {
    id: "t", coach_id: "c", name: "Perte de gras", objective: null, duration_weeks: 18, notes: null, created_at: "", updated_at: "",
    phases: [[0, 8], [8, 10], [10, 16], [16, 18]].map(([s, e], i) => ({
      id: String(i), template_id: "t", type: "deficit", label: `Phase ${i + 1}`, start_week_offset: s, end_week_offset: e, notes: null, position: i,
    })),
    milestones: [{ id: "m", template_id: "t", type: "custom", term: "long", label: "Fin", week_offset: 18, target_value: null, target_unit: null, description: null, position: 0 }],
  };
  const input = roadmapTemplateToApplyInput(template, START);
  assert.deepEqual(validateRoadmapInput(input).errors, []);
  assert.equal(input.end_date, "2027-05-09");
  assert.equal(input.objectives[0].target_date, input.end_date);
});
