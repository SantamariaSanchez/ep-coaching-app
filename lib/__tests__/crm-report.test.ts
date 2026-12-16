import { test } from "node:test";
import assert from "node:assert/strict";
import { collectedOf, crmByEntry, crmBySource, paymentPlans, validateSale, type CrmLead, citedVideos } from "../crm-report";

const lead = (p: Partial<CrmLead> & { id: string }): CrmLead => ({
  email: `${p.id}@x.fr`,
  status: "nouveau",
  lead_magnet_slug: "guide-a",
  origin_platform: null,
  ...p,
});

const LABELS = { instagram: "Instagram", tiktok: "TikTok" };

test("CRM par source : leads, audits, clientes et encaissé, la source qui rapporte en premier", () => {
  const leads = [
    lead({ id: "a", origin_platform: "tiktok" }),
    lead({ id: "b", origin_platform: "tiktok" }),
    lead({ id: "c", origin_platform: "tiktok" }),
    lead({ id: "d", origin_platform: "instagram", status: "converti", deal_amount: 600, installments_total: 3, installments_paid: 1 }),
    lead({ id: "e", origin_platform: "instagram" }),
    lead({ id: "f" }),
  ];
  const rows = crmBySource(leads, [{ email: "D@x.fr " }, { email: "a@x.fr", status: "canceled" }], LABELS);
  assert.deepEqual(rows.map((r) => r.label), ["Instagram", "TikTok", "Origine inconnue"]);
  const ig = rows[0];
  assert.equal(ig.leads, 2);
  assert.equal(ig.audits, 1); // e-mail comparé sans casse ni espace
  assert.equal(ig.clients, 1);
  assert.equal(ig.sold, 600);
  assert.equal(ig.collected, 200);
  assert.equal(rows[1].audits, 0); // réservation annulée ignorée
  assert.equal(rows[1].leads, 3);
});

test("CRM par point d'entrée : un lead entré par l'audit compte comme audit", () => {
  const rows = crmByEntry([lead({ id: "a", lead_magnet_slug: "audit", email: null }), lead({ id: "b" })], []);
  const audit = rows.find((r) => r.leads === 1 && r.audits === 1);
  assert.ok(audit);
});

test("Encaissé : montant au prorata des échéances payées, comptant = rien tant que non payé", () => {
  assert.equal(collectedOf({ deal_amount: "900", installments_total: 3, installments_paid: 2 }), 600);
  assert.equal(collectedOf({ deal_amount: 500, installments_total: 1, installments_paid: 1 }), 500);
  assert.equal(collectedOf({ deal_amount: 500, installments_total: 1, installments_paid: 0 }), 0);
  assert.equal(collectedOf({ deal_amount: 100, installments_total: 3, installments_paid: 1 }), 33.33);
  assert.equal(collectedOf({ deal_amount: null }), 0);
});

test("Plans de paiement : complétés, en cours et reste à encaisser", () => {
  const plans = paymentPlans([
    lead({ id: "a", status: "converti", deal_amount: 900, installments_total: 3, installments_paid: 3 }),
    lead({ id: "b", status: "converti", deal_amount: 600, installments_total: 4, installments_paid: 1 }),
    lead({ id: "c", status: "converti", deal_amount: 300, installments_total: 1, installments_paid: 1 }),
    lead({ id: "d", status: "perdu", deal_amount: 999, installments_total: 2 }),
    lead({ id: "e", status: "converti" }),
  ]);
  assert.equal(plans.sales, 3);
  assert.equal(plans.plans, 2);
  assert.equal(plans.plansComplete, 1);
  assert.equal(plans.installmentsPaid, 4);
  assert.equal(plans.installmentsTotal, 7);
  assert.equal(plans.sold, 1800);
  assert.equal(plans.collected, 1350);
  assert.equal(plans.remaining, 450);
  assert.deepEqual(plans.open.map((o) => [o.id, o.remaining]), [["b", 450]]);
});

test("Vente saisie : montant, échéances et payées validés", () => {
  assert.equal(validateSale(900, 3, 1), null);
  assert.ok(validateSale(0, 1, 0));
  assert.ok(validateSale(900, 0, 0));
  assert.ok(validateSale(900, 25, 0));
  assert.ok(validateSale(900, 3, 4));
  assert.ok(validateSale(900, 2.5, 0));
});

test("citedVideos : clientes d'abord, annulés et doublons ignorés", () => {
  const leads = [
    { id: "1", email: "a@x.fr", status: "converti", lead_magnet_slug: "audit", origin_platform: "instagram", deal_amount: 900, installments_total: 3, installments_paid: 1 },
    { id: "2", email: "b@x.fr", status: "nouveau", lead_magnet_slug: "211", origin_platform: "tiktok" },
  ];
  const bookings = [
    { email: "b@x.fr", status: "active", prep_answers: { declic: "Le reel sur les squats" } },
    { email: "A@x.fr ", status: "active", prep_answers: { declic: "  La vidéo   sur la diète " } },
    { email: "a@x.fr", status: "active", prep_answers: { declic: "la vidéo sur la diète" } },
    { email: "c@x.fr", status: "canceled", prep_answers: { declic: "Annulé" } },
    { email: "d@x.fr", status: "active", prep_answers: { objectif: "rien" } },
  ];
  const v = citedVideos(bookings, leads);
  assert.equal(v.length, 2);
  assert.deepEqual(v[0], { text: "La vidéo sur la diète", email: "a@x.fr", client: true, collected: 300 });
  assert.equal(v[1].client, false);
});
