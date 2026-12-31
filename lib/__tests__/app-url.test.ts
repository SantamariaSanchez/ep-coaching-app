import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { APP_URL, FIRST_APP_URL, cleanAppUrl, hostRedirects } from "@/lib/app-url";

test("sans réglage, ou avec un réglage mal écrit, l'adresse d'origine sert", () => {
  for (const raw of [undefined, "", "  ", "epcoaching.app", "http://epcoaching.app", "n'importe quoi"]) {
    assert.equal(cleanAppUrl(raw), FIRST_APP_URL);
  }
  assert.equal(cleanAppUrl(" https://epcoaching.app/ "), "https://epcoaching.app");
});

// Next compare la page demandée à « source » : même expression, avec l'ancre.
const pageRe = () => new RegExp(`^${hostRedirects()[0].source.replace("/:path(", "/(")}$`);

test("avec un nom de domaine, les 2 anciennes adresses renvoient à la nouvelle", () => {
  const r = hostRedirects("https://epcoaching.app");
  assert.deepEqual(r.map((x) => x.has[0].value), ["ep-coaching\\.vercel\\.app", "ep-coaching-ep-coaching\\.vercel\\.app"]);
  assert.ok(r.every((x) => x.destination === "https://epcoaching.app/:path" && x.permanent));
});

test("sans nom de domaine, seule l'adresse en double est renvoyée", () => {
  const r = hostRedirects(FIRST_APP_URL);
  assert.deepEqual(r.map((x) => x.has[0].value), ["ep-coaching-ep-coaching\\.vercel\\.app"]);
  assert.equal(r[0].destination, `${FIRST_APP_URL}/:path`);
});

test("toutes les pages sont renvoyées, jamais un appel de machine ni un fichier", () => {
  for (const p of ["/", "/reponses/debuter-la-muscu", "/s/linkedin/auth/client", "/g/577-abc", "/apiculture", "/dashboard/client"]) {
    assert.ok(pageRe().test(p), p);
  }
  for (const p of ["/api/mcp", "/api", "/.well-known/assetlinks.json", "/_next/static/a", "/sw.js", "/manifest.json", "/brand/logo.png"]) {
    assert.ok(!pageRe().test(p), p);
  }
  assert.equal(hostRedirects()[0].missing[0].key, "next-action");
});

test("aucun fichier n'écrit l'adresse à la main", () => {
  const bad: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== "__tests__" && e.name !== "node_modules") walk(p); continue; }
      if (!/\.tsx?$/.test(e.name) || p === join("lib", "app-url.ts")) continue;
      readFileSync(p, "utf8").split("\n").forEach((l, i) => {
        if (l.trim().startsWith("//") || l.trim().startsWith("*")) return;
        if (l.includes("https://ep-coaching.vercel.app") || l.includes("process.env.NEXT_PUBLIC_APP_URL")) bad.push(`${p}:${i + 1}`);
      });
    }
  };
  for (const d of ["app", "lib", "components", "utils"]) walk(d);
  assert.deepEqual(bad, []);
  assert.ok(APP_URL.startsWith("https://"));
});
