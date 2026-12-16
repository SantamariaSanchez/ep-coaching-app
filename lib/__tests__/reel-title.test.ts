import { test } from "node:test";
import assert from "node:assert/strict";
import { reelTitleIssues, reelTitleRefusal } from "../reel-title";

test("titre reel : une ligne, 3 à 7 mots, sans ponctuation", () => {
  assert.deepEqual(reelTitleIssues("Ta routine fessiers TikTok"), []);
  assert.deepEqual(reelTitleIssues("T'as pris des cuisses toi non"), []);
  assert.deepEqual(reelTitleIssues("Sauter ton petit-déj le matin"), []);
  assert.ok(reelTitleIssues("Ton petit-déj, je garde ou je vire ?").length > 0);
  assert.ok(reelTitleIssues("Tu connais l'histoire des deux copines qui commencent la salle le même mois").length > 0);
  assert.ok(reelTitleIssues("Gras").length > 0);
  assert.ok(reelTitleIssues("Six heures à ton avis").some((i) => i.includes("ton avis")));
  assert.ok(reelTitleIssues("Tu manges propre mais rien bouge").some((i) => i.includes("connecteur")));
  assert.ok(reelTitleIssues("Donc tes fessiers bougent pas").some((i) => i.includes("connecteur")));
  assert.deepEqual(reelTitleIssues("Leg curl assis ou allongé"), []);
  assert.deepEqual(reelTitleIssues("Ce que tu bois pendant ta sèche"), []);
  assert.equal(reelTitleRefusal("Ta première traction"), null);
  assert.match(reelTitleRefusal("Vrai ou faux version sueur ?")!, /refusé/);
});
