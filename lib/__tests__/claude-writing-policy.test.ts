import test from "node:test";
import assert from "node:assert/strict";
import { ACCOUNT_PHRASE } from "../account-phrase";
import { claudeFormatRefusal, REAL_SOURCE_RULE, REEL_MIX_RULE, REEL_OPENING_RULE, REEL_RESULTS_RULE, REEL_STAKES_RULE, REEL_VALUES_RULE, REEL_VOICE_RULE, WRITE_FROM_MEMORY_RULE, parseTrialHooks, staleTrialHooksRefusal } from "../claude-writing-policy";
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
  assert.match(REAL_SOURCE_RULE, /vient des transcriptions de Notion, les phrases sont à Emmanuel/);
  assert.match(REAL_SOURCE_RULE, /reels d'Emmanuel ne servent pas de modèle/);
});

// 30/12/2026 : un Claude qui peut ouvrir Notion y lit sa mémoire, il ne reçoit plus 8 blocs de règles.
test("les outils d'écriture envoient à la mémoire de Notion, sans mur de règles", () => {
  for (const re of [/CERVEAU CLAUDE/, /Mémoire/, /en entier/, /les phrases sont à toi/, /Aucun client, vécu ni chiffre inventé/, /vient du Mastermind/]) assert.match(WRITE_FROM_MEMORY_RULE, re);
  for (const [file, name] of [["mcp-tools.ts", "ajouter_script"], ["mcp-tools-daily.ts", "modifier_script"]]) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const line = src.split(`name: "${name}"`)[1]?.split("inputSchema")[0] ?? "";
    assert.match(line, /WRITE_FROM_MEMORY_RULE \+ " " \+ SCRIPT_SOURCE_RULE/, name);
    assert.match(line, /REEL_MIN_WORDS/, name);
    assert.doesNotMatch(line, /REEL_(RESULTS|MIX|VOICE|STAKES|OPENING|VALUES|SERIES)_RULE/, name);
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
  const total = [...part.matchAll(/(six|quatre|trois|deux|un) (?=où|racontées)/g)].reduce((a, m) => a + n[m[1]], 0);
  assert.equal(total, 10);
  assert.match(REEL_MIX_RULE, /encyclopédie/);
  // 30/12/2026 : la personne de sa bio (débute, doute de son corps, veut changer), le Mastermind pour les infos, jamais la vie d'un inconnu.
  assert.match(REEL_MIX_RULE, /18 ans ou plus, femme ou homme, qui débute ou recommence, qui doute de son corps/);
  assert.match(REEL_MIX_RULE, /vient du Mastermind/);
  assert.match(REEL_MIX_RULE, /ne raconte pas la vie d'un inconnu/);
  assert.match(REEL_OPENING_RULE, /5 à 18 mots/);
  assert.match(REEL_VALUES_RULE, /commencer mal/);
  // La phrase du compte est donnée mot pour mot, une seule fois.
  assert.equal(REEL_VALUES_RULE.split(ACCOUNT_PHRASE).length, 2);
  assert.match(REEL_VOICE_RULE, /mesurés sur 704 transcriptions/);
  assert.match(REEL_VOICE_RULE, /Regarde une scène et la personne en face/);
  assert.match(REEL_STAKES_RULE, /peut le perdre/);
  assert.match(REEL_STAKES_RULE, /dernier quart/);
});

// 25/12/2026 : Emmanuel, « les mots interdits ça sert à rien », « ton but c'est les
// résultats », « un bon créateur c'est de toujours se répéter ».
test("on écrit pour un résultat, avec des mécanismes, et ce qui revient est voulu", async () => {
  for (const re of [/reconnaisse Emmanuel tout de suite/, /qu'on commente/, /demande le guide/, /Ce qu'on m'a appris et que je n'ai pas encore essayé/, /Un bon créateur se répète/, /On ne change pas de sujet, d'angle ou de mots pour changer/]) assert.match(REEL_RESULTS_RULE, re);
  // Plus de liste d'interdits de style, ni de consigne de varier pour varier.
  for (const rule of [REEL_VOICE_RULE, REEL_OPENING_RULE]) assert.doesNotMatch(rule, /Interdit|Varie d'un reel à l'autre|Jamais deux/);
  const { REEL_SERIES_RULE } = await import("../reel-series");
  assert.doesNotMatch(REEL_SERIES_RULE, /jamais une phrase/);
  const { VOCABULARY_PROMPT_BLOCK } = await import("../content-vocabulary");
  assert.ok(VOCABULARY_PROMPT_BLOCK.includes(REEL_RESULTS_RULE));
  // Mesuré sur 308 vrais reels (25/12) : on finit sur la phrase la plus forte, la question va dans la légende.
  // Chaque reel a son guide : le 054 donné en exemple avait été recopié comme un code unique (29/12).
  assert.match(REEL_RESULTS_RULE, /le numéro de CE guide/);
  assert.doesNotMatch(REEL_RESULTS_RULE, /054/);
  assert.match(REEL_RESULTS_RULE, /7 vrais reels sur 10 finissent comme ça/);
  assert.match(VOCABULARY_PROMPT_BLOCK, /elle ouvre la légende, elle n'est pas dite/);
  assert.doesNotMatch(VOCABULARY_PROMPT_BLOCK, /Sinon une question facile/);
  assert.match(VOCABULARY_PROMPT_BLOCK, /« maigrir » \(3 fois\) se dit « perdre du gras »/);
  assert.doesNotMatch(VOCABULARY_PROMPT_BLOCK, /INTERDITS|trahissent une IA|Jamais le même moule/);
});
