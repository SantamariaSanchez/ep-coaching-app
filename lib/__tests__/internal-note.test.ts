import { test } from "node:test";
import assert from "node:assert/strict";
import { splitInternalNote, appendToDraft } from "../internal-note";

test("la note interne sort du CTA, la phrase dite reste", () => {
  const r = splitInternalNote("Commente 011 et je t'envoie le guide.\n\nNOTE INTERNE : hooks de test. B : Avant de changer ton programme…");
  assert.equal(r.clean, "Commente 011 et je t'envoie le guide.");
  assert.match(r.note ?? "", /^NOTE INTERNE : hooks de test/);
});

test("sans note, rien ne change", () => {
  assert.deepEqual(splitInternalNote("Commente 822, et je te l'envoie"), { clean: "Commente 822, et je te l'envoie", note: null });
  assert.deepEqual(splitInternalNote(null), { clean: null, note: null });
});

test("le brouillon garde ce qu'il avait, sans doublon", () => {
  assert.equal(appendToDraft("Idée : filmer au parc", "NOTE INTERNE : x"), "Idée : filmer au parc\n\nNOTE INTERNE : x");
  assert.equal(appendToDraft("NOTE INTERNE : x", "NOTE INTERNE : x"), "NOTE INTERNE : x");
  assert.equal(appendToDraft(null, null), null);
});
