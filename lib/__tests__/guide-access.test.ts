import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guideKey, inviteCode, openedFromInstagram, parseGuideCode, toTeaser, verifyGuideKey, verifyInvite } from "../guide-access";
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

test("une membre n'a ni page de guides ni demande de guide dans l'appli", () => {
  assert.match(read("app/dashboard/client/ressources/page.tsx"), /redirect\("\/dashboard\/client\/communaute\/questions"\)/);
  assert.equal((read("components/ui/DashboardNav.tsx").match(/segment: "ressources"/g) ?? []).length, 1, "seul le coach a la liste");
  assert.doesNotMatch(read("lib/coach-client-notify.ts"), /demande de guide/i);
});

test("un guide s'ouvre avec le lien envoyé en DM, pas avec son numéro", () => {
  const code = inviteCode("guide-a", "secret")!;
  assert.match(code, /^[a-z2-9]{8}$/);
  assert.deepEqual(parseGuideCode(`577-${code}`), { keyword: "577", code });
  assert.deepEqual(parseGuideCode("577"), { keyword: "577", code: null });
  assert.equal(verifyInvite("guide-a", code, "secret"), true);
  assert.equal(verifyInvite("guide-a", code.toUpperCase(), "secret"), true);
  assert.equal(verifyInvite("guide-b", code, "secret"), false);
  for (const bad of [null, undefined, "", "577", code.slice(1)]) assert.equal(verifyInvite("guide-a", bad, "secret"), false);
  assert.equal(verifyInvite("guide-a", code, null), false);
});

test("les liens sans code déjà envoyés en DM s'ouvrent dans Instagram, et seulement là", () => {
  assert.equal(openedFromInstagram("Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 Instagram 361.0.0.35.82"), true);
  for (const ua of ["Mozilla/5.0 (iPhone) Version/18.0 Safari/604.1", "Mozilla/5.0 [LinkedInApp]", "Googlebot/2.1", "", null]) assert.equal(openedFromInstagram(ua), false);
});

test("la page, l'image et l'envoi de l'email vérifient le code du lien", () => {
  for (const p of ["app/ressources/[slug]/page.tsx", "app/ressources/[slug]/partage/route.tsx", "app/ressources/actions.ts", "app/g/[code]/route.ts"]) assert.match(read(p), /verifyInvite\(slug/, p);
});

test("aucune page publique ne mène à un guide ni n'en promet un gratuit", () => {
  for (const p of ["app/page.tsx", "app/bio/page.tsx", "app/sitemap.ts", "app/diagnostic/page.tsx", "app/diagnostic/DiagnosticQuiz.tsx", "components/outils/OutilsView.tsx", "app/carrieres/page.tsx", "app/ressources/page.tsx", "lib/seo-entity.ts", "lib/diagnostic.ts", "public/llms.txt"]) {
    assert.doesNotMatch(read(p), /\/ressources\/|\/g\/|guides? gratuit|getAllLeadMagnets/i, p);
  }
});

test("les textes qui font écrire Claude ne mettent jamais un guide hors du DM", () => {
  for (const p of ["lib/written-content.ts", "lib/youtube-studio.ts", "lib/content-library.ts", "lib/content-vocabulary.ts", "lib/ai-agents.ts", "lib/staff-templates.ts", "lib/source-links.ts"]) {
    assert.doesNotMatch(read(p), /ep-coaching\.vercel\.app\/(s\/linkedin\/)?ressources\/|le guide gratuit|un guide gratuit/i, p);
  }
});
