import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// « Sujet : la promesse » : la promesse passe à la ligne, en plus petit. Sans
// cette règle, les 2 parties se collaient (« la salleLe guide »), vu le 26/12/2026.
test("le titre d'un guide en 2 parties passe à la ligne", () => {
  const css = readFileSync("app/ressources/guide.css", "utf8");
  assert.match(css, /\.gd h1 > span \{[^}]*display: block/);
});
