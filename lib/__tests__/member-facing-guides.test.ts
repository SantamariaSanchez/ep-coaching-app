import { test } from "node:test";
import assert from "node:assert/strict";
import { isMemberFacingGuide } from "../resource-categories";

test("guides pour coachs exclus des envois aux membres", () => {
  assert.equal(isMemberFacingGuide({ category: "Entrepreneuriat", title: "Fixer ses prix" }), false);
  assert.equal(isMemberFacingGuide({ category: "Général", title: "Ton client t'avoue qu'il prend des SARMs" }), false);
  assert.equal(isMemberFacingGuide({ category: "Psychologie", title: "Garder tes clients motivés" }), false);
  assert.equal(isMemberFacingGuide({ category: "Nutrition", title: "Un pote à la salle te propose des SARMs : ce qu'il ne te dit pas" }), true);
  assert.equal(isMemberFacingGuide({ category: "Entraînement", title: "Tes premiers exercices à la salle" }), true);
});

import { isRealAccount } from "../internal-accounts";

test("adresses de domaines de test réservés : jamais comptées ni emailées", () => {
  assert.equal(isRealAccount({ email: "membre@ep-coaching.test" }), false);
  assert.equal(isRealAccount({ email: "x@demo.example" }), false);
  assert.equal(isRealAccount({ email: "vraie.personne@gmail.com" }), true);
});
