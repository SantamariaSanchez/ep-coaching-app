import test from "node:test";
import assert from "node:assert/strict";
import { toPubMedQuery } from "../pubmed-query";

test("une question en français devient une recherche en anglais", () => {
  assert.equal(toPubMedQuery("créatine"), "creatine supplementation");
  assert.equal(toPubMedQuery("Sommeil et faim"), "sleep appetite");
  assert.equal(toPubMedQuery("perte de gras chez les femmes"), "fat loss women");
  assert.equal(toPubMedQuery("échauffement"), "warm-up");
  assert.equal(toPubMedQuery("temps de repos"), "rest interval resistance training");
});

test("un mot anglais ou un nom reste tel quel", () => {
  assert.equal(toPubMedQuery("leucine threshold"), "leucine threshold");
  assert.equal(toPubMedQuery("Schoenfeld"), "schoenfeld");
});
