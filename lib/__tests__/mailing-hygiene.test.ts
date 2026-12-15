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

import { addUnsubscribeLink, UNSUBSCRIBE_MARKER } from "../mailing-audience";
import { unsubscribeToken, verifyUnsubscribeToken, isMarketingOptedOut } from "../email-unsubscribe";

test("lien personnel de désinscription posé à la place du marqueur", () => {
  const html = wrapBrandedEmail("<p>Relance</p>");
  assert.ok(html.includes(UNSUBSCRIBE_MARKER));
  const out = addUnsubscribeLink(html, "https://x.fr/desinscription?u=1&t=abc");
  assert.ok(!out.includes(UNSUBSCRIBE_MARKER));
  assert.ok(out.includes('href="https://x.fr/desinscription?u=1&t=abc"'));
  assert.ok(addUnsubscribeLink("<html><body><p>x</p></body></html>", "https://x.fr/d").includes('href="https://x.fr/d"'));
});

test("jeton de désinscription : valide seulement pour la bonne personne et la bonne clé", () => {
  const t = unsubscribeToken("user-1", "clé");
  assert.ok(t);
  assert.equal(verifyUnsubscribeToken("user-1", t!, "clé"), true);
  assert.equal(verifyUnsubscribeToken("user-2", t!, "clé"), false);
  assert.equal(verifyUnsubscribeToken("user-1", t!, "autre"), false);
  assert.equal(verifyUnsubscribeToken("user-1", "court", "clé"), false);
  assert.equal(unsubscribeToken("user-1", null), null);
});

test("opt-out lu depuis le profil", () => {
  assert.equal(isMarketingOptedOut({ marketing_emails_opt_out_at: "2026-12-15T10:00:00Z" }), true);
  assert.equal(isMarketingOptedOut({ marketing_emails_opt_out_at: null }), false);
  assert.equal(isMarketingOptedOut(null), false);
});
