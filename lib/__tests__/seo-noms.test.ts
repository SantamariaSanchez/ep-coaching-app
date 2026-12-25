import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { entityGraph, FOUNDER, SITE_URL } from "@/lib/seo-entity";
import { PUBLIC_PAGES } from "@/lib/public-pages";
import { appPayload, INDEXNOW_KEY, showcasePayload } from "@/lib/indexnow";

// Demande d'Emmanuel (25/12/2026) : on doit le trouver avec « Emmanuel Peccoux »
// et avec « Emmanuel Santamaria Sanchéz », avec une présentation propre. Le nom de
// l'entreprise (« Emmanuel Peccoux EI ») est au pied de page et dans la fiche
// d'À propos. Jamais de phrase qui explique les 2 noms.
const ROOT = join(__dirname, "..", "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

test("le nom public et le nom de l'entreprise sont lisibles, sans explication", () => {
  assert.match(read("app/page.tsx"), /FOUNDER\.legalName\} EI/);
  assert.match(read("components/public/PublicPage.tsx"), /FOUNDER\.legalName\} EI/);
  assert.match(read("app/a-propos/page.tsx"), /Emmanuel Peccoux EI/);
  for (const p of ["app/page.tsx", "app/a-propos/page.tsx", "app/coachs/page.tsx", "app/coach-sportif-annecy/page.tsx", "public/llms.txt"]) {
    const src = read(p);
    assert.match(src, /Emmanuel Santamaria Sanchéz/, p);
    assert.ok(!/sur (mes|ses) papiers|même personne|mon autre nom|sur les réseaux, c'est/i.test(src), p);
  }
});

test("une seule personne et une seule entreprise dans les données structurées", () => {
  const graph = entityGraph()["@graph"] as Record<string, unknown>[];
  const person = graph.find((n) => n["@type"] === "Person")!;
  const org = graph.find((n) => Array.isArray(n["@type"]))!;
  assert.ok((person.alternateName as string[]).includes("Emmanuel Peccoux"));
  assert.equal(org.legalName, "Emmanuel Peccoux");
  assert.deepEqual(org.founder, { "@id": person["@id"] });
  assert.ok(existsSync(join(ROOT, "public", FOUNDER.photo)));
});

test("llms.txt : la bonne cible, aucun prix, aucun guide", () => {
  const src = read("public/llms.txt");
  assert.match(src, /femmes de 18 ans et plus/);
  assert.ok(!/\d\s?(€|euros?)/i.test(src), "prix affiché");
  assert.ok(!/\/ressources|\/g\/|WNBF|athlète naturel|[–—]/i.test(src));
});

test("chaque page annoncée existe, avec une vraie date", () => {
  for (const { path, updated } of PUBLIC_PAGES) {
    assert.ok(existsSync(join(ROOT, "app", path === "/" ? "" : path.replace(/^\/reponses\/.+/, "/reponses/[slug]"), "page.tsx")), path);
    assert.match(updated, /^\d{4}-\d{2}-\d{2}$/, path);
  }
});

test("IndexNow : la clé est en ligne, et seules les pages changées depuis moins d'une semaine partent", () => {
  assert.equal(read(`public/${INDEXNOW_KEY}.txt`).trim(), INDEXNOW_KEY);
  const pages = [
    { path: "/", updated: "2026-12-26", changeFrequency: "weekly" as const, priority: 1 },
    { path: "/outils", updated: "2026-11-01", changeFrequency: "monthly" as const, priority: 0.7 },
  ];
  assert.deepEqual(appPayload("2026-12-27", pages)?.urlList, [SITE_URL]);
  assert.equal(appPayload("2027-02-01", pages), null);
  assert.equal(appPayload("2026-12-25", pages), null, "pas encore en ligne");
  const xml = `<urlset><url><loc>https://santamariasanchez.github.io/EPCoaching/a-propos/</loc><lastmod>2026-12-26</lastmod></url>
  <url><loc>https://santamariasanchez.github.io/EPCoaching/faq/</loc><lastmod>2026-10-01</lastmod></url>
  <url><loc>https://exemple.com/</loc><lastmod>2026-12-26</lastmod></url></urlset>`;
  assert.deepEqual(showcasePayload(xml, "2026-12-27")?.urlList, ["https://santamariasanchez.github.io/EPCoaching/a-propos/"]);
});
