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

test("tout va bien sauf la bouffe : blocage alimentation", () => {
  const r = computeDiagnostic({ ...base, alimentation: "culpabilite" });
  assert.equal(r.blocker, "alimentation");
  assert.equal(r.guideSlug, BLOCKER_GUIDES.alimentation);
  assert.equal(r.showAudit, true);
});

test("relation difficile à la nourriture : jamais l'alimentation, pas d'audit perte de gras", () => {
  for (const relation of ["actuel", "incertain"]) {
    const r = computeDiagnostic({ ...base, alimentation: "abandon", relation });
    assert.equal(r.safety, "stop");
    assert.notEqual(r.blocker, "alimentation");
    assert.equal(r.showAudit, false);
  }
  const passe = computeDiagnostic({ ...base, alimentation: "abandon", relation: "passe" });
  assert.equal(passe.safety, "watch");
  assert.notEqual(passe.blocker, "alimentation");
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
  for (const b of ["demarrage", "programme", "suivi", "alimentation"] as const) {
    const r = computeDiagnostic({ ...base, anciennete: b === "demarrage" ? "pas_commence" : base.anciennete, programme: b === "programme" ? "feeling" : base.programme, logbook: b === "suivi" ? "jamais" : base.logbook, alimentation: b === "alimentation" ? "rien" : base.alimentation });
    texts.push(r.title, r.explanation);
  }
  for (const t of texts) assert.deepEqual(findAiTics(t).map((x) => JSON.stringify(x)), [], t);
});
