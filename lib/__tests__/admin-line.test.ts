import { test } from "node:test";
import assert from "node:assert/strict";
import { adminLine } from "../admin-line";

test("un nom d'inscription ne glisse jamais un faux lien dans un email au fondateur", () => {
  assert.equal(adminLine('<strong><a href="https://faux.fr">Clique</a></strong>'), '<strong>&lt;a href="https://faux.fr">Clique</a></strong>');
  assert.equal(adminLine("<img src=x onerror=alert(1)>"), "&lt;img src=x onerror=alert(1)>");
  assert.ok(adminLine('<a href="https://ep-coaching.vercel.app.faux.fr/x">x</a>').startsWith("&lt;a"));
  const ours = '<a href="https://ep-coaching.vercel.app/dashboard/coach/admin/equipe" style="color:#E01E1E">Ouvrir</a>';
  assert.equal(adminLine(ours), ours);
  assert.equal(adminLine("Rôle &amp; <strong>Léa</strong>"), "Rôle &amp; <strong>Léa</strong>");
});
