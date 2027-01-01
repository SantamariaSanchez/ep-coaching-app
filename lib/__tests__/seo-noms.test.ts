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
  for (const p of ["app/page.tsx", "app/a-propos/page.tsx", "app/coach-sportif-annecy/page.tsx", "public/llms.txt"]) {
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
  assert.match(src, /femmes et les hommes de 18 ans et plus/);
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
  const xml = `<urlset><url><loc>https://coachingep.com/a-propos/</loc><lastmod>2026-12-26</lastmod></url>
  <url><loc>https://coachingep.com/faq/</loc><lastmod>2026-10-01</lastmod></url>
  <url><loc>https://exemple.com/</loc><lastmod>2026-12-26</lastmod></url></urlset>`;
  assert.deepEqual(showcasePayload(xml, "2026-12-27")?.urlList, ["https://coachingep.com/a-propos/"]);
});

// Checklist des transcriptions qui enseignent le référencement (25/12/2026) : un titre
// et une description par page, assez courts pour ne pas être coupés, et une seule
// page par recherche.
test("titres et descriptions : à la bonne taille, et jamais 2 pages sur la même recherche", () => {
  const seen = new Map<string, string>();
  for (const { path } of PUBLIC_PAGES.filter((x) => !x.path.startsWith("/reponses/"))) {
    const src = read(`app${path === "/" ? "" : path}/page.tsx`);
    const title = src.match(/const TITLE =\s*"([^"]+)"/)?.[1];
    const desc = src.match(/const DESCRIPTION =\s*"([^"]+)"/)?.[1];
    assert.ok(title && desc, path);
    assert.ok(title.length <= 62, `${path} : titre ${title.length}`);
    assert.ok(desc.length >= 80 && desc.length <= 160, `${path} : description ${desc.length}`);
    assert.ok(!seen.has(title), path);
    seen.set(title, path);
    assert.match(src + (path === "/support" ? "breadcrumbNode" : ""), path === "/" ? /entityGraph/ : /breadcrumbNode/, `${path} : fil d'ariane`);
  }
  assert.equal([...seen.keys()].filter((t) => t.includes(FOUNDER.name)).length, 1, "le nom d'Emmanuel n'est visé que par /a-propos");
});

test("aucune date sous un titre : elle n'aide personne", () => {
  for (const p of ["components/public/AnswerBlocks.tsx", "components/public/SatinPage.tsx", "components/public/PublicPage.tsx", "app/reponses/[slug]/page.tsx"]) {
    assert.doesNotMatch(read(p), /mis à jour le|relu le|publié le/i, p);
  }
  assert.doesNotMatch(read("components/legal/LegalPage.tsx"), /line=\{/);
});

test("l'adresse du site est la même partout, et l'ancienne n'est plus nulle part", async () => {
  const { SHOWCASE_URL } = await import("@/lib/seo-entity");
  const { SITE_VITRINE_URL } = await import("@/lib/nav-trail");
  const { YT_LINKS } = await import("@/lib/youtube-studio");
  assert.equal(SITE_VITRINE_URL, SHOWCASE_URL);
  assert.equal(`${YT_LINKS.site}/`, SHOWCASE_URL);
  for (const f of ["public/llms.txt", "lib/seo-entity.ts", "lib/nav-trail.ts", "lib/youtube-studio.ts", "app/api/newsletter/subscribe/route.ts"]) assert.ok(!/santamariasanchez\.github\.io/.test(read(f)), f);
});
