import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { EN } from "../i18n-en";
import { MEMBER_QUESTIONS } from "../member-questions";
import { DAY_LABELS } from "../agenda-engine";

// Quelqu'un qui met l'appli en anglais ne doit jamais tomber sur une phrase en
// français : chaque texte passé à t("…") dans un écran membre a sa traduction.
const MEMBER = ["components/client", "components/nutrition", "components/tracking", "components/photos", "components/steps", "components/recipes", "components/agenda", "components/messaging", "components/diet-builder", "components/program-builder", "components/roadmap", "components/onboarding", "app/dashboard/client", "app/onboarding", "app/auth"];
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith(".tsx") ? [p] : [];
});
const dict = EN as Record<string, string>;

test("les écrans membre sont traduits en entier", () => {
  const missing: string[] = [];
  const files = [...MEMBER.flatMap(walk), ...readdirSync("components/ui").filter((n) => n.endsWith(".tsx")).map((n) => join("components/ui", n))];
  for (const f of files) {
    for (const m of readFileSync(f, "utf8").matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) {
      const key = JSON.parse(`"${m[1]}"`) as string;
      if (!(key in dict)) missing.push(`${f} : ${key}`);
    }
  }
  assert.deepEqual(missing, []);
});

// t(prise ? "Machine prise" : "Changer d'exercice") passait à côté du test au-dessus :
// 20 textes restaient en français (29/12/2026).
test("les textes choisis selon un cas sont traduits aussi", () => {
  const missing: string[] = [];
  const files = [...MEMBER, "components/science"].flatMap(walk).concat(readdirSync("components/ui").filter((n) => n.endsWith(".tsx")).map((n) => join("components/ui", n)));
  for (const f of files) {
    for (const m of readFileSync(f, "utf8").matchAll(/\bt\((?!")([^()\n]*\?[^()\n]*)\)/g)) {
      for (const q of m[1].matchAll(/[?:]\s*"((?:[^"\\]|\\.)*)"/g)) {
        const key = JSON.parse(`"${q[1]}"`) as string;
        if (/\p{L}{3}/u.test(key) && !(key in dict)) missing.push(`${f} : ${key}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("les jours et les réponses sont traduits", () => {
  const texts = [...DAY_LABELS.filter(Boolean), ...MEMBER_QUESTIONS.flatMap((q) => [q.q, q.short, q.a, q.him?.q, q.him?.a, q.link?.label].filter((x): x is string => !!x))];
  assert.deepEqual(texts.filter((x) => !(x in dict)), []);
});
