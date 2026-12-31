import { test } from "node:test";
import assert from "node:assert/strict";
import { findInventedObjection, inventedObjectionRefusal } from "../invented-objection";

test("« oui mais » est refusé, partout et sous toutes ses formes", () => {
  for (const t of [
    "« Oui mais moi ça m'arrive tous les week-ends. » Alors là c'est différent.",
    "Ouais, mais j'ai pas le temps.",
    "La discipline à la salle, OUI... mais pas à n'importe quel prix",
    "Là tu vas me dire que t'as pas le temps.",
    "« Et si je fais mal l'exercice ? » Tu te filmes.",
  ]) assert.ok(inventedObjectionRefusal(t), t);
});

test("le même argument dit directement passe", () => {
  for (const t of [
    "Si ça t'arrive tous les week-ends, c'est que ta diète est trop dure.",
    "Est-ce que le riz fait grossir ? Non.",
    "Oui, le riz blanc a peu de fibres. C'est pas ce qu'on va chercher dedans.",
    "Ça te dit oui, et le lendemain t'y vas pas, mais c'est pas grave.",
  ]) assert.equal(findInventedObjection(t), null, t);
  assert.equal(inventedObjectionRefusal(null, undefined, ""), null);
});
