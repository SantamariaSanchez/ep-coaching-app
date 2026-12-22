import test from "node:test";
import assert from "node:assert/strict";
import { isExerciseTopic, realProblemsFirst, reelTopicRefusal } from "../reel-topics";

test("un duel ou un réglage de machine n'est pas un sujet de reel", () => {
  for (const t of ["Leg curl assis ou allongé", "Règle ta chest press", "Tu détestes le bulgare", "Tes élévations latérales", "Pas de hack squat dans ta salle", "Tes step-ups pour les fessiers", "Toute la pile au kickback"]) {
    assert.ok(reelTopicRefusal("reel", t), t);
  }
});

test("un vrai problème passe, même à la salle", () => {
  for (const t of ["J'ai tout gâché après un écart", "Un kilo de plus en une nuit", "Des abdos pour perdre ton ventre", "Commencer la salle en janvier", "Ton téléphone entre deux séries", "Rattraper ta séance ratée", "Tu restes sur le tapis de course", "Ton stress te fait craquer", "Cinq séances par semaine pour débuter"]) {
    assert.equal(isExerciseTopic(t), false, t);
  }
});

test("YouTube et LinkedIn ne sont pas concernés ; le stock est réordonné sans perte", () => {
  assert.equal(reelTopicRefusal("youtube", "Le leg curl expliqué"), null);
  const rows = [{ title: "Leg curl assis ou allongé" }, { title: "Leg curl", platform: "youtube" }, { title: "Le resto du samedi", platform: "reel" }];
  assert.deepEqual(realProblemsFirst(rows).map((r) => r.title), ["Leg curl", "Le resto du samedi", "Leg curl assis ou allongé"]);
});
