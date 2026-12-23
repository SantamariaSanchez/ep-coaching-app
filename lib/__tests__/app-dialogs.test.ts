import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h, Fragment } from "react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { readOptions } from "../../components/ui/Select";
import { CONTENT_THEMES, themeOf } from "../content-themes";

const root = process.cwd();
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
});
const sources = [...files(join(root, "app")), ...files(join(root, "components"))].map((p) => ({
  p: p.slice(root.length + 1),
  code: readFileSync(p, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, ""),
}));

// Retours d'Emmanuel du 23/12/2026 : la fenêtre du navigateur (« ep-coaching.vercel.app
// indique... ») et la liste grise du téléphone n'ont rien à faire dans l'appli.
test("aucune fenêtre native du navigateur", () => {
  const bad = sources.filter((s) => s.p !== "components/ui/ConfirmDialogProvider.tsx" && /(^|[^.\w])(window\.)?(alert|prompt)\((?!\))|window\.confirm\(/m.test(s.code)).map((s) => s.p);
  assert.deepEqual(bad, []);
  const confirms = sources.filter((s) => /(^|[^.\w])confirm\(/m.test(s.code) && !/useConfirm\(|function confirm\(/.test(s.code)).map((s) => s.p);
  assert.deepEqual(confirms, []);
});

test("aucune liste déroulante native, sauf la grille au clavier", () => {
  assert.deepEqual(sources.filter((s) => /<select\b/.test(s.code)).map((s) => s.p), ["components/program-builder/SessionSheet.tsx"]);
});

test("Select lit options, groupes, fragments et textes composés", () => {
  const o = readOptions([h("option", { key: 1, value: "" }, "Tous"), h(Fragment, { key: 2 }, h("option", { value: 3 }, "Semaine ", 3)), false, h("optgroup", { key: 4, label: "Haut" }, h("option", { value: "p", disabled: true }, "Pecs"))]);
  assert.deepEqual(o.map((x) => [x.value, x.label, x.group, x.disabled]), [["", "Tous", null, false], ["3", "Semaine 3", null, false], ["p", "Pecs", "Haut", true]]);
});

test("les piliers écrits dans tous les sens se rangent en cinq thèmes", () => {
  assert.equal(CONTENT_THEMES.length, 5);
  const cases: Record<string, string> = {
    "Entraînement": "entrainement", entrainement: "entrainement", "Salle et confiance": "entrainement",
    alimentation: "alimentation", "Perte de gras": "alimentation", "Saison des fêtes": "alimentation", Nutrition: "alimentation",
    comprendre_pour_decider: "idees_recues", "Le mauvais principe démasqué": "idees_recues",
    "Regard sur soi": "mental", "Mindset et objectifs": "mental", ego_qui_bloque: "mental", le_apres: "mental", preuve_par_execution: "mental",
    Divertissement: "vie",
  };
  for (const [pillar, theme] of Object.entries(cases)) assert.equal(themeOf(pillar), theme, pillar);
  assert.equal(themeOf(null), null);
});
