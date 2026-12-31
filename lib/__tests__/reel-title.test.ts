import { test } from "node:test";
import assert from "node:assert/strict";
import { duplicateTitleRefusal, reelTitleIssues, reelTitleNamesHer, reelTitleRefusal, reelTitleSubjectRefusal } from "../reel-title";

test("titre reel : une ligne, 3 à 7 mots, sans ponctuation", () => {
  assert.deepEqual(reelTitleIssues("Ta routine fessiers TikTok"), []);
  assert.deepEqual(reelTitleIssues("T'as pris des cuisses toi non"), []);
  assert.deepEqual(reelTitleIssues("Sauter ton petit-déj le matin"), []);
  assert.ok(reelTitleIssues("Ton petit-déj, je garde ou je vire ?").length > 0);
  assert.ok(reelTitleIssues("Tu connais l'histoire des deux copines qui commencent la salle le même mois").length > 0);
  assert.ok(reelTitleIssues("Gras").length > 0);
  assert.ok(reelTitleIssues("Six heures à ton avis").some((i) => i.includes("ton avis")));
  assert.ok(reelTitleIssues("Tu manges propre mais rien bouge").some((i) => i.includes("connecteur")));
  assert.ok(reelTitleIssues("Donc tes fessiers bougent pas").some((i) => i.includes("connecteur")));
  assert.deepEqual(reelTitleIssues("Leg curl assis ou allongé"), []);
  assert.deepEqual(reelTitleIssues("Ce que tu bois pendant ta sèche"), []);
  assert.equal(reelTitleRefusal("Ta première traction"), null);
  assert.match(reelTitleRefusal("Vrai ou faux version sueur ?")!, /refusé/);
});

test("titre reel : il nomme ce qu'elle veut ou ce qu'elle vit", () => {
  for (const t of ["Taille fine et fessiers bombés", "Le meilleur cardio pour perdre du gras", "Perdre du gras sans devenir asociale", "Marche ou course", "Je mange bien et je maigris plus", "10 000 pas par jour ou pas", "Ce qui bloque tes fessiers", "2 kilos en 3 jours"]) {
    assert.ok(reelTitleNamesHer(t), t);
    assert.equal(reelTitleSubjectRefusal(t), null);
  }
  for (const t of ["Il a mis un poulet au four", "Un coach de bowling dit génial".replace("coach", "prof"), "Tu triches au Monopoly", "Les espions ont interdit une peluche", "Il a pas osé lui dire non", "On va avoir une tempête Kévin", "Elle va arrêter dans 3 mois"]) {
    assert.ok(!reelTitleNamesHer(t), t);
    assert.match(reelTitleSubjectRefusal(t)!, /refusé/);
  }
});

test("titre reel : jamais le même que celui d'un autre reel", () => {
  assert.match(duplicateTitleRefusal("T'oses pas aller à la salle", ["Tes abdos sont déjà là", "T’oses pas aller a la Salle"])!, /déjà le titre/);
  assert.equal(duplicateTitleRefusal("Tu passes devant la salle sans entrer", ["T'oses pas aller à la salle", null]), null);
  assert.equal(duplicateTitleRefusal("", [""]), null);
});
