import { test } from "node:test";
import assert from "node:assert/strict";
import { leadKpi, parseLeadPeriod, GUIDE_ENTRY_LABEL } from "../lead-kpi";
import { NON_GUIDE_LEAD_LABELS } from "../lead-followup";

const NOW = new Date("2026-12-16T12:00:00Z").getTime();
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
const auditSlug = Object.keys(NON_GUIDE_LEAD_LABELS).find((k) => NON_GUIDE_LEAD_LABELS[k].includes("Audit"))!;

test("KPI leads : compte les nouveaux leads uniques de la période, sans doublon", () => {
  const leads = [
    { created_at: daysAgo(2), lead_magnet_slug: "guide-x", email: "a@x.fr" },
    { created_at: daysAgo(1), lead_magnet_slug: auditSlug, email: "A@x.fr " },
    { created_at: daysAgo(3), lead_magnet_slug: auditSlug, email: "b@x.fr" },
    { created_at: daysAgo(10), lead_magnet_slug: "guide-y", email: "c@x.fr" },
    { created_at: daysAgo(40), lead_magnet_slug: "guide-y", email: "d@x.fr" },
  ];
  const k7 = leadKpi(leads, "7", NOW);
  assert.equal(k7.total, 2);
  assert.equal(k7.previous, 1);
  assert.deepEqual(k7.byEntry.map((e) => e.label).sort(), [GUIDE_ENTRY_LABEL, NON_GUIDE_LEAD_LABELS[auditSlug]].sort());
  assert.equal(leadKpi(leads, "30", NOW).total, 3);
  const all = leadKpi(leads, "all", NOW);
  assert.equal(all.total, 4);
  assert.equal(all.previous, null);
});

test("KPI leads : période par défaut 30 jours, valeurs inconnues ignorées", () => {
  assert.equal(parseLeadPeriod(undefined), "30");
  assert.equal(parseLeadPeriod("7"), "7");
  assert.equal(parseLeadPeriod(["all"]), "all");
  assert.equal(parseLeadPeriod("90"), "30");
});
