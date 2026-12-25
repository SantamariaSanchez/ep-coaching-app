import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { morningReminderText, welcomeSteps, type WelcomeFacts } from "../welcome-mail";
import { toDigits } from "../digits";

const base: WelcomeFacts = { weighs: true, quiet: false, maternity: false, hasProgram: true, hasDiet: false, coached: false };
const said = (f: Partial<WelcomeFacts>) => welcomeSteps({ ...base, ...f }).map((s) => `${s.title} ${s.text}`).join(" ");

test("trouble alimentaire signalé : le mail ne parle ni de poids ni de repas", () => {
  for (const coached of [true, false]) for (const hasDiet of [true, false])
    assert.doesNotMatch(said({ quiet: true, coached, hasDiet }), /poids|pes[ée]|repas|diète|calories/i);
});

test("une séance n'est annoncée que si elle existe", () => {
  assert.match(said({}), /séance du jour/);
  assert.doesNotMatch(said({ hasProgram: false }), /déjà/);
  assert.match(said({ hasProgram: false, coached: true }), /Ton coach le prépare/);
  assert.match(said({ hasProgram: false, maternity: true }), /sage-femme/);
});

test("un tap pour valider seulement avec une diète posée", () => {
  assert.match(said({ hasDiet: true }), /en un tap/);
  assert.doesNotMatch(said({ hasDiet: false }), /en un tap/);
});

test("toujours 3 étapes, les nombres en chiffres", () => {
  for (const f of [{}, { quiet: true }, { maternity: true }, { weighs: false }]) {
    assert.equal(welcomeSteps({ ...base, ...f }).length, 3);
    assert.equal(toDigits(said(f)), said(f));
  }
});

test("le rappel du matin ne demande que ce qui est suivi", () => {
  assert.equal(morningReminderText({ weighs: false, sleep: false }), null);
  assert.doesNotMatch(morningReminderText({ weighs: false, sleep: true })!, /poids|pesée/);
  assert.match(morningReminderText({ weighs: true, sleep: true })!, /poids et ton sommeil/);
});

test("« Qu'est-ce que t'as mangé ? » n'est jamais envoyé à une personne qui a signalé un trouble alimentaire", () => {
  const cron = readFileSync("app/api/cron/nutrition-reminder/route.ts", "utf8");
  assert.match(cron, /eatingSafety === "stop"/);
});
