import { test } from "node:test";
import assert from "node:assert/strict";
import { looksUnilateral } from "../set-scheme";

test("looksUnilateral : tous les exercices un côté puis l'autre de la base", () => {
  for (const n of [
    "Bayesian curl uni", "Bayesian curl unilatéral", "Curl barre EZ pupitre unilatéral", "Curl concentré", "Concentration curl poulie basse",
    "Curl haltères alterné", "Curl marteau croisé (cross-body)", "Kick-back haltère", "Kickback poulie", "Kickback machine",
    "Fentes bulgares", "Fentes marchées", "Fente latérale (side lunge)", "Fente courtisane (curtsy lunge)", "Fente à la Smith machine",
    "Cossack squat", "Pistol squat", "Step-up", "Copenhagen plank", "Planche latérale", "Pallof press",
    "Hip thrust unilatéral", "Leg press unilatéral", "Soulevé de terre roumain unilatéral", "Mollets debout haltère unilatéral",
    "Tirage horizontal assis uni", "Tirage vertical unilatéral", "Extension nuque unilatérale", "Élévations latérales poulie basse uni",
    "Traction à un bras assistée", "Pompes à un bras (progression)", "Rowing haltère", "Écarté poulie debout unilatéral",
  ]) {
    assert.equal(looksUnilateral(n), true, n);
  }
});

test("looksUnilateral : les exercices à deux côtés en même temps restent simples", () => {
  for (const n of [
    "Curl haltères simultané", "Rowing haltères", "Développé couché haltères", "Élévations latérales haltères", "Squat barre",
    "Saut en hauteur sur box (step-up jump)", "Hip flexor stretch (lunge stretch)", "Leg curl assis", "Crossover poulie haute",
    "Marche latérale élastique (band walk)", "Tirage vertical poulie haute (lat pulldown)", "Curl pupitre",
  ]) {
    assert.equal(looksUnilateral(n), false, n);
  }
});
