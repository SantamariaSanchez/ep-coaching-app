import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestedNextAction, isNextActionDue, needsNextAction, validNextActionDate } from "../lead-next-action";

test("prochaine action : suggestion selon le statut, rien pour un lead fermé", () => {
  assert.equal(suggestedNextAction("nouveau"), "Envoyer le premier message");
  assert.equal(suggestedNextAction("interesse"), "Proposer l'Audit Stratégique");
  assert.equal(suggestedNextAction(null), "Envoyer le premier message");
  assert.equal(suggestedNextAction("converti"), null);
  assert.equal(suggestedNextAction("perdu"), null);
});

test("prochaine action : échue aujourd'hui ou avant, jamais pour un lead fermé", () => {
  const today = "2026-12-16";
  assert.equal(isNextActionDue({ status: "contacte", next_action_on: "2026-12-16" }, today), true);
  assert.equal(isNextActionDue({ status: "contacte", next_action_on: "2026-12-10" }, today), true);
  assert.equal(isNextActionDue({ status: "contacte", next_action_on: "2026-12-17" }, today), false);
  assert.equal(isNextActionDue({ status: "perdu", next_action_on: "2026-12-10" }, today), false);
  assert.equal(needsNextAction({ status: "nouveau", next_action_on: null }), true);
  assert.equal(needsNextAction({ status: "converti", next_action_on: null }), false);
});

test("prochaine action : date au format AAAA-MM-JJ uniquement", () => {
  assert.equal(validNextActionDate("2026-12-20"), true);
  assert.equal(validNextActionDate("20/12/2026"), false);
  assert.equal(validNextActionDate("2026-13-45"), false);
});
