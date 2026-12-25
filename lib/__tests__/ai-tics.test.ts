import { test } from "node:test";
import assert from "node:assert/strict";
import { findAiTics, aiTicsRefusal } from "../ai-tics";

test("tics d'IA : les tournures signalées par Emmanuel sont trouvées", () => {
  const cas = [
    "Le problème, ce n'est pas ta motivation, c'est ton plan.",
    "Le vrai problème c'est pas ta volonté.",
    "Ce n'est pas un échec, c'est un repas.",
    "L'écart n'est pas un échec. C'est un repas.",
    "Tu ne manques pas de volonté. Tu manques d'un plan.",
    "Le souci c'est pas ta diète mais ta régularité.",
    "Note tout dans ton carnet.",
    "Tu ne manques pas de volonté.",
    "Ton corps a pas tant changé. Ton regard sur lui, si.",
    "Réserve ton audit gratuit, le lien est dans ma bio.",
    "Audit gratuit de trente minutes, le lien est sur mon profil.",
    "Audit gratuit, lien sur mon profil.",
    "Note-le dans un carnet.",
    "Voici ta feuille de route.",
    "Monte sur la balance.",
    "Sors ta balance de cuisine.",
    "Tu es sur un plateau.",
    "Je reprends lundi.",
    "Autrement dit, tu t'arrêtes trop tôt.",
    "Mais le plus fou, c'est que ça marche.",
    "Commente 762, reste sous cette vidéo et je t'envoie le guide.",
    "Tes abdos pour perdre ton ventre, je garde ou je vire ?",
    "Cent crunchs tous les soirs. Non, je vire. Je vire direct.",
    "Ta charge qui monte. Je garde totalement.",
    "La vérité, c'est que personne ne tient ça.",
    "Et là, ça devient intéressant.",
    "Ça devient intéressant quand tu montes.",
  ];
  for (const c of cas) assert.ok(findAiTics(c).length > 0, c);
});

test("tics d'IA : une phrase normale passe", () => {
  const ok = [
    "Ouvre ton logbook et regarde ta dernière séance.",
    "Si tu te balances pour monter la charge, enlève du poids.",
    "Ce n'est pas grave.",
    "Tu le gardes, et tu enlèves le reste.",
    "Je garde mes notes dans mon logbook.",
    "Tu manges à ta faim, avec des protéines à chaque repas.",
    "C'est pas magique. Il faut du temps.",
    "Le legging que t'osais pas mettre au début, si aujourd'hui tu le mets, c'est que t'as pris confiance.",
    "Commente COACHING et je t'envoie de quoi réserver ton audit gratuit.",
    "Va sur ton profil dans l'appli et regarde ta dernière séance.",
    "Maintenant ta copine, elle fait six mille pas.",
    "Le résultat, tu le vois au bout d'un mois.",
    "Au final, la deuxième a changé.",
  ];
  for (const c of ok) assert.deepEqual(findAiTics(c), [], c);
});

test("tics d'IA : le refus dit quoi réécrire et que rien n'est enregistré", () => {
  const msg = aiTicsRefusal(findAiTics("Le problème, ce n'est pas ta motivation, c'est ton plan."));
  assert.match(msg, /refusé/);
  assert.match(msg, /transcripts/);
  assert.match(msg, /Rien n'a été enregistré/);
});

test("tics d'IA : « c'est pas X. C'est Y. » à l'oral, sur deux phrases", () => {
  for (const t of [
    "Ce qui compte, c'est pas une soirée. C'est les dix jours de picorage autour.",
    "C'est pas la machine. C'est ton réglage.",
    "Ce que je te demande, c'est pas de te lever à huit heures. C'est deux trucs tout bêtes.",
  ]) assert.ok(findAiTics(t).length > 0, t);
  for (const t of [
    "C'est pas grave. Tu reprends demain.",
    "C'est pas facile au début. Tu notes tout dans ton logbook.",
  ]) assert.equal(findAiTics(t).length, 0, t);
});

// 23/12/2026 : ces mots sont dans de vraies vidéos. Une fois, ça passe ; répétés, non.
test("tics d'IA : les mots des vrais créateurs passent une fois, pas deux", () => {
  const once = ["Tu manges propre, sauf que tu grignotes le soir.", "Elle mange pareil. Résultat, la première lâche.", "Concrètement, tu fais trois séances."];
  for (const c of once) {
    assert.equal(findAiTics(c).length, 0, c);
    assert.ok(findAiTics(`${c} Voilà. ${c}`).length > 0, `deux fois : ${c}`);
  }
});

// 24/12/2026 : 30 posts LinkedIn sur 40 avaient la même étiquette.
test("tics d'IA : « Le vrai problème : » et « Fais ça dans les 10 minutes » refusés", () => {
  assert.ok(findAiTics("Tu arrives à la salle.\n\nLe vrai problème : tu arrives sans plan.").length > 0);
  assert.ok(findAiTics("Fais ça dans les 10 minutes.\nOuvre ton logbook.").length > 0);
  assert.equal(findAiTics("Le problème de ton programme, il est ailleurs.").length, 0);
});

// 24/12/2026 : une réplique seule sur sa ligne, le même plan dans 14 reels sur 72.
test("tics d'IA : « Oui mais… » seul sur sa ligne est refusé, dans une phrase il passe", () => {
  assert.ok(findAiTics("Garde tes séances.\n\n« Oui mais moi j'aime pas trop y aller. »\n\nAlors change un truc.").length > 0);
  assert.ok(findAiTics("Tu remontes.\n\n« Moi ça se calme jamais. »\n\nGarde tes 2 séances.").length > 0);
  assert.equal(findAiTics("Là tu vas me dire oui mais j'aime pas trop y aller, et je comprends.").length, 0);
  assert.equal(findAiTics("« T'as changé depuis que tu vas à la salle », on te l'a déjà dit.").length, 0);
});

// 25/12/2026 : des passages de créatrices repris tels quels le faisaient parler au féminin.
test("tics d'IA : Emmanuel parle au masculin", () => {
  assert.ok(findAiTics("Tu vas te tromper, au début on se trompe toutes.").length > 0);
  assert.ok(findAiTics("C'est difficile, parce que moi la première j'y vais pour mon physique.").length > 0);
  assert.equal(findAiTics("Avec une cliente, on fait le point toutes les semaines.").length, 0);
  assert.equal(findAiTics("Moi le premier, j'aime manger.").length, 0);
});

// 25/12/2026 : c'est un homme qui parle à une femme qui a peur d'être jugée.
test("tics d'IA : une taille en chiffres et « écris-moi ce que tu fais » sont refusés", () => {
  assert.ok(findAiTics("C'est plus cool de rentrer dans un 38, mais bon.").length > 0);
  assert.ok(findAiTics("Tu vas être triste plein de fois en 38.").length > 0);
  assert.ok(findAiTics("Écris-moi ce que tu fais cette semaine.").length > 0);
  assert.equal(findAiTics("Ta séance tient en 45 minutes, avec un 40 kilos à la presse.").length, 0);
  assert.ok(findAiTics("Tu rentres dans un 36 et tu regardes déjà la suite.").length > 0);
  assert.equal(findAiTics("Ta séance passe en 45 à 60 minutes.").length, 0);
  assert.equal(findAiTics("Sur le banc à 45 degrés, tu fais 3 séries.").length, 0);
  assert.equal(findAiTics("Écris-le en commentaire, je te réponds.").length, 0);
});
