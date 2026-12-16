// Site public = coaching B2C pour débutantes (décision Notion du 15/12/2026,
// chantier « Refonte du site et VSL alignés sur la VMVA »). Ces pages ne
// doivent plus vendre l'appli aux coachs, promettre une réponse « à toute
// heure », afficher l'âge d'Emmanuel ni annoncer des lives/formations non
// vérifiés. Le CTA d'appel s'appelle « Audit Stratégique ».
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..", "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

const PUBLIC_FILES = [
  "app/page.tsx",
  "app/a-propos/page.tsx",
  "app/coachs/page.tsx",
  "app/diagnostic/DiagnosticQuiz.tsx",
  "components/public/PublicPage.tsx",
  "lib/seo-entity.ts",
];

const FORBIDDEN: [RegExp, string][] = [
  [/toute heure|24\s*\/\s*7/i, "promesse de disponibilité non cadrée"],
  [/\b17 ans\b|age:\s*17/, "âge d'Emmanuel (jamais mentionné publiquement)"],
  [/Pour les coachs|Tu es coach/, "acquisition coachs sur le site B2C"],
  [/Coach (Standard|Premium)|20 € par mois|200 € par mois/, "tarifs SaaS coachs"],
  [/audit offert|audit gratuit/i, "le CTA s'appelle « Audit Stratégique »"],
  [/formats de live/i, "lives non vérifiés"],
];

for (const file of PUBLIC_FILES) {
  test(`${file} reste B2C et sans promesse non vérifiée`, () => {
    const src = read(file);
    for (const [re, why] of FORBIDDEN) {
      assert.ok(!re.test(src), `${file} : ${why} (${re})`);
    }
  });
}

test("l'accueil propose l'Audit Stratégique via le lien suivi /s/app/audit (qui renvoie vers Calendly)", () => {
  const src = read("app/page.tsx");
  assert.match(src, /Audit Stratégique/);
  assert.match(src, /\/s\/app\/audit/);
  assert.ok(!/calendly\.com/.test(src), "lien Calendly direct : clic non compté");
});

test("/carrieres n'est plus indexée ni dans le sitemap", () => {
  assert.match(read("app/carrieres/page.tsx"), /index:\s*false/);
  assert.ok(!/\/carrieres/.test(read("app/sitemap.ts")));
});

// 15/12/2026 : même nom partout dans l'appli et les contenus générés
// (« Audit Stratégique », sans frais), plus jamais « audit … offert/gratuit ».
const CTA_FILES = [
  "app/auth/client/SignupFlow.tsx",
  "app/dashboard/client/abonnement/page.tsx",
  "components/ui/CoachOnlyGate.tsx",
  "lib/content-library.ts",
  "lib/youtube-studio.ts",
  "lib/saturated-themes.ts",
];
for (const file of CTA_FILES) {
  test(`${file} nomme l'appel « Audit Stratégique »`, () => {
    assert.ok(!/audit (strat[ée]gique )?(\()?(offert|gratuit)/i.test(read(file)), file);
  });
}
