import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_PIPELINE,
  removedStageKeys,
  resolveStage,
  sanitizePipeline,
  stageKeyFromLabel,
  stageKind,
  stageLabel,
  stageSuggestion,
} from "../lead-pipeline";

test("pipeline : vide ou illisible = pipeline par défaut", () => {
  assert.deepEqual(sanitizePipeline(null), DEFAULT_PIPELINE);
  assert.deepEqual(sanitizePipeline([]), DEFAULT_PIPELINE);
  assert.deepEqual(sanitizePipeline("x"), DEFAULT_PIPELINE);
});

test("pipeline : nouveau en premier, converti puis perdu à la fin, quel que soit l'ordre reçu", () => {
  const p = sanitizePipeline([
    { key: "perdu", label: "Pas pour maintenant" },
    { label: "RDV posé", suggestion: "Préparer l'audit" },
    { key: "converti", label: "Cliente" },
    { key: "nouveau", label: "Entrée" },
    { key: "contacte", label: "Premier message envoyé" },
  ]);
  assert.deepEqual(p.map((s) => s.key), ["nouveau", "rdv_pose", "contacte", "converti", "perdu"]);
  assert.equal(stageLabel(p, "converti"), "Cliente");
  assert.equal(stageLabel(p, "perdu"), "Pas pour maintenant");
  assert.equal(stageSuggestion(p, "rdv_pose"), "Préparer l'audit");
});

test("pipeline : étapes fixes remises si absentes, doublons retirés, pas d'action sur converti ni perdu", () => {
  const p = sanitizePipeline([{ label: "Appel" }, { label: "appel" }, { key: "converti", label: "Gagné", suggestion: "x" }]);
  assert.deepEqual(p.map((s) => s.key), ["nouveau", "appel", "converti", "perdu"]);
  assert.equal(p.find((s) => s.key === "converti")?.suggestion, undefined);
  assert.equal(p[0].label, "Nouveau");
});

test("pipeline : 12 étapes au plus", () => {
  const p = sanitizePipeline(Array.from({ length: 20 }, (_, i) => ({ label: `Étape ${i}` })));
  assert.equal(p.length, 12);
  assert.equal(p[p.length - 1].key, "perdu");
});

test("pipeline : clés, sortes d'étapes et leads d'une étape supprimée", () => {
  assert.equal(stageKeyFromLabel("RDV posé !"), "rdv_pose");
  assert.equal(stageKind("nouveau"), "entry");
  assert.equal(stageKind("converti"), "won");
  assert.equal(stageKind("perdu"), "lost");
  assert.equal(stageKind("rdv_pose"), "open");
  const after = sanitizePipeline([{ label: "Appel" }]);
  assert.deepEqual(removedStageKeys(DEFAULT_PIPELINE, after), ["contacte", "interesse"]);
  assert.equal(resolveStage(after, "contacte"), "nouveau");
  assert.equal(resolveStage(after, "appel"), "appel");
  assert.equal(stageLabel(after, "inconnue"), "inconnue");
});
