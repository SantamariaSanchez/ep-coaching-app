import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GUIDE_ANSWERED, GUIDE_ANSWERS, GUIDE_QUESTION, GUIDE_QUESTION_WHY, answerFromNote, canWriteAnswer, guideAnswer } from "../guide-answer";
import { firstMessage } from "../lead-followup";
import { checkVocabulary } from "../content-vocabulary";
import { EN } from "../i18n-en";

test("la question et les réponses : traduites, sans tiret long, vocabulaire de marque", () => {
  const texts = [GUIDE_QUESTION, GUIDE_QUESTION_WHY, GUIDE_ANSWERED, ...GUIDE_ANSWERS.flatMap((a) => [a.label, a.note, a.title, a.text])];
  for (const s of texts) {
    assert.ok(EN[s], `traduction manquante : ${s}`);
    assert.ok(!/[—–]/.test(s), s);
    assert.deepEqual(checkVocabulary(s).map((i) => i.why), [], s);
  }
});

test("seule celle qui y va depuis des mois est envoyée vers l'audit", () => {
  assert.deepEqual(GUIDE_ANSWERS.filter((a) => a.cta === "audit").map((a) => a.key), ["bloquee"]);
  assert.equal(guideAnswer("inconnue"), null);
  assert.equal(guideAnswer(null), null);
});

test("une note du coach n'est jamais écrasée", () => {
  assert.ok(canWriteAnswer(null));
  assert.ok(canWriteAnswer("  "));
  assert.ok(canWriteAnswer("Commence de zéro"));
  assert.ok(!canWriteAnswer("Commence de zéro\nA peur du squat"));
  assert.ok(!canWriteAnswer("Appelée lundi"));
});

test("le premier message part de ce qu'elle a répondu, même si le coach a complété la note", () => {
  const opts = { coachName: "Emmanuel", guideTitle: "La salle" };
  assert.match(firstMessage({ ...opts, note: "Commence de zéro" }).body, /tu commences de zéro/);
  assert.match(firstMessage({ ...opts, note: "Y va depuis des mois, rien change\nPrend 2 cafés" }).body, /Tu fais quoi comme séances/);
  assert.match(firstMessage({ ...opts, note: "Appelée lundi" }).body, /Qu'est-ce qui te bloque le plus/);
  assert.equal(answerFromNote("Appelée lundi"), null);
});

test("la question vient après l'email : le formulaire ne la contient pas", () => {
  const src = readFileSync("components/ressources/LeadMagnetLanding.tsx", "utf8");
  const form = src.slice(src.indexOf("function CaptureForm"), src.indexOf("// ── Le haut ──"));
  assert.ok(!/GUIDE_QUESTION|answerGuide/.test(form));
  assert.match(src, /leadId && !isLoggedIn && <WhereAreYou/);
});
