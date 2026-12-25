import { test } from "node:test";
import assert from "node:assert/strict";
import { expiryStep, FREE_TIER_DAYS, freeTierStatus, freeTierUrgencyLabel, inactivityStep, type InactivityWarning } from "../free-tier";
import { lastOpenedAt, openingIsStale } from "../last-opened";

const now = new Date("2026-11-14T12:00:00Z");
const startedDaysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

test("freeTierStatus : ne concerne que le membre gratuit avec une date de départ", () => {
  assert.equal(freeTierStatus(null, "membre_gratuit", now).applies, false);
  assert.equal(freeTierStatus({ free_tier_started_at: startedDaysAgo(90) }, "client_accompagne", now).locked, false);
  assert.equal(freeTierStatus({ free_tier_started_at: null }, "membre_gratuit", now).applies, false);
  assert.equal(freeTierStatus({ free_tier_started_at: "pas une date" }, "membre_gratuit", now).applies, false);
});

test("freeTierStatus : décompte, échéance et verrou", () => {
  const mid = freeTierStatus({ free_tier_started_at: startedDaysAgo(10) }, "membre_gratuit", now);
  assert.deepEqual([mid.applies, mid.daysUsed, mid.daysLeft, mid.expired, mid.locked], [true, 10, FREE_TIER_DAYS - 10, false, false]);
  const lastDay = freeTierStatus({ free_tier_started_at: startedDaysAgo(FREE_TIER_DAYS - 1) }, "membre_gratuit", now);
  assert.deepEqual([lastDay.daysLeft, lastDay.locked], [1, false]);
  const over = freeTierStatus({ free_tier_started_at: startedDaysAgo(FREE_TIER_DAYS) }, "membre_gratuit", now);
  assert.deepEqual([over.daysLeft, over.expired, over.locked], [0, true, true]);
  // Verrou posé par le cron avant l'échéance : il compte quand même.
  assert.equal(freeTierStatus({ free_tier_started_at: startedDaysAgo(5), locked_at: now.toISOString() }, "membre_gratuit", now).locked, true);
  // Date de départ dans le futur (horloge décalée) : jamais de jours négatifs.
  assert.equal(freeTierStatus({ free_tier_started_at: startedDaysAgo(-3) }, "membre_gratuit", now).daysUsed, 0);
});

test("freeTierUrgencyLabel", () => {
  const at = (d: number) => freeTierUrgencyLabel(freeTierStatus({ free_tier_started_at: startedDaysAgo(d) }, "membre_gratuit", now));
  assert.equal(at(10), null);
  assert.equal(at(FREE_TIER_DAYS - 21), "21 jours d'accès gratuit restants");
  assert.equal(at(FREE_TIER_DAYS - 7), "Plus que 7 jours d'accès gratuit");
  assert.equal(at(FREE_TIER_DAYS - 1), "Plus que 1 jour d'accès gratuit");
  assert.equal(at(FREE_TIER_DAYS + 3), "Ton accès gratuit est terminé");
  assert.equal(freeTierUrgencyLabel(freeTierStatus(null, "membre_gratuit", now)), null);
});

test("inactivityStep : jamais de suppression sans les 2 avertissements", () => {
  const ago = (d: number) => startedDaysAgo(d);
  const step = (opened: number, warned?: [1 | 2, number]) =>
    inactivityStep(ago(opened), warned ? { n: warned[0], le: ago(warned[1]) } : null, now).step;
  assert.equal(step(39), null);
  assert.equal(step(40), "premier");
  // Le premier est parti : silence jusqu'au dernier, à 55 jours.
  assert.equal(step(50, [1, 10]), null);
  assert.equal(step(55, [1, 15]), "dernier");
  assert.equal(step(59, [2, 4]), null);
  assert.equal(step(60, [2, 5]), "supprimer");
  // Tâche en panne ou email jamais parti : on reprend au premier, même après un an.
  assert.equal(step(365), "premier");
  assert.equal(step(365, [1, 2]), null);
  assert.equal(step(365, [1, 5]), "dernier");
  assert.equal(step(365, [2, 4]), null);
  // Elle est revenue depuis : les anciens avertissements ne comptent plus.
  assert.equal(step(3, [2, 30]), null);
  assert.equal(step(41, [2, 80]), "premier");
  assert.equal(inactivityStep(null, null, now).step, null);
});

test("chaque compte abandonné reçoit ses 2 avertissements, puis part au 60e jour", () => {
  let warning: InactivityWarning | null = null;
  const seen: string[] = [];
  const opened = new Date("2026-10-01T09:00:00Z");
  for (let d = 0; d <= 61; d++) {
    const today = new Date(opened.getTime() + d * 86_400_000);
    const { step } = inactivityStep(opened.toISOString(), warning, today);
    if (!step) continue;
    seen.push(`${d} ${step}`);
    if (step === "supprimer") break;
    warning = { n: step === "premier" ? 1 : 2, le: today.toISOString() };
  }
  assert.deepEqual(seen, ["40 premier", "55 dernier", "60 supprimer"]);
});

test("la dernière ouverture compte, pas la dernière connexion", () => {
  assert.equal(lastOpenedAt({ app_metadata: { vu_le: "2026-12-25T08:00:00Z" }, last_sign_in_at: "2026-10-01T08:00:00Z", created_at: "2026-10-01T08:00:00Z" }), "2026-12-25T08:00:00Z");
  assert.equal(lastOpenedAt({ app_metadata: {}, last_sign_in_at: "2026-10-02T08:00:00Z", created_at: "2026-10-01T08:00:00Z" }), "2026-10-02T08:00:00Z");
  assert.equal(lastOpenedAt({ app_metadata: { vu_le: "bof" }, last_sign_in_at: undefined, created_at: "2026-10-01T08:00:00Z" }), "2026-10-01T08:00:00Z");
  const t = Date.parse("2026-12-25T12:00:00Z");
  assert.equal(openingIsStale("2026-12-25T01:00:00Z", t), false);
  assert.equal(openingIsStale("2026-12-24T01:00:00Z", t), true);
  assert.equal(openingIsStale(undefined, t), true);
});

test("expiryStep : 1 email à 7 jours, 1 email la veille, rien d'autre", () => {
  const started = "2026-10-01T09:00:00Z";
  let warned: string | null = null;
  const sent: string[] = [];
  for (let d = 0; d <= 62; d++) {
    const today = new Date(Date.parse(started) + d * 86_400_000 + 3_600_000);
    const status = freeTierStatus({ free_tier_started_at: started }, "membre_gratuit", today);
    const step = expiryStep(status, warned, today);
    if (!step) continue;
    sent.push(`${status.daysLeft} ${step}`);
    warned = today.toISOString();
  }
  assert.deepEqual(sent, ["7 premier", "1 dernier"]);
});
