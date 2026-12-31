import test from "node:test";
import assert from "node:assert/strict";
import { frenchSpaces, makeT } from "../i18n";

test("une ligne ne peut plus commencer par deux points", () => {
  assert.equal(frenchSpaces("Tiens bon : tu dis « oui » à 50 % ?"), "Tiens bon\u00a0: tu dis «\u00a0oui\u00a0» à 50\u00a0%\u00a0?");
  assert.equal(makeT("fr")("{n} % de fait", { n: 80 }), "80\u00a0% de fait");
});

test("l'anglais n'est pas touché, une heure non plus", () => {
  assert.equal(makeT("en")("Zzz : test"), "Zzz : test");
  assert.equal(frenchSpaces("18:00 et 7h30"), "18:00 et 7h30");
});
