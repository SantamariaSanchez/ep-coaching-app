import test from "node:test";
import assert from "node:assert/strict";
import { RECIPES, type Allergen, type Diet } from "../recipes-data";
import { canEat, recipeProblem, recipeScore, tasteFrom } from "../recipe-fit";

const at = { day: "2026-12-25", hour: 18 };

test("régime : une recette végane va à tout le monde, une omnivore à qui mange de tout", () => {
  const of = (d: Diet) => RECIPES.filter((r) => canEat(d, r)).length;
  assert.equal(of("omnivore"), RECIPES.length);
  assert.ok(of("pescetarien") > of("vegetarien") && of("vegetarien") > of("vegan") && of("vegan") > 80);
  assert.ok(!canEat("vegetarien", { diet: ["pescetarien"] }));
});

test("allergie, régime, dégoût : la recette n'est jamais « pour elle »", () => {
  for (const a of ["gluten", "lactose", "oeuf", "arachide", "fruits-a-coque", "soja", "poisson", "crustaces"] as Allergen[]) {
    const taste = tasteFrom({ diet_type: "omnivore", allergens: [a] });
    const ok = RECIPES.filter((r) => !recipeProblem(r, taste));
    assert.ok(ok.every((r) => !r.allergens.includes(a)), a);
    assert.ok(ok.length > 60, `${a} : ${ok.length}`);
  }
  const taste = tasteFrom({ disliked_foods: "Le thon, les champignons et la betterave" });
  assert.deepEqual(taste.disliked, ["thon", "champignon", "betterave"]);
  const left = RECIPES.filter((r) => !recipeProblem(r, taste));
  assert.ok(left.length < RECIPES.length && left.every((r) => !/thon|champignon|betterave/i.test([r.name, ...r.ingredients].join(" ").replace(/python|marathon/gi, ""))));
});

test("ordre : le prochain repas d'abord, de saison, et ça change d'un jour à l'autre", () => {
  const order = (a: typeof at) => [...RECIPES].sort((x, y) => recipeScore(y, "deficit", a) - recipeScore(x, "deficit", a)).slice(0, 12);
  const tonight = order(at);
  assert.ok(tonight.every((r) => r.meal === "diner"), tonight.map((r) => r.meal).join());
  assert.ok(tonight.every((r) => r.season.includes("hiver") || r.season.includes("toute-saison")));
  assert.ok(order({ ...at, hour: 8 }).every((r) => r.meal === "petit-dej"));
  assert.notDeepEqual(order({ ...at, day: "2026-12-26" }).map((r) => r.id), tonight.map((r) => r.id));
});
