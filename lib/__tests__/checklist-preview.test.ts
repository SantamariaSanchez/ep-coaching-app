import test from "node:test";
import assert from "node:assert/strict";
import { checklistPreview } from "../checklist-preview";
import { EN } from "../i18n-en";

const list = (n: number) => Array.from({ length: n }, (_, i) => `point ${i + 1}`);

test("une checklist montre trois points avant l'email, et compte le reste", () => {
  assert.deepEqual(checklistPreview([{ items: list(10) }]), { items: ["point 1", "point 2", "point 3"], remaining: 7 });
});

test("l'aperçu suit l'ordre même quand le premier groupe est court", () => {
  const r = checklistPreview([{ items: ["a"] }, { items: list(8) }]);
  assert.deepEqual(r, { items: ["a", "point 1", "point 2"], remaining: 6 });
});

test("jamais plus du tiers d'une petite liste, et rien sur une liste vide", () => {
  assert.equal(checklistPreview([{ items: list(5) }]).items.length, 1);
  assert.equal(checklistPreview([{ items: list(6) }]).items.length, 2);
  assert.deepEqual(checklistPreview([]), { items: [], remaining: 0 });
});

test("les nouveaux textes de la page existent en anglais", () => {
  for (const k of ["autres points à cocher, un par un.", "autre point à cocher.", "La liste entière, à cocher point par point.", "Voir toute la liste gratuitement"]) {
    assert.ok(EN[k], k);
  }
});
