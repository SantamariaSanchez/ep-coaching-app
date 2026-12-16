import { test } from "node:test";
import assert from "node:assert/strict";
import { buildContactEmailHistory } from "../contact-email-history";

const M = (id: string, subject: string, audience: string, created_at: string, brevo_campaign_id: number | null, status = "sent") =>
  ({ id, subject, audience, status, created_at, brevo_campaign_id });

test("envois directs + campagnes réellement reçues, du plus récent au plus ancien", () => {
  const mailings = [
    M("1", "Ton bilan", "contact_c1:Léa", "2026-12-10T10:00:00Z", null),
    M("2", "Pour une autre", "contact_c2:Zoé", "2026-12-11T10:00:00Z", null),
    M("3", "Newsletter déc.", "clients_actifs", "2026-12-12T10:00:00Z", 42),
    M("4", "Campagne pas reçue", "clients_actifs", "2026-12-13T10:00:00Z", 43),
    M("5", "Relance ratée", "contact_c1:Léa", "2026-12-14T10:00:00Z", null, "failed"),
  ];
  const h = buildContactEmailHistory("c1", mailings, {
    messagesSent: [{ campaignId: 42, eventTime: "2026-12-12T10:01:00Z" }, { campaignId: 999, eventTime: "2026-12-12T10:01:00Z" }],
    opened: [{ campaignId: 42, eventTime: "2026-12-12T12:00:00Z" }],
    clicked: [],
  });
  assert.deepEqual(h.map((e) => e.subject), ["Relance ratée", "Newsletter déc.", "Ton bilan"]);
  assert.equal(h[0].status, "echec");
  assert.equal(h[1].opened, true);
  assert.equal(h[1].clicked, false);
  assert.equal(h[2].opened, undefined);
});

test("sans statistiques Brevo : seulement les envois directs", () => {
  const h = buildContactEmailHistory("c1", [M("1", "Ton bilan", "contact_c1:Léa", "2026-12-10T10:00:00Z", null)], null);
  assert.equal(h.length, 1);
});
