import { test } from "node:test";
import assert from "node:assert/strict";
import { leadsToFollowUp } from "../lead-followup";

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
  assert.equal(isDueForFollowUp({ status: "contacte", created_at: "2026-12-01T00:00:00Z", status_updated_at: null }, new Date("2026-12-16T00:00:00Z")), true);
});
