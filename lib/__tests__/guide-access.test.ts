import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guideKey, toTeaser, verifyGuideKey } from "../guide-access";
import type { LeadMagnet } from "../lead-magnets";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const base = { slug: "a", title: "T", hook: "H", category: "Nutrition", subcategory: null, readTime: "5 min", icon: "x", keyword: "131" } as const;

test("la clé d'un guide n'ouvre que ce guide", () => {
  const k = guideKey("guide-a", "secret")!;
  assert.equal(verifyGuideKey("guide-a", k, "secret"), true);
  assert.equal(verifyGuideKey("guide-b", k, "secret"), false);
  assert.equal(verifyGuideKey("guide-a", k, "autre"), false);
  for (const bad of [undefined, null, "", "é".repeat(32), k.slice(1)]) assert.equal(verifyGuideKey("guide-a", bad, "secret"), false);
  assert.equal(verifyGuideKey("guide-a", "x", null), false);
});

test("avant l'email, la page ne contient que l'aperçu", () => {
  const guide = { ...base, format: "guide", intro: "i", sections: [{ heading: "1", paragraphs: ["visible"] }, { heading: "2", paragraphs: ["CACHE"] }], conclusion: "CACHE" } as LeadMagnet;
  const list = { ...base, format: "checklist", intro: "i", groups: [{ items: ["a", "b", "c", "CACHE"] }], conclusion: "CACHE" } as LeadMagnet;
  const quiz = { ...base, format: "quiz", intro: "i", questions: [], outcomes: [{ key: "k", title: "CACHE", description: "CACHE" }] } as LeadMagnet;
  for (const m of [guide, list, quiz]) {
    const sent = JSON.stringify(toTeaser(m));
    assert.doesNotMatch(sent, /CACHE/, m.format);
    assert.doesNotMatch(sent, /131/, "le numéro reste côté coach");
  }
  assert.match(read("app/ressources/[slug]/page.tsx"), /teaser=\{toTeaser\(magnet\)\}/);
});

test("aucune liste de guides pour un visiteur ou une inscrite", () => {
  for (const p of ["app/ressources/page.tsx", "app/dashboard/client/ressources/page.tsx", "app/api/library-search/route.ts", "app/onboarding/actions.ts", "app/api/cron/member-value-newsletter/route.ts", "app/api/cron/weekly-reengagement/route.ts"]) {
    assert.doesNotMatch(read(p), /getAllLeadMagnets|LeadMagnetsExplorer|searchLeadMagnets|from\("lead_magnets"\)/, p);
  }
});
