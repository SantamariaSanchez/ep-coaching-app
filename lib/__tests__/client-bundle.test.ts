import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

// Un composant du navigateur ne doit jamais embarquer l'accès administrateur à
// la base. La clé ne part pas avec (Next ne l'expose pas), mais le code oui,
// et un jour une valeur pourrait suivre. Si ce test casse : importer le fichier
// « -shared » correspondant, ou un `import type`.

const ROOT = process.cwd();
const FORBIDDEN = "lib/supabase-admin.ts";
const strip = (s: string) => s.replace(/^\uFEFF/, "").replace(/^(\s|\/\/.*\n|\/\*[\s\S]*?\*\/)*/, "");
const files = new Map<string, string>();

function walk(dir: string) {
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) { if (e.name !== "__tests__") walk(p); }
    else if (/\.tsx?$/.test(e.name)) files.set(p, readFileSync(join(ROOT, p), "utf8"));
  }
}
["app", "components", "lib", "utils", "hooks"].filter((d) => existsSync(join(ROOT, d))).forEach(walk);

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? spec.slice(2) : spec.startsWith(".") ? normalize(join(dirname(from), spec)) : null;
  if (!base) return null;
  return [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((p) => files.has(p)) ?? null;
}

function deps(file: string): string[] {
  const src = files.get(file)!;
  const out: string[] = [];
  for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\s+(type\s+)?([^;"']*?)from\s*["']([^"']+)/g)) {
    if (m[1]) continue;
    const braces = m[2].match(/^\s*\{([^}]*)\}\s*$/);
    if (braces && braces[1].split(",").every((x) => !x.trim() || x.trim().startsWith("type "))) continue;
    const r = resolve(file, m[3]);
    if (r) out.push(r);
  }
  for (const m of src.matchAll(/import\(\s*["']([^"']+)/g)) {
    const r = resolve(file, m[1]);
    if (r) out.push(r);
  }
  return out;
}

test("aucun composant du navigateur n'embarque l'accès administrateur à la base", () => {
  const leaks: string[] = [];
  let clients = 0;
  for (const [file, src] of files) {
    if (!/^["']use client/.test(strip(src))) continue;
    clients++;
    const parent = new Map<string, string | null>([[file, null]]);
    const queue = [file];
    for (let x = queue.shift(); x; x = queue.shift()) {
      if (x === FORBIDDEN) {
        const path: string[] = [];
        for (let y: string | null = x; y; y = parent.get(y) ?? null) path.unshift(y);
        leaks.push(path.join(" > "));
        break;
      }
      for (const d of deps(x)) {
        if (parent.has(d) || /^["']use server/.test(strip(files.get(d)!))) continue;
        parent.set(d, x);
        queue.push(d);
      }
    }
  }
  assert.ok(clients > 100, "le parcours des fichiers ne trouve plus les composants");
  assert.deepEqual(leaks, []);
});
