import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { CALL_SCRIPTS, callScript } from "../call-scripts";
import { COACHING_QUESTIONS } from "../onboarding-questions";
import { SETTING_STEPS } from "../setting-playbook";
import { SALES_CALL_KINDS } from "../sales-call-kinds";

const all = CALL_SCRIPTS.flatMap((s) => s.steps.flatMap((st) => st.questions.map((q) => ({ s: s.id, st: st.id, ...q }))));
const step = (s: string, st: string) => callScript(s)!.steps.find((x) => x.id === st)!.questions;

test("4 appels, chacun avec ses questions, jamais la même 2 fois", () => {
  assert.deepEqual(CALL_SCRIPTS.map((s) => s.id), ["decouverte", "audit", "vente", "kickoff"]);
  assert.equal(new Set(all.map((q) => q.text)).size, all.length);
  for (const s of CALL_SCRIPTS) assert.ok((SALES_CALL_KINDS as string[]).includes(s.id), s.id);
});

test("des nombres en chiffres, au féminin, sans tiret long, une question se lit d'un coup d'œil", () => {
  for (const q of [...all, ...SETTING_STEPS.flatMap((s) => s.messages.map((m) => ({ text: m, why: "" })))]) {
    assert.doesNotMatch(`${q.text} ${q.why ?? ""}`, /\b(deux|trois|quatre|cinq|six|dix|quatorze)\b|[—–]/i, q.text);
    assert.doesNotMatch(q.text, /\b(prêt|seul|motivé|content)\b/i, q.text);
    assert.ok(q.text.length <= 260, q.text);
  }
});

test("une mineure n'est jamais pressée, une santé fragile n'est jamais une vente", () => {
  assert.ok(all.some((q) => q.s === "vente" && /parent est sur l'appel/.test(q.why ?? "")));
  assert.ok(all.some((q) => q.s === "vente" && /Aucune pression, pas d'acompte/.test(q.why ?? "")));
  assert.ok(all.some((q) => q.s === "decouverte" && /on ne vend rien/.test(q.why ?? "")));
});

test("vente : engagement avant le prix, une seule offre, jamais de faux délai", () => {
  const steps = callScript("vente")!.steps.map((s) => s.id);
  assert.ok(steps.indexOf("avant") < steps.indexOf("prix"));
  assert.ok(step("vente", "avant").some((q) => /Engagement sans argent/.test(q.why ?? "")));
  assert.ok(step("vente", "offre").some((q) => /Une seule offre/.test(q.why ?? "")));
  assert.ok(step("vente", "hesite").every((q) => q.says));
  assert.match(JSON.stringify(step("vente", "hesite")), /on dit oui, on fixe un jour.*Jamais de faux délai/);
});

test("un proche se méfie : on lui donne raison, on ne le contredit pas, elle vérifie elle-même", () => {
  const q = step("vente", "hesite").find((x) => /arnaque/.test(x.says ?? ""))!;
  assert.match(q.text, /^Je comprends/);
  assert.match(q.why ?? "", /tu ne le contredis pas.*14 jours remboursés/);
});

test("l'audit donne un vrai plan, même sans vente", () => {
  assert.ok(step("audit", "plan").some((q) => /On ne retient rien pour vendre/.test(q.why ?? "")));
  assert.ok(step("audit", "finir").some((q) => /même si elle a dit non/.test(q.why ?? "")));
});

test("l'onboarding écoute : rien de ce que le questionnaire demande déjà", () => {
  const text = JSON.stringify(callScript("kickoff")!.steps.flatMap((s) => s.questions.map((q) => q.text)));
  assert.doesNotMatch(text, /quelle salle|combien de séances|allergi|combien d'heures|tu pèses/i);
  const asked = new Set(COACHING_QUESTIONS.map((q) => q.title));
  for (const q of all.filter((x) => x.s === "kickoff")) assert.ok(!asked.has(q.text), q.text);
  const recap = step("kickoff", "finir").at(-1)!;
  assert.match(recap.text, /seule chose à faire cette semaine/);
  assert.match(recap.text, /check-in/);
});

test("l'inscription coach payante montre la réassurance sous le bouton de paiement", () => {
  const src = readFileSync(new URL("../../app/auth/coach/CoachSignupFlow.tsx", import.meta.url), "utf8");
  assert.ok(src.indexOf("<CoachPlanReassurance") > src.indexOf("Créer mon compte et payer"));
});
