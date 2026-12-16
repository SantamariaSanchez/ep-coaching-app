import { test } from "node:test";
import assert from "node:assert/strict";
import { leadTimeline, eventLabel, groupEventsByLead, isLeadEventKind } from "../lead-timeline";

test("historique : arrivée et e-mail de qualification même sans événement", () => {
  const items = leadTimeline({ created_at: "2026-12-01T10:00:00Z", qualification_sent_at: "2026-12-01T10:05:00Z" }, []);
  assert.deepEqual(items.map((i) => i.label), ["E-mail de qualification envoyé", "Arrivée du lead"]);
});

test("historique : du plus récent au plus ancien, libellés lisibles", () => {
  const items = leadTimeline({ created_at: "2026-12-01T10:00:00Z" }, [
    { lead_id: "a", kind: "status", detail: "contacte", created_at: "2026-12-02T09:00:00Z" },
    { lead_id: "a", kind: "action_done", detail: "Envoyer le premier message", created_at: "2026-12-02T08:59:00Z" },
    { lead_id: "a", kind: "action_planned", detail: "Relancer si pas de réponse", created_at: "2026-12-03T09:00:00Z" },
  ]);
  assert.deepEqual(items.map((i) => i.label), [
    "Action planifiée : Relancer si pas de réponse",
    "Statut : Contacté",
    "Fait : Envoyer le premier message",
    "Arrivée du lead",
  ]);
});

test("historique : action retirée, note effacée, regroupement par lead", () => {
  assert.equal(eventLabel({ kind: "action_planned", detail: "" }), "Prochaine action retirée");
  assert.equal(eventLabel({ kind: "note", detail: null }), "Note effacée");
  const g = groupEventsByLead([
    { lead_id: "a", kind: "note", detail: "x", created_at: "1" },
    { lead_id: "b", kind: "note", detail: "y", created_at: "2" },
    { lead_id: "a", kind: "note", detail: "z", created_at: "3" },
  ]);
  assert.equal(g.a.length, 2);
  assert.equal(g.b.length, 1);
  assert.equal(isLeadEventKind("status"), true);
  assert.equal(isLeadEventKind("delete"), false);
});
