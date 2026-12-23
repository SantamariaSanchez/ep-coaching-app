import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmWording } from "../confirm-label";

test("le bouton reprend le verbe de la question", () => {
  assert.deepEqual(confirmWording("Supprimer ce post ?"), { confirm: "Supprimer", cancel: "Annuler", danger: true });
  assert.deepEqual(confirmWording("Rouvrir cette séance ? Tes sets restent."), { confirm: "Rouvrir", cancel: "Annuler", danger: false });
});

test("remplacer un brouillon se confirme par Continuer, sans rouge", () => {
  assert.deepEqual(confirmWording("Charger « Full body » remplace les séances en cours. Continuer ?"), { confirm: "Continuer", cancel: "Annuler", danger: false });
});

test("annuler ne se retrouve jamais en face d'un second Annuler", () => {
  const w = confirmWording("Annuler cette séance ? Rien ne sera enregistré.");
  assert.notEqual(w.confirm, w.cancel);
  assert.equal(w.cancel, "Revenir");
});

test("sans verbe reconnu, libellé neutre", () => {
  assert.equal(confirmWording("Tu es sûre ?").confirm, "Confirmer");
  assert.equal(confirmWording("Delete this photo?").confirm, "Confirmer");
});
