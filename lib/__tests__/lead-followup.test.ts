import { test } from "node:test";
import assert from "node:assert/strict";
import { firstMessage, isDueForFirstMessage, leadsToWrite, followUpReminder, isNonGuideLead, leadsToFollowUp } from "../lead-followup";

const L = (id: string, status: string | null, created_at: string, status_updated_at: string | null) => ({ id, status, created_at, status_updated_at });

test("à relancer : contacté ou intéressé, immobile depuis 3 jours, le plus ancien d'abord", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  const r = leadsToFollowUp(
    [
      L("a", "contacte", "2026-12-01T00:00:00Z", "2026-12-12T00:00:00Z"),
      L("b", "interesse", "2026-12-01T00:00:00Z", "2026-12-10T00:00:00Z"),
      L("c", "contacte", "2026-12-01T00:00:00Z", "2026-12-15T00:00:00Z"),
      L("d", "nouveau", "2026-12-01T00:00:00Z", null),
      L("e", "converti", "2026-12-01T00:00:00Z", "2026-12-02T00:00:00Z"),
      L("f", "contacte", "2026-12-05T00:00:00Z", null),
    ],
    now
  );
  assert.deepEqual(r.map((l) => l.id), ["f", "b", "a"]);
});

import { followUpMessage, mailtoLink, isDueForFollowUp } from "../lead-followup";

test("message de relance : prénom du coach, guide, Audit Stratégique sans frais, aucun mot interdit", () => {
  const m = followUpMessage({ coachName: "Emmanuel Santamaria", guideTitle: "Débuter à la salle", bookingUrl: "https://calendly.com/x" });
  assert.match(m.body, /^Salut, c'est Emmanuel d'EP Coaching\./);
  assert.match(m.body, /« Débuter à la salle »/);
  assert.match(m.body, /Audit Stratégique dure 30 minutes et il est sans frais/);
  assert.doesNotMatch(m.body, /offert|gratuit|lien en bio/i);
  const sans = followUpMessage({ bookingUrl: "https://calendly.com/x" });
  assert.match(sans.body, /^Salut, c'est l'équipe d'EP Coaching\./);
  assert.match(mailtoLink("a+b@x.fr", m), /^mailto:a%2Bb%40x\.fr\?subject=/);
  assert.equal(isDueForFollowUp({ status: "contacte", created_at: "2026-12-08T00:00:00Z", status_updated_at: null }, new Date("2026-12-16T00:00:00Z")), true);
});

test("rappel du matin : rien s'il n'y a personne, sinon le compte et le lien Leads", () => {
  assert.equal(followUpReminder(0), null);
  assert.equal(followUpReminder(1)?.title, "1 lead à relancer");
  const r = followUpReminder(3);
  assert.equal(r?.title, "3 leads à relancer");
  assert.equal(r?.url, "/dashboard/coach/admin/leads");
});

test("newsletter et inscription appli ne sont pas des leads de guide", () => {
  assert.equal(isNonGuideLead("newsletter"), true);
  assert.equal(isNonGuideLead("appli"), true);
  assert.equal(isNonGuideLead("guide-valsalva-musculation"), false);
  assert.equal(isNonGuideLead(null), false);
});

test("formulaire et réservation d'audit sont des points d'entrée hors guide, avec un libellé", async () => {
  const { NON_GUIDE_LEAD_LABELS } = await import("../lead-followup");
  assert.equal(isNonGuideLead("formulaire"), true);
  assert.equal(isNonGuideLead("audit"), true);
  assert.equal(NON_GUIDE_LEAD_LABELS.audit, "Réservation d'Audit Stratégique");
});

test("une seule relance : après 14 jours de silence, elle n'est plus à relancer (transcription DM, Mastermind page 04)", async () => {
  const { FOLLOW_UP_MAX_DAYS, inFollowUpWindow } = await import("../lead-followup");
  const now = new Date("2026-12-17T12:00:00Z");
  assert.equal(FOLLOW_UP_MAX_DAYS, 14);
  assert.equal(inFollowUpWindow("2026-12-16T12:00:00Z", now), false); // 1 jour : trop tôt
  assert.equal(inFollowUpWindow("2026-12-10T12:00:00Z", now), true); // 7 jours
  assert.equal(inFollowUpWindow("2026-12-03T12:00:00Z", now), true); // 14 jours pile
  assert.equal(inFollowUpWindow("2026-12-01T12:00:00Z", now), false); // 16 jours : on laisse
  const r = leadsToFollowUp([L("vieux", "contacte", "2026-11-01T00:00:00Z", "2026-11-20T00:00:00Z"), L("ok", "interesse", "2026-12-01T00:00:00Z", "2026-12-09T00:00:00Z")], now);
  assert.deepEqual(r.map((l) => l.id), ["ok"]);
  assert.match(followUpReminder(1)!.body, /Une seule relance/);
});

test("premier message : nouveau contact récent avec email, jamais un audit ni une newsletter", () => {
  const now = new Date("2026-12-24T10:00:00Z");
  const lead = (slug: string, created_at: string, status = "nouveau", email: string | null = "a@example.com") => ({ status, created_at, status_updated_at: null, lead_magnet_slug: slug, email });
  assert.equal(isDueForFirstMessage(lead("001-rir", "2026-12-24T08:00:00Z"), now), true);
  assert.equal(isDueForFirstMessage(lead("appli", "2026-12-20T08:00:00Z"), now), true);
  assert.equal(isDueForFirstMessage(lead("001-rir", "2026-12-01T08:00:00Z"), now), false);
  assert.equal(isDueForFirstMessage(lead("audit", "2026-12-23T08:00:00Z"), now), false);
  assert.equal(isDueForFirstMessage(lead("newsletter", "2026-12-23T08:00:00Z"), now), false);
  assert.equal(isDueForFirstMessage(lead("001-rir", "2026-12-23T08:00:00Z", "nouveau", null), now), false);
  assert.equal(leadsToWrite([lead("001-rir", "2026-12-23T08:00:00Z"), lead("001-rir", "2026-12-19T08:00:00Z", "contacte"), lead("001-rir", "2026-12-19T08:00:00Z", "perdu")], now).length, 2);
});

test("le premier message pose une question et ne vend rien", () => {
  const m = firstMessage({ coachName: "Emmanuel X", guideTitle: "Le RIR" });
  assert.match(m.body, /c'est Emmanuel d'EP Coaching/);
  assert.match(m.body, /\?/);
  assert.doesNotMatch(m.body, /audit|http/i);
});
