import { test } from "node:test";
import assert from "node:assert/strict";
import { brandFood, brandFoods } from "../open-food-facts";

const n = { "energy-kcal_100g": 72, proteins_100g: 10.24, carbohydrates_100g: 5.9, fat_100g: 0.8 };
test("produit de marque : nom, marque ajoutée, macros arrondies", () => {
  const f = brandFood({ product_name: "Dessert vanille", brands: ["xx:danone", "xx:Yopro"], nutriments: n })!;
  assert.equal(f.name, "Dessert vanille, Yopro");
  assert.equal(f.proteins_per_100, 10.2);
  assert.equal(brandFood({ product_name: "Yopro vanille", brands: "Yopro", nutriments: n })!.name, "Yopro vanille");
});
test("fiches inutilisables écartées, doublons retirés", () => {
  assert.equal(brandFood({ product_name: "Sans calories", nutriments: {} }), null);
  assert.equal(brandFood({ product_name: "Faux", nutriments: { ...n, "energy-kcal_100g": 5 } }), null);
  assert.equal(brandFoods([{ product_name: "A", nutriments: n }, { product_name: "a", nutriments: n }, null]).length, 1);
  assert.deepEqual(brandFoods(undefined), []);
});
