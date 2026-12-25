import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDiagnostic, isComplete, DIAGNOSTIC_QUESTIONS, BLOCKER_GUIDES } from "@/lib/diagnostic";
import { findAiTics } from "@/lib/ai-tics";

const base = { anciennete: "6_24_mois", programme: "ecrit", logbook: "toujours", alimentation: "repere", seances: "3", relation: "non" };

test("débutante qui n'a pas commencé : blocage démarrage", () => {
  assert.equal(computeDiagnostic({ ...base, anciennete: "pas_commence" }).blocker, "demarrage");
});

test("au feeling : blocage programme", () => {
  assert.equal(computeDiagnostic({ ...base, programme: "feeling" }).blocker, "programme");
  assert.equal(computeDiagnostic({ ...base, programme: "videos" }).blocker, "programme");
});

test("pas de logbook : blocage suivi", () => {
  assert.equal(computeDiagnostic({ ...base, logbook: "parfois" }).blocker, "suivi");
});

test("ce qu'elle mange passe avant le programme, avec un résultat par réponse", () => {
  for (const [alimentation, blocker] of [["abandon", "alimentation"], ["culpabilite", "ecart"], ["rien", "assiette"]] as const) {
    const r = computeDiagnostic({ ...base, programme: "feeling", logbook: "jamais", alimentation });
    assert.equal(r.blocker, blocker);
    assert.equal(r.guideSlug, BLOCKER_GUIDES[blocker]);
    assert.equal(r.showAudit, true);
  }
});

test("tout est en place : on le dit, on n'invente pas un manque", () => {
  const r = computeDiagnostic(base);
  assert.equal(r.blocker, "tient");
  assert.doesNotMatch(r.explanation, /tu notes rien/);
});

test("cette semaine : 3 choses tirées de ses réponses, la première répond au blocage", () => {
  const r = computeDiagnostic({ ...base, programme: "videos", logbook: "parfois", alimentation: "rien", seances: "2" });
  assert.equal(r.week.length, 3);
  assert.match(r.week[0], /protéine/);
  assert.ok(r.week.some((l) => l.includes("2 jours")));
  assert.match(computeDiagnostic({ ...base, anciennete: "pas_commence", seances: "4plus" }).week[0], /3 jours fixes/);
  assert.match(computeDiagnostic({ ...base, logbook: "jamais" }).week[0], /téléphone/);
});

test("relation à la nourriture signalée : aucune consigne sur les repas", () => {
  for (const relation of ["actuel", "incertain"]) assert.deepEqual(computeDiagnostic({ ...base, alimentation: "abandon", relation }).week, []);
  const passe = computeDiagnostic({ ...base, alimentation: "rien", relation: "passe" }).week;
  assert.equal(passe.length, 2);
  for (const l of passe) assert.doesNotMatch(l, /protéine|repas|plat/);
});

test("relation difficile à la nourriture : jamais l'alimentation, pas d'audit perte de gras", () => {
  for (const relation of ["actuel", "incertain"]) {
    const r = computeDiagnostic({ ...base, alimentation: "abandon", relation });
    assert.equal(r.safety, "stop");
    assert.ok(!["alimentation", "ecart", "assiette"].includes(r.blocker));
    assert.equal(r.showAudit, false);
  }
  const passe = computeDiagnostic({ ...base, alimentation: "abandon", relation: "passe" });
  assert.equal(passe.safety, "watch");
  assert.ok(!["alimentation", "ecart", "assiette"].includes(passe.blocker));
  assert.equal(passe.showAudit, true);
});

test("réponse absente : relation inconnue traitée sans chiffre (stop) seulement si incertain", () => {
  assert.equal(computeDiagnostic({ ...base, relation: undefined }).safety, "clear");
});

test("isComplete exige une réponse valide à chaque question", () => {
  assert.equal(isComplete(base), true);
  assert.equal(isComplete({ ...base, seances: "7" }), false);
  assert.equal(isComplete({ ...base, relation: undefined }), false);
});

test("textes sans tics IA ni mots interdits", () => {
  const texts = DIAGNOSTIC_QUESTIONS.flatMap((q) => [q.question, ...q.options.map((o) => o.label)]);
  const values = Object.fromEntries(DIAGNOSTIC_QUESTIONS.map((q) => [q.id, q.options.map((o) => o.value)]));
  for (const anciennete of values.anciennete) for (const programme of values.programme) for (const logbook of values.logbook) for (const alimentation of values.alimentation) for (const seances of values.seances) {
    const r = computeDiagnostic({ anciennete, programme, logbook, alimentation, seances, relation: "non" });
    texts.push(r.title, r.explanation, ...r.week);
  }
  for (const t of new Set(texts)) assert.deepEqual(findAiTics(t).map((x) => JSON.stringify(x)), [], t);
});
