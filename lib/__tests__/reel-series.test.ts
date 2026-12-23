import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REEL_SERIES, REEL_SERIES_RULE, reelSeriesOf, reelSeriesRefusal } from "../reel-series";
import { groupLabel, groupOf } from "../content-themes";

test("un format se reconnaît par son identifiant ou son libellé", () => {
  for (const s of REEL_SERIES) {
    assert.equal(reelSeriesOf(s.id)?.id, s.id);
    assert.equal(reelSeriesOf(s.label)?.id, s.id);
    assert.equal(groupLabel(groupOf(s.label)), s.label);
  }
  assert.equal(reelSeriesOf("Nutrition"), null);
  assert.equal(groupOf("Nutrition"), "alimentation");
});

test("un reel sans format du compte est refusé, YouTube et LinkedIn restent libres", () => {
  assert.match(reelSeriesRefusal("reel", undefined)!, /Sous tes yeux/);
  assert.equal(reelSeriesRefusal("reel", "Histoire vraie"), null);
  assert.equal(reelSeriesRefusal("youtube", undefined), null);
  assert.equal(reelSeriesRefusal("linkedin", "expertise"), null);
});

test("la règle est donnée aux deux outils d'écriture et n'invente pas de cliente", () => {
  for (const f of ["lib/mcp-tools.ts", "lib/mcp-tools-daily.ts"]) assert.match(readFileSync(f, "utf8"), /REEL_MIX_RULE \+ " " \+ REEL_SERIES_RULE/);
  assert.match(REEL_SERIES_RULE, /Jamais présentée comme une vraie cliente/);
  assert.match(REEL_SERIES_RULE, /Pas de lien naturel, pas de guide/);
  assert.match(REEL_SERIES_RULE, /contexte.*curiosité.*contre-pied/);
  assert.doesNotMatch(REEL_SERIES_RULE, /—/);
});
