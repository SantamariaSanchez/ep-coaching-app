import { test } from "node:test";
import assert from "node:assert/strict";
import { CREATOR_SWAPS, CREATOR_WORDS_MEASURE, creatorWordNotes } from "../creator-words";

test("un mot que les créateurs ne disent presque jamais est signalé avec celui qu'ils disent", () => {
  const notes = creatorWordNotes("Tu veux maigrir vite et t'as repris un régime.");
  assert.equal(notes.length, 2);
  assert.match(notes[0], /maigrir.*perdre du gras/);
  assert.match(notes[1], /régime.*diète/);
});

test("rien n'est signalé quand le texte emploie leurs mots", () => {
  assert.deepEqual(creatorWordNotes("Quand tu commences, tu veux perdre du gras et progresser sans te prendre la tête avec ta diète."), []);
  assert.deepEqual(creatorWordNotes(""), []);
  assert.deepEqual(creatorWordNotes(null), []);
});

test("un mot que la transcription d'origine emploie n'est pas signalé", () => {
  assert.deepEqual(creatorWordNotes("Elle a fait un régime pendant un an.", "j'ai fait un régime pendant un an"), []);
  assert.equal(creatorWordNotes("Elle a fait un régime pendant un an.", "j'ai mangé moins pendant un an").length, 1);
});

test("un reel sans aucun mot d'oral est signalé, un texte court non", () => {
  const flat = Array.from({ length: 230 }, () => "mot").join(" ");
  assert.match(creatorWordNotes(flat).join(" "), /Aucun mot d'oral/);
  assert.deepEqual(creatorWordNotes(`${flat} en fait`), []);
  assert.deepEqual(creatorWordNotes("mot ".repeat(50)), []);
});

test("chaque remplacement donne un compte mesuré et la mesure est datée", () => {
  for (const swap of CREATOR_SWAPS) {
    assert.ok(swap.said < 30, swap.label);
    assert.match(swap.instead, /«/, swap.label);
  }
  assert.equal(CREATOR_WORDS_MEASURE.transcriptions, 704);
});

test("une tournure jamais dite est signalée, sauf quand la transcription suivie la dit", () => {
  const notes = creatorWordNotes("Tes charges montent et ton geste est propre, mais t'as mal quelque part.");
  assert.equal(notes.length, 3);
  assert.match(notes.join(" "), /augmenter tes charges/);
  assert.equal(creatorWordNotes("Monte d'un cran.", "là tu montes d'un cran").length, 0);
  assert.equal(creatorWordNotes("Tu mets plus lourd avec une bonne technique.").length, 0);
});
