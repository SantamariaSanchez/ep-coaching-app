import { test } from "node:test";
import assert from "node:assert/strict";
import { humanizeGenerated, HUMAN_VOICE_RULES, stripEmoji } from "../human-voice";

test("voix humaine : emojis, tirets cadratins et markdown retirés", () => {
  assert.equal(humanizeGenerated("Salut Léa 👋 Ta semaine — elle est **bonne** 💪"), "Salut Léa Ta semaine, elle est bonne");
  assert.equal(humanizeGenerated("- fais ton bilan\n- envoie ta photo"), "fais ton bilan\nenvoie ta photo".replace(/^./, "F"));
});

test("voix humaine : formules d'assistant retirées au début et à la fin", () => {
  assert.equal(humanizeGenerated("Super question ! Vise 3 séances cette semaine. N'hésite pas si tu as des questions !"), "Vise 3 séances cette semaine.");
  assert.equal(humanizeGenerated("Fais ton bilan ce soir. Je suis là pour toi 💪"), "Fais ton bilan ce soir.");
  assert.equal(humanizeGenerated("Ta séance de demain, c'est jambes."), "Ta séance de demain, c'est jambes.");
});

test("voix humaine : les consignes interdisent emojis et contrastes", () => {
  assert.match(HUMAN_VOICE_RULES, /Aucun emoji/);
  assert.match(HUMAN_VOICE_RULES, /ce n'est pas X, c'est Y/);
});

test("stripEmoji retire les emojis d'un titre de notification", () => {
  assert.equal(stripEmoji("🎉 Ton coaching est activé !"), "Ton coaching est activé !");
  assert.equal(stripEmoji("Ton programme est prêt 💪"), "Ton programme est prêt");
  assert.equal(stripEmoji("⚠️ Abonnement résilié"), "Abonnement résilié");
  assert.equal(stripEmoji("Rien à changer"), "Rien à changer");
});
