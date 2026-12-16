import { test } from "node:test";
import assert from "node:assert/strict";
import { CORRECTION_FEEDBACK_CLOSING, CORRECTION_FEEDBACK_PARTS, correctionFeedbackTemplate, hasEmptyTemplatePart } from "../correction-feedback";
import { findAiTics } from "../ai-tics";

test("trame : trois parties dans l'ordre puis la demande de nouvelle vidéo", () => {
  const t = correctionFeedbackTemplate();
  const idx = CORRECTION_FEEDBACK_PARTS.map((p) => t.indexOf(p));
  assert.ok(idx.every((i) => i >= 0));
  assert.deepEqual([...idx].sort((a, b) => a - b), idx);
  assert.ok(t.trimEnd().endsWith(CORRECTION_FEEDBACK_CLOSING));
  assert.deepEqual(findAiTics(t), []);
});

test("trame non remplie : signalée ; remplie sur la ligne ou la suivante : non", () => {
  assert.equal(hasEmptyTemplatePart(correctionFeedbackTemplate()), true);
  const filled = [
    "Ce qui est bien : tu restes ancrée dans le siège, descente contrôlée.",
    "Le point à travailler (un seul) :",
    "Va chercher une rep de plus quand tu crois avoir fini.",
    "Le réglage pour la prochaine séance : une marche sous le pied avant.",
    CORRECTION_FEEDBACK_CLOSING,
  ].join("\n");
  assert.equal(hasEmptyTemplatePart(filled), false);
  assert.equal(hasEmptyTemplatePart("Bonne exécution, rien à changer."), false);
  assert.equal(hasEmptyTemplatePart(filled.replace("une marche sous le pied avant.", "")), true);
});
