import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPrepAnswers, prepLines, isPrepToken, PREP_QUESTIONS, AUDIT_FAQ } from "../audit-prep";
import { auditMail } from "../sequences";

test("cleanPrepAnswers : garde les clés connues, nettoie et borne", () => {
  const out = cleanPrepAnswers({ objectif: "  perdre   du gras ", pirate: "x", salle: 42, semaine: "a".repeat(5000) });
  assert.equal(out.objectif, "perdre du gras");
  assert.equal(out.pirate, undefined);
  assert.equal(out.salle, undefined);
  assert.equal(out.semaine.length, PREP_QUESTIONS.find((q) => q.key === "semaine")!.max);
  assert.deepEqual(cleanPrepAnswers({ objectif: "   " }), {});
});

test("prepLines suit l'ordre des questions et saute le vide", () => {
  const lines = prepLines({ salle: "Basic Fit", objectif: "me sentir forte", hesitation: "" });
  assert.deepEqual(lines.map((l) => l.value), ["me sentir forte", "Basic Fit"]);
  assert.deepEqual(prepLines(null), []);
});

test("la première question se répond d'un doigt, et le coach lit le jour choisi", () => {
  const first = PREP_QUESTIONS[0];
  assert.equal(first.key, "jour");
  assert.ok(first.choices!.length >= 8);
  for (const c of first.choices!) assert.deepEqual(cleanPrepAnswers({ jour: c }), { jour: c });
  assert.deepEqual(prepLines({ jour: "Jeudi" }), [{ label: first.label, value: "Jeudi" }]);
});

test("isPrepToken n'accepte qu'un uuid", () => {
  assert.ok(isPrepToken("3f2b8c1e-0a4d-4b6e-9c2f-1a2b3c4d5e6f"));
  assert.ok(!isPrepToken("abc"));
  assert.ok(!isPrepToken("3f2b8c1e-0a4d-4b6e-9c2f-1a2b3c4d5e6f' or 1=1"));
});

test("auditMail ajoute le lien de préparation quand il est donné", () => {
  const base = { step: "j5", name: "Léa", startsAt: "2026-11-30T17:00:00Z", joinUrl: null };
  assert.match(auditMail({ ...base, prepUrl: "https://ep-coaching.vercel.app/audit/x" })!.html, /Préparer mon audit/);
  assert.doesNotMatch(auditMail(base)!.html, /Préparer mon audit/);
});

test("la question « déclic » est gardée et affichée en dernier au coach", () => {
  const out = cleanPrepAnswers({ declic: "  le reel sur le shaker  ", objectif: "perdre du gras" });
  assert.equal(out.declic, "le reel sur le shaker");
  const lines = prepLines(out);
  assert.equal(lines[lines.length - 1].value, "le reel sur le shaker");
});

test("merci-audit : retrouve le rendez-vous seulement si email ET heure correspondent", async () => {
  const { matchBooking } = await import("../audit-prep");
  const rows = [
    { email: "lea@x.fr", starts_at: "2026-12-20T14:00:00Z", status: "active", prep_token: "a" },
    { email: "lea@x.fr", starts_at: "2026-12-22T14:00:00Z", status: "canceled", prep_token: "b" },
  ];
  assert.equal(matchBooking(rows, "Lea@X.fr", "2026-12-20T14:00:00.000000Z")?.prep_token, "a");
  assert.equal(matchBooking(rows, "lea@x.fr", "2026-12-20T15:00:00Z"), null);
  assert.equal(matchBooking(rows, "autre@x.fr", "2026-12-20T14:00:00Z"), null);
  assert.equal(matchBooking(rows, "lea@x.fr", "2026-12-22T14:00:00Z"), null);
  assert.equal(matchBooking(rows, "", "2026-12-20T14:00:00Z"), null);
  assert.equal(matchBooking(rows, "lea@x.fr", "pas une date"), null);
});

test("isProspectEvent : l'appel de lancement d'une cliente n'est pas un prospect", async () => {
  const { isProspectEvent } = await import("../audit-prep");
  assert.equal(isProspectEvent("Audit stratégique"), true);
  assert.equal(isProspectEvent(undefined), true);
  assert.equal(isProspectEvent("Appel de lancement (clientes)"), false);
  assert.equal(isProspectEvent("Bilan mensuel"), false);
});

test("AUDIT_FAQ : aucune réponse ne parle de prix ni ne met la pression", () => {
  assert.ok(AUDIT_FAQ.length >= 3);
  for (const f of AUDIT_FAQ) {
    assert.doesNotMatch(f.a, /€|prix|tarif|promo|places? limitée|dernière chance|aujourd'hui seulement/i);
  }
});

test("AUDIT_FAQ : on peut garder sa caméra éteinte et dire non sans se justifier", () => {
  const camera = AUDIT_FAQ.find((f) => f.q.includes("caméra"))!;
  assert.match(camera.a, /éteinte/);
  assert.match(AUDIT_FAQ.find((f) => f.q.includes("hésite"))!.a, /non.*justifier/);
});
