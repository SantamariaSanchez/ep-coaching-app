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

test("rappel du matin : actions du jour et leads immobiles, sans doublon", async () => {
  const { leadMorningReminder } = await import("../lead-next-action");
  const now = new Date("2026-12-16T07:00:00Z");
  const base = { created_at: "2026-12-01T00:00:00Z", status_updated_at: "2026-12-05T00:00:00Z" };
  const leads = [
    { ...base, status: "contacte" as const, next_action: "Appeler Léa", next_action_on: "2026-12-16" },
    { ...base, status: "interesse" as const, next_action: "Relancer", next_action_on: "2026-12-14" },
    { ...base, status: "contacte" as const, next_action: "Plus tard", next_action_on: "2026-12-20" },
    { ...base, status: "contacte" as const, next_action: null, next_action_on: null },
    { ...base, status: "perdu" as const, next_action: "x", next_action_on: "2026-12-10" },
  ];
  const r = leadMorningReminder(leads, "2026-12-16", now);
  assert.equal(r?.due.length, 2);
  assert.equal(r?.stale.length, 1);
  assert.equal(r?.title, "2 actions prévues aujourd'hui · 1 lead à relancer");
  assert.match(r!.body, /Appeler Léa/);
});

test("rappel du matin : rien à faire, aucun rappel", async () => {
  const { leadMorningReminder } = await import("../lead-next-action");
  const now = new Date("2026-12-16T07:00:00Z");
  const r = leadMorningReminder(
    [{ status: "contacte" as const, next_action: "Plus tard", next_action_on: "2026-12-20", created_at: "2026-12-01T00:00:00Z", status_updated_at: "2026-12-01T00:00:00Z" }],
    "2026-12-16",
    now,
  );
  assert.equal(r, null);
});

test("rappel du matin : un lead muet depuis plus de 14 jours n'est plus compté à relancer", async () => {
  const { leadMorningReminder } = await import("../lead-next-action");
  const now = new Date("2026-12-17T07:00:00Z");
  const r = leadMorningReminder(
    [
      { status: "contacte" as const, next_action: null, next_action_on: null, created_at: "2026-11-01T00:00:00Z", status_updated_at: "2026-11-15T00:00:00Z" },
      { status: "interesse" as const, next_action: null, next_action_on: null, created_at: "2026-12-01T00:00:00Z", status_updated_at: "2026-12-10T00:00:00Z" },
    ],
    "2026-12-17",
    now,
  );
  assert.equal(r?.stale.length, 1);
  assert.equal(r?.title, "1 lead à relancer");
});
