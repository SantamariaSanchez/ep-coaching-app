import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_BRIDGE, allGuideBridges, guideBridge } from "../lead-magnet-bridge";
import { checkVocabulary } from "../content-vocabulary";
import { EN } from "../i18n-en";

test("chaque catégorie de guide nomme le problème suivant, sinon le texte générique", () => {
  assert.match(guideBridge("Nutrition").title, /tenir/);
  assert.match(guideBridge("Entraînement").text, /notes tes séances/);
  assert.deepEqual(guideBridge("Entrepreneuriat"), DEFAULT_BRIDGE);
  assert.deepEqual(guideBridge(null), DEFAULT_BRIDGE);
  assert.deepEqual(guideBridge("inconnue"), DEFAULT_BRIDGE);
});

test("ponts : aucun chiffre promis, pas de tiret cadratin, vocabulaire de marque, traduits", () => {
  for (const b of allGuideBridges()) {
    for (const s of [b.title, b.text]) {
      assert.ok(!/[—–]/.test(s), s);
      assert.ok(!/\d+\s*(?:kg|kilos?|%|semaines? pour)/i.test(s), s);
      assert.deepEqual(checkVocabulary(s).map((i) => i.why), [], s);
      assert.ok(EN[s], `traduction manquante : ${s}`);
    }
  }
});
