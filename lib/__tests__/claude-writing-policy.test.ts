import test from "node:test";
import assert from "node:assert/strict";
import { claudeFormatRefusal, REAL_SOURCE_RULE, REEL_MIX_RULE, REEL_OPENING_RULE, REEL_STAKES_RULE, REEL_VALUES_RULE, REEL_VOICE_RULE, parseTrialHooks, staleTrialHooksRefusal } from "../claude-writing-policy";
import { readFileSync } from "node:fs";

test("reel et YouTube : face caméra seulement", () => {
  assert.equal(claudeFormatRefusal("reel", "face_cam"), null);
  assert.equal(claudeFormatRefusal("reel", null), null);
  assert.equal(claudeFormatRefusal("youtube", "face_cam"), null);
  assert.match(claudeFormatRefusal("reel", "tier_list") ?? "", /face caméra/);
  assert.match(claudeFormatRefusal("youtube", "broll_voix_off") ?? "", /face caméra/);
});

test("plus aucun carrousel ni format Instagram écrit", () => {
  assert.match(claudeFormatRefusal("linkedin", "carrousel") ?? "", /carrousel/);
  assert.match(claudeFormatRefusal("post_insta", "carrousel") ?? "", /arrêtés/);
  assert.match(claudeFormatRefusal("story_insta", "sequence_stories") ?? "", /arrêtés/);
  assert.match(claudeFormatRefusal("threads", "post_texte") ?? "", /arrêtés/);
});

test("LinkedIn reste en post texte", () => {
  assert.equal(claudeFormatRefusal("linkedin", "post_texte"), null);
  assert.equal(claudeFormatRefusal("linkedin", null), null);
});

test("un script part d'un autre créateur, jamais des reels d'Emmanuel", () => {
  const refusal = claudeFormatRefusal("reel", "tier_list") ?? "";
  assert.ok(refusal.includes(REAL_SOURCE_RULE));
  assert.match(REAL_SOURCE_RULE, /AUTRE créateur/);
  assert.match(REAL_SOURCE_RULE, /reels d'Emmanuel ne servent pas de modèle/);
});

test("les outils d'écriture portent la même règle de source et de répartition", () => {
  for (const [file, name] of [["mcp-tools.ts", "ajouter_script"], ["mcp-tools-daily.ts", "modifier_script"]]) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const line = src.split(`name: "${name}"`)[1]?.split("inputSchema")[0] ?? "";
    assert.match(line, /REAL_SOURCE_RULE/, name);
    assert.match(line, /REEL_MIX_RULE/, name);
    assert.match(line, /REEL_VOICE_RULE/, name);
    assert.match(line, /REEL_STAKES_RULE/, name);
    assert.doesNotMatch(line, /reels (spontanés )?d'Emmanuel sont bons/);
  }
});

test("un reel qui change de sujet apporte ses accroches d'essai", () => {
  assert.match(staleTrialHooksRefusal("reel", true, []) ?? "", /accroches_essai/);
  assert.equal(staleTrialHooksRefusal("reel", true, ["a", "b"]), null);
  assert.equal(staleTrialHooksRefusal("reel", false, []), null);
  assert.equal(staleTrialHooksRefusal("linkedin", true, []), null);
  assert.deepEqual(parseTrialHooks([" a ", "a", "", 3, "b"]), ["a", "b"]);
  assert.deepEqual(parseTrialHooks("a"), []);
});

test("la répartition des reels totalise dix et refuse l'anecdote sans enjeu", () => {
  const part = REEL_MIX_RULE.split("Sur dix reels :")[1].split(". Un sujet")[0];
  const n: Record<string, number> = { un: 1, deux: 2, trois: 3, quatre: 4, six: 6 };
  const total = [...part.matchAll(/(six|quatre|trois|deux|un) (?=où|histoires)/g)].reduce((a, m) => a + n[m[1]], 0);
  assert.equal(total, 10);
  assert.match(REEL_MIX_RULE, /encyclopédie/);
  assert.match(REEL_OPENING_RULE, /5 à 18 mots/);
  assert.match(REEL_VALUES_RULE, /commencer mal/);
  assert.match(REEL_VOICE_RULE, /Interdit : le détail mignon/);
  assert.match(REEL_STAKES_RULE, /peut le perdre/);
  assert.match(REEL_STAKES_RULE, /dernier quart/);
});
