// Une nouvelle venue arrive du site rose : l'appli s'ouvre en clair et rose.
// Un choix déjà fait (sombre, autre couleur, ancienne clé) reste le sien.
import { test } from "node:test";
import assert from "node:assert/strict";
import { AMBIANCE_INIT_SCRIPT, DEFAULT_APPEARANCE, serializeAppearance } from "../theme-color";

function open(store: Record<string, string>) {
  const attrs: Record<string, string> = { "data-theme": "douce", "data-accent": "rose" };
  const html = { setAttribute: (k: string, v: string) => { attrs[k] = v; }, removeAttribute: (k: string) => { delete attrs[k]; } };
  const metas = [{ content: "", setAttribute(_: string, v: string) { this.content = v; } }];
  new Function("localStorage", "document", AMBIANCE_INIT_SCRIPT)({ getItem: (k: string) => store[k] ?? null }, { documentElement: html, querySelectorAll: () => metas });
  return { ...attrs, color: metas[0].content };
}

test("sans choix : clair et rose", () => {
  assert.equal(serializeAppearance(DEFAULT_APPEARANCE), "claire:rose");
  assert.deepEqual(open({}), { "data-theme": "douce", "data-accent": "rose", color: "#FDF5F6" });
});

test("un choix sombre reste sombre", () => {
  assert.deepEqual(open({ "ep-appearance": "sombre:violet" }), { "data-accent": "violet", color: "#06000D" });
  assert.deepEqual(open({ "ep-appearance": "sombre:rouge" }), { color: "#0D0000" });
  assert.deepEqual(open({ "ep-ambiance": "sombre" }), { color: "#0D0000" });
});

test("un choix clair garde sa couleur", () => {
  assert.deepEqual(open({ "ep-appearance": "claire:bleu" }), { "data-theme": "claire", "data-accent": "bleu", color: "#F4F6FA" });
  assert.deepEqual(open({ "ep-ambiance": "claire" }), { "data-theme": "claire", color: "#F7F3F2" });
});
