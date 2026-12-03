import test from "node:test";
import assert from "node:assert/strict";
import { relaunchContext } from "../relaunch-context";

test("relance : objectif et niveau de la personne", () => {
  const c = relaunchContext({ goal: "prise_muscle", level: "confirme" });
  assert.match(c, /prendre du muscle/);
  assert.match(c, /confirmé/);
});

test("relance : relation à l'alimentation sensible, aucun chiffre", () => {
  for (const r of ["actuel", "incertain", "passe"]) {
    assert.match(relaunchContext({ goal: "perte_poids", eatingRelationship: r }), /ni de poids, ni de calories/);
  }
  assert.doesNotMatch(relaunchContext({ goal: "perte_poids", eatingRelationship: "non" }), /calories/);
});

test("relance : rien de connu, rien d'inventé", () => {
  assert.equal(relaunchContext({}), "");
  assert.equal(relaunchContext({ goal: "inconnu", level: "x" }), "");
});
