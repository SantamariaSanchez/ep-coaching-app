import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isRitualLine, MONEY_RULE, REEL_RITUALS, REEL_SERIES, REEL_SERIES_RULE, reelSeriesOf, reelSeriesRefusal } from "../reel-series";
import { stampRefusal } from "../script-repetition";
import { groupLabel, groupOf } from "../content-themes";
import { reelFollowLine } from "../reel-caption";
import { reelTitleSubjectRefusal } from "../reel-title";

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
  assert.match(REEL_SERIES_RULE, /L'ordre du reel est celui de sa transcription/);
  assert.doesNotMatch(REEL_SERIES_RULE, /—/);
});

test("la première phrase d'un rendez-vous peut revenir d'un reel à l'autre, le reste non", () => {
  assert.ok(isRitualLine("Je te traduis ce que dit vraiment une salle de sport"));
  assert.equal(isRitualLine("Je te dis ce que je pense des salles"), false);
  for (const r of REEL_RITUALS) assert.ok(REEL_SERIES_RULE.includes(r.start));
  assert.ok(isRitualLine("Même question, 2 réponses. Une de ton coach, et une de ta meilleure pote."));
  assert.match(REEL_SERIES_RULE, /Un rendez-vous finit en ouvrant le suivant/);
  const line = "Je te traduis ce que dit vraiment une pub pour maigrir.";
  const glued = "Le poisson rouge regarde passer les trains bleus.";
  const others = [1, 2, 3, 4].map((n) => `${line} ${glued} Numéro ${n}.`);
  assert.equal(stampRefusal(line, others), null);
  assert.match(stampRefusal(`${line} ${glued}`, others) ?? "", /poisson rouge/);
});

test("un reel sur l'argent et le travail a sa place, sans promettre un gain", () => {
  assert.equal(reelSeriesRefusal("reel", "Argent et travail"), null);
  for (const t of ["Gagner de l'argent c'est une question de choix", "Les 2 moyens d'avoir de l'argent", "La peur de vendre", "Le problème des entrepreneurs"]) assert.equal(reelTitleSubjectRefusal(t), null, t);
  assert.ok(REEL_SERIES_RULE.includes(MONEY_RULE));
  assert.match(MONEY_RULE, /aucune promesse de gain/);
  assert.match(MONEY_RULE, /aucun conseil de placement/);
  // La salle sert de comparaison : la légende ne promet pas pour autant de perdre du gras.
  assert.match(reelFollowLine({ pillar: "Argent et travail", content: "C'est comme à la salle, une séance change rien." }), /si t'es d'accord/);
});
