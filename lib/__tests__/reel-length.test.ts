import { test } from "node:test";
import assert from "node:assert/strict";
import { reelLengthRefusal, wordCount, spokenWordCount, REEL_MAX_WORDS, REEL_MIN_WORDS, spokenSeconds, studioFullRefusal, hookFromContent, currentHook } from "../claude-writing-policy";

test("un reel de plus de 2 minutes est refusé, YouTube et LinkedIn ne sont pas concernés", () => {
  const long = Array.from({ length: REEL_MAX_WORDS + 1 }, () => "mot").join(" ");
  const ok = Array.from({ length: REEL_MIN_WORDS }, () => "mot").join(" ");
  assert.match(reelLengthRefusal("reel", long) ?? "", /trop long pour un reel/);
  assert.equal(reelLengthRefusal("reel", ok), null);
  assert.equal(reelLengthRefusal("youtube", long), null);
  assert.equal(reelLengthRefusal("linkedin", long), null);
  assert.equal(wordCount("  un  deux\ntrois "), 3);
});

test("en B-roll, seules les lignes Voix off comptent", () => {
  const plan = Array.from({ length: 60 }, () => "Plan : un long plan descriptif de la scène\nÉcran : texte\nVoix off : quatre mots prononcés ici").join("\n\n");
  assert.equal(spokenWordCount(plan), 60 * 4);
  assert.equal(reelLengthRefusal("reel", plan), null);
  assert.equal(spokenWordCount("Voix off : un deux"), 2);
});

test("en clone, la distribution et les étiquettes A : / B : ne comptent pas", () => {
  assert.equal(spokenWordCount("A = moi, le coach\nB = une débutante\nB : un deux trois\nA : quatre cinq"), 5);
  assert.equal(spokenWordCount("Une phrase normale : avec deux-points."), 6);
});

test("Studio plein : le maximum est celui du coach, plus de création au-delà", () => {
  assert.equal(studioFullRefusal(199, 200), null);
  assert.match(studioFullRefusal(200, 200) ?? "", /maximum 200/);
  assert.equal(studioFullRefusal(200, 300), null);
  assert.match(studioFullRefusal(261, 200) ?? "", /modifier_script/);
});

test("hookFromContent : première ligne dite, jamais une étiquette de format", () => {
  assert.equal(hookFromContent("T'as raté ta séance hier ? Personne te punit.\n\nLa suite."), "T'as raté ta séance hier ? Personne te punit.");
  assert.equal(hookFromContent("\n\n  Tu crois qu'il faut cinquante exercices pour commencer ?\nSuite"), "Tu crois qu'il faut cinquante exercices pour commencer ?");
  assert.equal(hookFromContent("Plan : la salle\nVoix off : bonjour"), null);
  assert.equal(hookFromContent("Exercice : la presse à cuisses pour tes fessiers"), null);
  assert.equal(hookFromContent("A = moi, le coach\nB : la cliente"), null);
  assert.equal(hookFromContent("S : chaussures plates | stables"), null);
  assert.equal(hookFromContent("Trop court."), null);
  // Premier paragraphe long : la première phrase, jamais l'accroche de l'ancien sujet (24/12).
  assert.equal(hookFromContent(`Les repas triche existent pour les gens malheureux. ${"Je vais me faire bannir encore. ".repeat(6)}`), "Les repas triche existent pour les gens malheureux.");
  assert.equal(hookFromContent(`Les filles, ça c'est du poulet blanc. ${"mot ".repeat(30)}`.trim())?.startsWith("Les filles, ça c'est du poulet blanc."), true);
  assert.equal(hookFromContent("mot ".repeat(30)), `${"mot ".repeat(25).trim()}…`);
  assert.equal(hookFromContent(null), null);
  assert.equal(currentHook("Tu manges autant que ton mec, et c'est normal.", "À 18 heures, ta machine est prise."), "Tu manges autant que ton mec, et c'est normal.");
  assert.equal(currentHook("Plan : la salle", "Ancienne accroche"), "Ancienne accroche");
  // Un mot corrigé plus loin dans le texte ne coupe plus une accroche de 2 phrases ou de plus de 25 mots.
  const long = `« Je fais pas vraiment de sport. » Tu vas à la salle 2 fois par semaine, ${"et encore ".repeat(12)}tu dis ça.`;
  assert.equal(currentHook(`${long} La suite.`, long), long);
});

test("un reel coupé au milieu est refusé", () => {
  assert.match(reelLengthRefusal("reel", "Ton iPhone a deux écrans d'appel différents, et c'est fait exprès. J'étais persuadé que")!, /entre 1 et 2 minutes/);
  assert.equal(reelLengthRefusal("youtube", "Trop court"), null);
});

test("un reel dure entre 1 et 2 minutes, quel que soit son format", () => {
  const words = (n: number) => Array.from({ length: n }, () => "mot").join(" ");
  assert.equal(spokenSeconds(REEL_MIN_WORDS), 60);
  assert.equal(spokenSeconds(REEL_MAX_WORDS), 120);
  assert.match(reelLengthRefusal("reel", words(166)) ?? "", /environ 45 s/);
  assert.equal(reelLengthRefusal("reel", words(300)), null);
});
