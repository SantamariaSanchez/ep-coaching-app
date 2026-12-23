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
