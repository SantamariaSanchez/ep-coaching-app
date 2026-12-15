import { test } from "node:test";
import assert from "node:assert/strict";
import { homeQuickActions } from "../home-actions";
import { derivePersona } from "../persona";
import type { AppSetup } from "../app-setup";

const all = { nutrition: true, entrainement: true };
const ids = (a: { id: string }[]) => a.map((x) => x.id);
const setupWith = (pratique: string[]) => ({ completed: true, answers: { pratique }, modules: {} } as unknown as AppSetup);
const focusOf = (pratique: string[]) => derivePersona({ role: "client", setup: setupWith(pratique), prefs: null }).focus;

test("sans profil : l'accueil d'avant (Séance, Repas, Bilan, Coach ou Progrès)", () => {
  assert.deepEqual(ids(homeQuickActions({ focus: null, show: all, coached: true })), ["seance", "manger", "bilan", "message_coach"]);
  assert.deepEqual(ids(homeQuickActions({ focus: null, show: all, coached: false })), ["seance", "manger", "bilan", "progres"]);
});

test("powerlifter : Records devant la nutrition", () => {
  const a = homeQuickActions({ focus: focusOf(["force"]), show: all, coached: false });
  assert.deepEqual(ids(a), ["seance", "records", "manger", "bilan"]);
  assert.equal(a[0].primary, true);
});

test("compétitrice : Prépa en geste principal", () => {
  const a = homeQuickActions({ focus: focusOf(["bodybuilding_compet"]), show: all, coached: true });
  assert.equal(a[0].id, "prepa");
  assert.ok(a[0].primary);
  assert.ok(ids(a).includes("bilan"));
});

test("maman en post-partum : séance adaptée d'abord", () => {
  const a = homeQuickActions({ focus: focusOf(["maternite"]), show: all, coached: true });
  assert.deepEqual(ids(a), ["seance_adaptee", "manger", "bilan", "message_coach"]);
});

test("rubrique coupée : jamais de geste vers elle", () => {
  const hidden = new Set(["performances"]);
  const a = homeQuickActions({ focus: focusOf(["force"]), show: all, coached: false, hidden });
  assert.ok(!ids(a).includes("records"));
  assert.equal(a.length, 4);
  const noFood = homeQuickActions({ focus: focusOf(["perte_gras"]), show: { nutrition: false, entrainement: true }, coached: false });
  assert.ok(!ids(noFood).some((id) => id === "manger" || id === "courses"));
});

test("sans coach : jamais « Coach »", () => {
  const a = homeQuickActions({ focus: ["message_coach", "seance"], show: all, coached: false });
  assert.ok(!ids(a).includes("message_coach"));
});

test("le bilan reste toujours présent", () => {
  const a = homeQuickActions({ focus: ["seance", "records", "pas", "agenda", "courses"], show: all, coached: false });
  assert.equal(a.length, 4);
  assert.ok(ids(a).includes("bilan"));
});

test("pas de doublon d'adresse ni plus de 4 gestes", () => {
  const a = homeQuickActions({ focus: ["posing", "photos", "seance", "manger", "bilan", "pas"], show: all, coached: false });
  assert.equal(new Set(a.map((x) => x.href)).size, a.length);
  assert.ok(a.length <= 4);
});

test("profil : « je débute » dans Mon appli suffit pour être guidée", () => {
  const setup = { completed: true, answers: { pratique: ["perte_gras"], annees: "jamais" }, modules: {} } as unknown as AppSetup;
  const p = derivePersona({ role: "client", setup, prefs: null });
  assert.equal(p.key, "debutant_perte_gras");
  assert.equal(p.guided, true);
});

test("profil : hybride reçoit les records et les pas", () => {
  const p = derivePersona({ role: "client", setup: setupWith(["hybride"]), prefs: null });
  assert.equal(p.key, "endurance");
  assert.ok(p.focus.includes("records"));
});
