import { test } from "node:test";
import assert from "node:assert/strict";
import { awayUntil, dayMonth, returnDate, staysSilent } from "../away";
import { clientLine } from "../client-line";

const prefs = { coaching: true, away_until: "2027-01-02" };

test("absente jusqu'à la veille du retour, tout reprend le jour même", () => {
  assert.equal(awayUntil(prefs, "2026-12-26"), "2027-01-02");
  assert.equal(awayUntil(prefs, "2027-01-01"), "2027-01-02");
  assert.equal(awayUntil(prefs, "2027-01-02"), null);
  assert.equal(returnDate("2026-12-26", 7), "2027-01-02");
  assert.equal(dayMonth("2027-01-01"), "1er janvier");
  assert.equal(dayMonth("2027-01-11"), "11 janvier");
});
test("sans date, ou avec une date abîmée, personne n'est absent", () => {
  for (const p of [null, undefined, {}, { away_until: true }, { away_until: "bientôt" }]) assert.equal(awayUntil(p, "2026-12-26"), null);
});
test("les rappels se taisent, un humain et le compte passent toujours", () => {
  for (const type of ["meal_reminder", "missed_session_reminder", "stagnation_escalation"]) assert.equal(staysSilent(prefs, type, "2026-12-26"), true);
  for (const type of ["new_message", "live_reminder", "trial_ended", "reminder", "coach_checkin"]) assert.equal(staysSilent(prefs, type, "2026-12-26"), false);
  assert.equal(staysSilent(prefs, "meal_reminder", "2027-01-02"), false);
});
test("le coach voit une absence, pas un silence à rattraper", () => {
  const l = clientLine({ weekNum: 6, daysSinceActivity: 12, awayUntil: "2027-01-02" });
  assert.equal(l.urgent, false);
  assert.equal(l.text, "Pas là, retour le 2 janvier");
  assert.equal(clientLine({ weekNum: 6, daysSinceActivity: 12, awayUntil: null }).urgent, true);
});
