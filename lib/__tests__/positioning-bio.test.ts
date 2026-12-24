import test from "node:test";
import assert from "node:assert/strict";
import { BIO_MAX_CHARS, EMPTY_POSITIONING, NICHE_PRESETS, bioLines, oneLiner } from "../positioning";

// Positionnement réel d'EP Coaching (extrait, 17/12) : champs longs, et une
// « preuve » qui est en fait une note interne.
const ep = {
  ...EMPTY_POSITIONING,
  niche: "Coaching en ligne en 1-to-1 pour les débutants et intermédiaires de 18 à 25 ans qui veulent perdre du gras et arrêter de culpabiliser. Par un coach en bodybuilding natural.",
  result: "Perdre du gras sans culpabiliser : un écart, un resto ou une séance ratée ne remettent plus tout en cause. Comprendre ce qu'on fait et pourquoi.",
  timeframe: "1 an",
  pains: "Culpabiliser après un écart, un resto, une soirée ou une séance ratée, puis se punir (sauter des repas, cardio en plus) ou tout lâcher.",
  offerName: "Coaching individuel EP Coaching (1-to-1, en ligne). L'appli EP Coaching est l'outil du suivi.",
  proof: "Pas encore de résultat client à montrer : la preuve passe par l'exécution de Santamaria lui-même.",
};

test("bio : le problème d'abord, puis le résultat, puis le premier pas, en 150 caractères au plus", () => {
  const lines = bioLines(ep);
  assert.deepEqual(lines, [
    "Culpabiliser après un écart ?",
    "Perdre du gras sans culpabiliser",
    "Coaching individuel EP Coaching : lien ci-dessous",
  ]);
  assert.ok(lines.join("\n").length <= BIO_MAX_CHARS);
});

test("bio : une note interne n'est jamais affichée comme preuve, une vraie preuve l'est", () => {
  assert.ok(!bioLines(ep).some((l) => /pas encore/i.test(l)));
  const avec = bioLines({ ...ep, proof: "Classic Physique WNBF France" });
  assert.equal(avec[3], "Classic Physique WNBF France");
});

test("bio : chaque exemple de niche tient dans la limite et commence par une question", () => {
  for (const n of NICHE_PRESETS) {
    const lines = bioLines({ ...EMPTY_POSITIONING, ...n.example });
    assert.ok(lines.join("\n").length <= BIO_MAX_CHARS, n.key);
    assert.match(lines[0], / \?$/, n.key);
  }
  assert.deepEqual(bioLines(EMPTY_POSITIONING), []);
});

test("phrase : une seule phrase courte, jamais « les les », même quand les réponses sont des paragraphes", () => {
  const p = { ...EMPTY_POSITIONING, niche: "Coaching en ligne pour les femmes de 18 ans et plus qui débutent la musculation, veulent perdre du gras. Par un coach.", result: "Perdre du gras sans culpabiliser : un écart ne remet plus tout en cause. Et tenir dans la durée.", timeframe: "6 mois", mechanism: "La Road map : un chemin par phases (prise de masse, déficit), avec des objectifs." };
  assert.equal(oneLiner(p), "J'aide les femmes de 18 ans et plus qui débutent la musculation à perdre du gras sans culpabiliser en 6 mois. Ma méthode : la Road map.");
  assert.equal(oneLiner({ ...p, niche: "sportives pressées", mechanism: "" }), "J'aide les sportives pressées à perdre du gras sans culpabiliser en 6 mois.");
  for (const n of NICHE_PRESETS) assert.match(oneLiner({ ...EMPTY_POSITIONING, ...n.example }), /^J'aide (les|ceux) (?!les|des|[A-ZÉ])/, n.key);
});
