import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guideNumberTarget, guideSource, typedGuideNumber } from "../guide-number";

test("le numéro se lit comme elle l'écrit", () => {
  assert.equal(typedGuideNumber("577"), "577");
  assert.equal(typedGuideNumber(" n° 65 "), "065");
  assert.equal(typedGuideNumber("#1014"), "1014");
  assert.equal(typedGuideNumber("1 014"), "1014");
  for (const bad of ["", null, undefined, "guide", "57a", "12345", "../x"]) assert.equal(typedGuideNumber(bad), null);
});

test("un numéro ouvre le lien suivi de ce guide, le réseau est gardé", () => {
  assert.equal(guideNumberTarget("577"), "/g/577?src=instagram");
  assert.equal(guideNumberTarget("65", "tiktok"), "/g/065?src=tiktok");
  assert.equal(guideSource("https://evil.com"), "instagram");
});

test("autre chose qu'un numéro redonne la case, jamais une autre adresse", () => {
  assert.equal(guideNumberTarget("//evil.com"), "/ressources?numero=%2F%2Fevil.com");
  assert.equal(guideNumberTarget(""), "/ressources?numero=");
});

test("la case ne montre aucun titre de guide", () => {
  const src = readFileSync("components/public/GuideNumber.tsx", "utf8");
  assert.doesNotMatch(src, /lead-magnets|getAll|\.title/);
});
