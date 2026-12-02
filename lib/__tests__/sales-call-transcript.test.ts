import { test } from "node:test";
import assert from "node:assert/strict";
import { questionsFromTranscript, transcriptSideEffects } from "../sales-call-transcript";

test("les questions d'un transcript sont extraites sans étiquettes ni doublons", () => {
  const t = "[00:12] Sarah : Bonjour. Est-ce que je dois arrêter le pain le soir ?\nCoach : Non.\nSarah : Est-ce que je dois arrêter le pain le soir ? Et combien de séances par semaine ?";
  assert.deepEqual(questionsFromTranscript(t), [
    "Est-ce que je dois arrêter le pain le soir ?",
    "Et combien de séances par semaine ?",
  ]);
});

test("un transcript collé marque l'appel comme fait et remplit les questions vides", () => {
  const fx = transcriptSideEffects("Sarah : Je peux manger au resto le samedi ?", { show_up: null, prospect_questions: null });
  assert.equal(fx.show_up, true);
  assert.equal(fx.prospect_questions, "Je peux manger au resto le samedi ?");
  assert.deepEqual(transcriptSideEffects("Ok ?", { show_up: false, prospect_questions: "déjà là" }), {});
  assert.deepEqual(transcriptSideEffects("   ", { show_up: null, prospect_questions: null }), {});
});
