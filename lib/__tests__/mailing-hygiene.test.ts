import { test } from "node:test";
import assert from "node:assert/strict";
import { emailsToRemoveFromList, wrapBrandedEmail, BREVO_UNSUBSCRIBE_TAG } from "../mailing-audience";

test("retire de la liste les adresses hors audience, sans tenir compte de la casse", () => {
  const list = ["a@x.fr", "Ancien@X.fr", "b@x.fr", "parti@x.fr", "parti@x.fr"];
  const keep = ["A@x.fr", "b@x.fr"];
  assert.deepEqual(emailsToRemoveFromList(list, keep), ["Ancien@X.fr", "parti@x.fr"]);
});

test("audience vide : toute la liste part", () => {
  assert.deepEqual(emailsToRemoveFromList(["a@x.fr"], []), ["a@x.fr"]);
  assert.deepEqual(emailsToRemoveFromList([], ["a@x.fr"]), []);
});

test("lien de désinscription seulement quand demandé (campagnes)", () => {
  assert.ok(wrapBrandedEmail("<p>Salut</p>", { unsubscribe: true }).includes(`href="${BREVO_UNSUBSCRIBE_TAG}"`));
  assert.ok(!wrapBrandedEmail("<p>Salut</p>").includes(BREVO_UNSUBSCRIBE_TAG));
});
