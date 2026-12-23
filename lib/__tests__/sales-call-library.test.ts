import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { SALES_CALL_LIBRARY } from "../sales-call-library";

test("les catégories ont des identifiants uniques et des questions non vides", () => {
  const ids = SALES_CALL_LIBRARY.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const cat of SALES_CALL_LIBRARY) {
    assert.ok(cat.questions.length > 0, cat.id);
    for (const q of cat.questions) {
      assert.ok(q.text.trim().length > 0 && q.note.trim().length > 0, cat.id);
    }
  }
});

test("aucun tiret cadratin dans la bibliothèque", () => {
  const all = JSON.stringify(SALES_CALL_LIBRARY);
  assert.ok(!all.includes("—") && !all.includes("–"));
});

test("les DM prévoient la limite santé et une relance finale qui s'arrête", () => {
  const dm = SALES_CALL_LIBRARY.find((c) => c.id === "dm");
  assert.ok(dm);
  assert.ok(dm.questions.some((q) => /médecin traitant/.test(q.note)));
  const relance = SALES_CALL_LIBRARY.find((c) => c.id === "dm-relance");
  assert.ok(relance);
  assert.ok(relance.questions.some((q) => /on arrête/.test(q.note)));
});

test("fin de l'appel de lancement : on demande pourquoi elle a signé, et une mineure n'est jamais pressée", () => {
  const apres = SALES_CALL_LIBRARY.find((c) => c.id === "apres-signature");
  assert.ok(apres);
  assert.ok(apres.questions.some((q) => /doutais/.test(q.text)));
  const obj = SALES_CALL_LIBRARY.find((c) => c.id === "objections");
  assert.ok(obj);
  assert.ok(obj.questions.some((q) => /mineure/.test(q.text) && /aucune pression/.test(q.note)));
});

test("engagement sans argent avant le prix, question ≠ objection, réassurance après le oui", () => {
  const byId = (id: string) => SALES_CALL_LIBRARY.find((s) => s.id === id)!;
  assert.ok(byId("transition-offre").questions.some((q) => /Engagement sans argent/.test(q.note)));
  assert.ok(byId("objections").questions.some((q) => /pas une objection/.test(q.note)));
  assert.ok(byId("closing").questions.some((q) => /Après le oui/.test(q.text)));
});

test("après l'appel de lancement : un récap écrit avec une seule action et des dates, et une seule offre présentée", () => {
  const byId = (id: string) => SALES_CALL_LIBRARY.find((s) => s.id === id)!;
  const recap = byId("apres-signature").questions.find((q) => /Message récap/.test(q.text));
  assert.ok(recap);
  assert.match(recap.text, /seule chose à faire cette semaine/);
  assert.match(recap.text, /check-in/);
  assert.match(recap.note, /mineure/);
  assert.ok(byId("transition-offre").questions.some((q) => /Une seule offre/.test(q.note)));
});

test("découverte : on fait dire à la prospecte ce qu'elle croit être la solution", () => {
  const q = SALES_CALL_LIBRARY.flatMap((c) => c.questions).find((q) => /c'est quoi la solution/.test(q.text));
  assert.ok(q);
  assert.match(q.note, /sans la corriger/);
});

test("« je dois réfléchir » laisse le droit d'attendre, sans faux délai", () => {
  const src = readFileSync(new URL("../sales-call-library.ts", import.meta.url), "utf8");
  assert.match(src, /Si elle veut quand même attendre, on dit oui/);
  assert.match(src, /Jamais de faux délai/);
});

test("l'inscription coach payante montre la réassurance sous le bouton de paiement", () => {
  const src = readFileSync(new URL("../../app/auth/coach/CoachSignupFlow.tsx", import.meta.url), "utf8");
  assert.ok(src.indexOf("<CoachPlanReassurance") > src.indexOf("Créer mon compte et payer"));
});
