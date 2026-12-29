import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findAiTics } from "../ai-tics";
import { cleanSource, hasRealSource, isNotionPage, isSmallEdit, SCRIPT_SOURCE_RULE, SOURCE_SCHEMA, sourceReference, sourceRefusal } from "../script-source";

const url = "https://app.notion.com/p/43e7c035d8f0000000000000000000aa";
const lesson = "Il dit la peur tout haut avant de donner la solution : je fais pareil avec la peur du regard des autres à la salle.";
const source = { url, creator: "@quelquun", lesson };
const text = "Le gras du ventre part en dernier chez beaucoup de gens. Tu te regardes dans la glace et tu vois rien changer, alors que ton jean flotte déjà un peu à la taille.";

test("un script dit la fiche lue et ce qu'elle lui a appris", () => {
  assert.equal(sourceRefusal("reel", source, text), null);
  assert.match(sourceRefusal("reel", null, text) ?? "", /ce qu'il a appris/);
  assert.match(sourceRefusal("linkedin", null, text) ?? "", /ce qu'il a appris/);
  assert.match(sourceRefusal("youtube", { ...source, creator: "Claude" }, text) ?? "", /jamais Claude/);
  assert.match(sourceRefusal("reel", { ...source, url: "https://instagram.com/reel/abc" }, text) ?? "", /fiche Notion/);
  assert.match(sourceRefusal("reel", { ...source, lesson: "Bonne idée." }, text) ?? "", /lecon/);
  assert.match(sourceRefusal("reel", { ...source, url3: "https://instagram.com/reel/abc" }, text) ?? "", /lien_3/);
  assert.equal(sourceRefusal("reel", null, null), null);
});

test("plus rien ne demande de recopier les phrases d'un créateur (Emmanuel, 29/12/2026)", () => {
  assert.equal("passages" in SOURCE_SCHEMA.properties, false);
  assert.match(SCRIPT_SOURCE_RULE, /entièrement à toi/);
  for (const file of ["lib/script-source.ts", "lib/claude-writing-policy.ts", "lib/content-vocabulary.ts", "lib/mcp-tools.ts", "lib/mcp-tools-daily.ts", "lib/reel-series.ts", "lib/ai-agents.ts", ".claude/skills/ecrire-un-reel/SKILL.md", ".claude/agents/scenariste.md", ".claude/agents/relecteur-oral.md"]) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /mots EXACTS|ses mots exacts, sa fin|jamais un synonyme|jamais (?:avec )?tes phrases|garde (?:ses|les) mots de la/, file);
  }
});

test("un mot que le créateur dit n'est plus refusé comme un tic, un lien en bio si", () => {
  const line = "L'erreur, c'est pas que t'es pas motivée, c'est que t'arrêtes.";
  assert.equal(findAiTics(line).length, 1);
  assert.equal(findAiTics(line, "L'erreur, c'est pas que tu es pas bon en vente, c'est que tu arrêtes.").length, 0);
  assert.equal(findAiTics("Clique sur le lien en bio.", "Clique sur le lien en bio.").length, 1);
});

test("les mots corrigés par Emmanuel passent avant ceux du créateur", () => {
  assert.match(findAiTics("Mange des féculents.", "Mange des féculents.")[0]?.why ?? "", /glucides/);
  assert.equal(findAiTics("T'as craqué hier.", "T'as craqué hier.").length, 1);
  assert.equal(findAiTics("Mange des glucides.").length, 0);
});

test("la source rangée se relit, et le suivi des leads n'est pas perdu", () => {
  const ref = sourceReference({ ...source, url2: url.replace("aa", "bb"), url3: url.replace("aa", "cc") }, "Claude lead_magnets:131 guide");
  assert.ok(hasRealSource(ref));
  assert.match(ref, /lead_magnets:131/);
  assert.match(ref, /bb\n.*cc\nAppris : Il dit la peur/);
  assert.equal(hasRealSource("Claude"), false);
  assert.equal(hasRealSource(null), false);
  assert.ok(isNotionPage("https://www.notion.so/Titre-43e7c035-d8f0-0000-0000-0000000000aa"));
  assert.equal(isNotionPage("https://notion.so.pirate.com/43e7c035d8f0000000000000000000aa"), false);
});

test("une faute corrigée ne redemande pas la source, un texte réécrit si", () => {
  assert.ok(isSmallEdit(text, text.replace("à la taille", "aux cuisses")));
  assert.equal(isSmallEdit(text, "Ta séance est finie, tu ranges tes poids et tu rentres manger avec les autres."), false);
  assert.equal(isSmallEdit(null, text), false);
});

test("une source mal formée ou envoyée en texte se lit sans casser", () => {
  const sent = { lien: url, createur: "@quelquun", lecon: lesson };
  assert.equal(cleanSource("x"), null);
  assert.equal(cleanSource("[1"), null);
  assert.deepEqual(cleanSource({ lecon: 3 }), { url: "", creator: "", lesson: "" });
  assert.deepEqual(cleanSource(JSON.stringify(sent)), source);
});

test("les 2 outils refusent un texte recopié", () => {
  assert.match(readFileSync("lib/mcp-tools.ts", "utf8"), /sourceRefusal\(platform, source, content\) \?\? await copiedTextRefusal\(content\)/);
  const daily = readFileSync("lib/mcp-tools-daily.ts", "utf8");
  assert.match(daily, /await copiedTextRefusal\(patch\.content\)/);
  assert.match(daily, /patch\.source_reference = withTitleOrigin\(sourceReference\(/);
});
