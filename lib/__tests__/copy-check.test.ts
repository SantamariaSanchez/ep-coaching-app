import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCopyIndex, copyRefusal, copyReport, packCopyIndex, unpackCopyIndex } from "../copy-check";

// Texte écrit pour le test : le dépôt est public, aucune vraie transcription ici.
const said = "La majorité des gens qui ouvrent jamais leur boutique, c'est à cause de cinq ou six personnes autour d'eux, et ces gens-là pensent même pas à toi quand ils rentrent le soir.";
const index = unpackCopyIndex(packCopyIndex(buildCopyIndex([said])));

test("une phrase recopiée est retrouvée, même passée de « je » à « tu »", () => {
  const same = copyReport(index, said);
  assert.ok(same.share > 0.95);
  assert.match(copyRefusal(same) ?? "", /Refusé[\s\S]*Une transcription apprend/);
  const person = buildCopyIndex(["J'arrivais à la salle et je regardais mon téléphone entre mes séries pendant dix minutes."]);
  assert.ok(copyReport(person, "T'arrives à la salle et tu regardes ton téléphone entre tes séries pendant dix minutes.").longest >= 8);
});

test("la même idée avec ses propres phrases passe", () => {
  const own = copyReport(index, "Si t'oses pas t'inscrire à la salle, compte sur tes doigts les gens dont l'avis te fait peur. Moi je pense que t'arrives pas à 7. Et ce soir, chez eux, y'en a pas un qui parle de toi.");
  assert.equal(own.runs.length, 0);
  assert.equal(copyRefusal(own), null);
});

test("la phrase du compte se redit partout exprès", () => {
  const phrase = "T'as pas besoin d'attendre que tout soit parfait pour commencer.";
  const withPhrase = buildCopyIndex([phrase]);
  assert.equal(copyReport(withPhrase, `Demain t'y vas. ${phrase}`, [phrase]).longest, 0);
});

test("le fichier livré ne contient que des empreintes", () => {
  const file = readFileSync("assets/empreintes.bin");
  assert.ok(file.length > 500_000);
  assert.doesNotMatch(file.toString("latin1"), /musculation|protéine|séance/);
});
