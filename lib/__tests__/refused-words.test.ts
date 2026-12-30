import { test } from "node:test";
import assert from "node:assert/strict";
import { findRefusedWord, refusedWordRefusal } from "../refused-words";

test("les mots qu'Emmanuel ne dit jamais sont refusés", () => {
  for (const t of [
    "S'il descend pendant que ta balance reste pareille.",
    "Alors tu attends lundi.",
    "Le protocole pour sortir d'un vrai plateau.",
    "Les féculents, tu les gardes.",
    "T'as craqué hier soir.",
    "Note-le dans ton carnet.",
    "T'as pas de jus à la salle.",
  ]) assert.ok(refusedWordRefusal(t), t);
});

test("les phrases voisines passent", () => {
  for (const t of [
    "Tu balances la charge en bas du mouvement.",
    "Ton plateau-repas du midi.",
    "Un plateau de fromages.",
    "Y'a pas de jus d'orange chez toi.",
    "Tu manges des glucides à chaque repas.",
    "Ton équilibre, tu le gardes.",
  ]) assert.equal(findRefusedWord(t), null, t);
  assert.equal(refusedWordRefusal(null, undefined, ""), null);
});
