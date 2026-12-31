import { test } from "node:test";
import assert from "node:assert/strict";
import { hasSomethingPlanned } from "../next-week-plan";

test("un imprévu écrit ouvre le plan B", () => {
  for (const s of ["Déplacement mardi et mercredi", "week-end chez mes parents", "Rien le soir, mais je pars jeudi", "Non mais jeudi j'ai un repas"]) assert.equal(hasSomethingPlanned(s), true, s);
});

test("« non », « RAS » ou un champ vide n'ouvrent rien", () => {
  for (const s of [null, undefined, "", " ", "Non", "non.", "RAS", "rien", "Rien de prévu", "rien de spécial !", "Aucun", "-", "Pas spécialement"]) assert.equal(hasSomethingPlanned(s), false, String(s));
});
