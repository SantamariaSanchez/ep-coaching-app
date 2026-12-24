import { test } from "node:test";
import assert from "node:assert/strict";
import { clientLine } from "../client-line";

test("une seule information, la plus utile d'abord", () => {
  assert.deepEqual(clientLine({ weekNum: 6, alerts: 2, daysSinceActivity: 12, intakeIncomplete: true }), { text: "2 points à regarder", urgent: true });
  assert.deepEqual(clientLine({ weekNum: 6, daysSinceActivity: 12 }), { text: "Rien noté depuis 12 jours", urgent: true });
  assert.deepEqual(clientLine({ weekNum: 6, daysSinceActivity: 12, intakeIncomplete: true }), { text: "Fiche à finir", urgent: true });
  assert.deepEqual(clientLine({ weekNum: 6, daysSinceActivity: null }), { text: "Rien noté depuis un mois", urgent: true });
  assert.equal(clientLine({ weekNum: 6, daysSinceActivity: 1, intakeIncomplete: true }).text, "Fiche à finir");
  assert.deepEqual(clientLine({ weekNum: 6, daysSinceActivity: 1, phaseLabel: "Calibrage" }), { text: "Semaine 6 · Calibrage", urgent: false });
});

test("pause, fin de suivi et première semaine ne déclenchent pas d'alerte de silence", () => {
  assert.equal(clientLine({ status: "paused", daysSinceActivity: null }).urgent, false);
  assert.equal(clientLine({ status: "ended", alerts: 3 }).text, "Suivi terminé");
  assert.deepEqual(clientLine({ weekNum: 1, daysSinceActivity: null }), { text: "Semaine 1", urgent: false });
});
