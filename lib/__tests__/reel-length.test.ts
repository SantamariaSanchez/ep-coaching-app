import { test } from "node:test";
import assert from "node:assert/strict";
import { reelLengthRefusal, wordCount, spokenWordCount, REEL_MAX_WORDS, STORY_MAX_WORDS, readyStockRefusal, READY_SCRIPTS_CAP, hookFromContent } from "../claude-writing-policy";

test("un reel de plus de 180 mots est refusé, YouTube et LinkedIn ne sont pas concernés", () => {
  const long = Array.from({ length: REEL_MAX_WORDS + 1 }, () => "mot").join(" ");
  const ok = Array.from({ length: 140 }, () => "mot").join(" ");
  assert.match(reelLengthRefusal("reel", long) ?? "", /trop long pour un reel/);
  assert.equal(reelLengthRefusal("reel", ok), null);
  assert.equal(reelLengthRefusal("youtube", long), null);
  assert.equal(reelLengthRefusal("linkedin", long), null);
  assert.equal(wordCount("  un  deux\ntrois "), 3);
});

test("en B-roll, seules les lignes Voix off comptent", () => {
  const plan = Array.from({ length: 30 }, () => "Plan : un long plan descriptif de la scène\nÉcran : texte\nVoix off : quatre mots prononcés ici").join("\n\n");
  assert.equal(spokenWordCount(plan), 30 * 4);
  assert.equal(reelLengthRefusal("reel", plan), null);
  assert.equal(spokenWordCount("Voix off : un deux"), 2);
});

test("en clone, la distribution et les étiquettes A : / B : ne comptent pas", () => {
  assert.equal(spokenWordCount("A = moi, le coach\nB = une débutante\nB : un deux trois\nA : quatre cinq"), 5);
  assert.equal(spokenWordCount("Une phrase normale : avec deux-points."), 6);
});

test("à 200 scripts prêts, plus de création", () => {
  assert.equal(readyStockRefusal(READY_SCRIPTS_CAP - 1), null);
  assert.match(readyStockRefusal(READY_SCRIPTS_CAP) ?? "", /plafond 200/);
  assert.match(readyStockRefusal(261) ?? "", /modifier_script/);
});

test("hookFromContent : première ligne dite, jamais une étiquette de format", () => {
  assert.equal(hookFromContent("T'as raté ta séance hier ? Personne te punit.\n\nLa suite."), "T'as raté ta séance hier ? Personne te punit.");
  assert.equal(hookFromContent("\n\n  Tu crois qu'il faut cinquante exercices pour commencer ?\nSuite"), "Tu crois qu'il faut cinquante exercices pour commencer ?");
  assert.equal(hookFromContent("Plan : la salle\nVoix off : bonjour"), null);
  assert.equal(hookFromContent("Exercice : la presse à cuisses pour tes fessiers"), null);
  assert.equal(hookFromContent("A = moi, le coach\nB : la cliente"), null);
  assert.equal(hookFromContent("S : chaussures plates | stables"), null);
  assert.equal(hookFromContent("Trop court."), null);
  assert.equal(hookFromContent("mot ".repeat(30)), null);
  assert.equal(hookFromContent(null), null);
});

test("un reel coupé au milieu est refusé", () => {
  assert.match(reelLengthRefusal("reel", "Ton iPhone a deux écrans d'appel différents, et c'est fait exprès. J'étais persuadé que")!, /l'air coupé/);
  assert.equal(reelLengthRefusal("youtube", "Trop court"), null);
});

test("une Histoire vraie a droit à 240 mots, les autres formats restent à 180", () => {
  const words = (n: number) => Array.from({ length: n }, () => "mot").join(" ");
  assert.equal(reelLengthRefusal("reel", words(STORY_MAX_WORDS), "Histoire vraie"), null);
  assert.match(reelLengthRefusal("reel", words(STORY_MAX_WORDS + 1), "Histoire vraie") ?? "", /trop long/);
  assert.match(reelLengthRefusal("reel", words(STORY_MAX_WORDS), "On fait le point") ?? "", /maximum 180/);
  assert.match(reelLengthRefusal("reel", words(STORY_MAX_WORDS)) ?? "", /trop long/);
});
