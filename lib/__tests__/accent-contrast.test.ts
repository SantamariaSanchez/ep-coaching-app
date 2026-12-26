import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// L'accent du thème sombre est un rose clair : du blanc dessus est illisible.
// Le texte posé sur l'accent passe par --ep-on-accent.

const root = join(__dirname, "..", "..");

function tsxFiles(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    return e.isDirectory() ? tsxFiles(path) : path.endsWith(".tsx") ? [path] : [];
  });
}

const files = [...tsxFiles("components"), ...tsxFiles("app")].map((path) => ({ path, code: readFileSync(join(root, path), "utf8") }));

test("aucun texte blanc en dur sur un fond accent", () => {
  const onAccent = /background: (?:[^,\n]*\? )?"var\(--ep-accent\)"[^,\n]*,\s*color: (?:[^,\n]*\? )?"(?:#fff(?:fff)?|white)"/i;
  assert.deepEqual(files.filter((f) => onAccent.test(f.code)).map((f) => f.path), []);
});

test("pas de dégradé de l'accent vers la couleur des traits", () => {
  assert.deepEqual(files.filter((f) => f.code.includes("from-(--ep-accent) to-(--ep-line)")).map((f) => f.path), []);
});

test("le questionnaire d'inscription suit le thème choisi", () => {
  const intake = files.find((f) => f.path.endsWith("ClientOnboardingIntake.tsx"));
  assert.ok(intake);
  assert.doesNotMatch(intake.code, /#[0-9a-f]{3,6}\b/i);
});

// Un bouton se lit dans toutes les couleurs : en sombre, le vert et l'orange
// portaient un texte blanc à 2,7 et 2,8 (vu le 26/12/2026). 4,5 au moins partout.
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("le texte d'un bouton se lit sur chaque couleur choisie", () => {
  const css = readFileSync(join(root, "app/globals.css"), "utf8");
  let seen = 0;
  for (const [, name, body] of css.matchAll(/(html[^{\n]*\[data-accent="\w+"\]) \{([^}]*)\}/g)) {
    const accent = body.match(/--ep-accent: (#[0-9a-f]{6})/i)?.[1];
    const on = body.match(/--ep-on-accent: (#[0-9a-f]{6})/i)?.[1];
    if (!accent || !on) continue;
    seen++;
    assert.ok(contrast(accent, on) >= 4.5, `${name} : ${contrast(accent, on).toFixed(2)}`);
  }
  assert.ok(seen >= 9, `${seen} couleurs lues`);
});
