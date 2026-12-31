import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildSpokenIndex, packSpokenIndex, saidLevel, spokenWords, unpackSpokenIndex, unsaidWords } from "../spoken-index";
import { saidReport, unsaidWordsNote } from "../spoken-index-server";

test("une expression dite, rare ou jamais dite se distingue", () => {
  const index = unpackSpokenIndex(packSpokenIndex(buildSpokenIndex(["je suis fatigué, tu es fatiguée, on est fatigués", "la dalle, vraiment"])));
  assert.equal(saidLevel(index, "tu es fatigué"), "souvent");
  assert.equal(saidLevel(index, "la dalle"), "rare");
  assert.equal(saidLevel(index, "pas de jus"), "jamais");
  assert.equal(saidLevel(index, ""), "jamais");
});

test("le fichier livré répond comme les transcriptions", () => {
  const index = unpackSpokenIndex(readFileSync(join(process.cwd(), "assets/tournures.bin")));
  assert.ok(index.transcriptions >= 3000 && index.words > 3_000_000);
  for (const e of ["pas de jus", "plus de jus", "il pleut à torrent", "tu crèves la dalle"]) assert.equal(saidLevel(index, e), "jamais", e);
  for (const e of ["pas", "pas d'énergie", "t'es fatigué", "la flemme", "prendre du muscle", "perdre du gras", "en fait"]) assert.equal(saidLevel(index, e), "souvent", e);
});

test("un mot inventé est signalé, un mot de la source ou un lien non", () => {
  const index = buildSpokenIndex(["je vais à la salle", "ta séance est finie"]);
  assert.deepEqual(unsaidWords(index, "Tu vas à la salle avec ton frouchtava."), ["avec", "frouchtava"]);
  assert.deepEqual(unsaidWords(index, "Ta salle, frouchtava. https://exemple.fr/truc", "le frouchtava"), []);
  assert.deepEqual(spokenWords("T’as l’œil"), ["t", "as", "l", "oeil"]);
});

test("les remarques se lisent, et un texte ordinaire n'en a aucune", async () => {
  assert.match((await unsaidWordsNote("Ton programme est frouchtava."))!, /frouchtava/);
  assert.equal(await unsaidWordsNote("En fait, quand tu commences la salle, t'es fatigué et t'as pas d'énergie."), null);
  assert.equal(await unsaidWordsNote(""), null);
  assert.match(await saidReport(["pas de jus"]), /« pas de jus » : JAMAIS DIT/);
});
