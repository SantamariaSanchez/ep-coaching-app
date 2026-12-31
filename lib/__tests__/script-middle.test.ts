import { test } from "node:test";
import assert from "node:assert/strict";
import { hasRelaunch, middleNote, middleSentences } from "../script-middle";

const flat = "Tu poses ton sac. Tu prends un banc. Tu règles la machine. Ton poids est noté. Tu fais 10 répétitions. Tu te reposes 3 minutes. Tu recommences ta série. Tu ranges tes poids.";

test("un milieu plat est signalé, avec la phrase où ça se passe", () => {
  assert.equal(hasRelaunch(flat), false);
  assert.match(middleNote("reel", flat) ?? "", /Rien ne relance au milieu/);
});

test("une question, une objection ou un retournement au milieu suffit", () => {
  for (const turn of ["Et le pire, c'est la semaine d'après.", "Tu sais ce qui bloque ?", "« J'ai pas le temps. »", "Tu vas me dire que c'est court."]) {
    assert.equal(middleNote("reel", flat.replace("Tu fais 10 répétitions.", turn)), null, turn);
  }
});

test("une relance au début ou à la fin ne compte pas", () => {
  assert.equal(hasRelaunch(flat.replace("Tu poses ton sac.", "Mais t'attends quoi ?").replace("Tu ranges tes poids.", "Et c'est tout.")), false);
});

test("seulement les reels, et un mot qui commence pareil n'est pas une relance", () => {
  assert.equal(middleNote("linkedin", flat), null);
  assert.equal(middleNote("reel", ""), null);
  assert.equal(hasRelaunch(flat.replace("Tu fais 10 répétitions.", "Étape numéro 2 aujourd'hui.")), false);
  assert.ok(middleSentences(flat).length >= 2);
});
