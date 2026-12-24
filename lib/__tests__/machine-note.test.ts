import test from "node:test";
import assert from "node:assert/strict";
import { addSetting, brandIn, hasMachine, toggleBrand } from "../machine-note";

test("la marque se pose en tête, se change et s'enlève", () => {
  assert.equal(toggleBrand("", "Technogym"), "Technogym");
  assert.equal(toggleBrand("siège 4", "Technogym"), "Technogym, siège 4");
  assert.equal(toggleBrand("Technogym, siège 4", "Matrix"), "Matrix, siège 4");
  assert.equal(toggleBrand("Technogym, siège 4", "Technogym"), "siège 4");
  assert.equal(toggleBrand("Technogym", "Technogym"), "");
  assert.equal(brandIn("Technogym, siège 4"), "Technogym");
  assert.equal(brandIn("Plate loaded"), null);
});

test("un réglage s'ajoute à la suite", () => {
  assert.equal(addSetting("", "Siège"), "Siège ");
  assert.equal(addSetting("Technogym, siège 4", "Pieds"), "Technogym, siège 4, pieds ");
});

test("la marque n'est proposée que sur machine", () => {
  assert.equal(hasMachine("Presse à cuisses"), true);
  assert.equal(hasMachine("Pompes"), false);
});
