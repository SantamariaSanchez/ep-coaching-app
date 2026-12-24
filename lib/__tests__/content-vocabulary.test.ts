import test from "node:test";
import assert from "node:assert/strict";
import { checkVocabulary, usesVous, SCRIPT_VOICE_NOTES, VOCABULARY_PROMPT_BLOCK, DICTIONARY_HOOKS } from "../content-vocabulary";

test("vocabulaire : adhésion, Road map, jamais de chapitre ni de timecode", () => {
  const found = (txt: string) => checkVocabulary(txt).map((i) => i.found.toLowerCase());
  assert.ok(found("Ton adhérence au plan").includes("adhérence"));
  assert.ok(found("Ta Trajectoire commence lundi").includes("trajectoire"));
  assert.ok(found("[CHAPITRE 2 : le déficit]").length > 0);
  assert.ok(found("Ajoute des timecodes dans la description").includes("timecodes"));
  assert.deepEqual(found("Ton adhésion au plan et ta Road map décident."), []);
});

test("vocabulaire : les mots bannis du dictionnaire sont signalés", () => {
  const found = checkVocabulary("Une accroche, un palier, ton framework et un lead magnet").map((i) => i.found.toLowerCase());
  for (const w of ["accroche", "palier", "framework", "lead magnet"]) assert.ok(found.includes(w), w);
});

test("vocabulaire : tutoiement et blocs de prompt sans chapitre ni scène inventée", () => {
  assert.equal(usesVous("Vous allez voir"), true);
  assert.equal(usesVous("Tu vas voir"), false);
  assert.equal(usesVous("Si un rendez-vous te bouscule, tu décales"), false);
  assert.equal(usesVous("Ton rendez-vous, vous le décalez"), true);
  assert.match(SCRIPT_VOICE_NOTES, /AUCUN chapitre/);
  assert.match(VOCABULARY_PROMPT_BLOCK, /adhérence/);
  assert.ok(DICTIONARY_HOOKS.every((h) => !/[—–]/.test(h)));
});

test("bibliothèque du Studio : hooks et prompts sans mot banni, sans tiret, sans chapitre", async () => {
  const { HOOK_BANK, CONTENT_PROMPTS } = await import("../content-library");
  // Les hooks et prompts peuvent citer un mot banni pour l'interdire (ex. « jamais de chapitres »).
  const hooks = HOOK_BANK.map((h) => h.text);
  for (const t of hooks) {
    assert.deepEqual(checkVocabulary(t), [], t);
    assert.ok(!/[—–]/.test(t), t);
  }
  for (const p of CONTENT_PROMPTS) assert.ok(!/[—–]/.test(p.prompt), p.title);
  const categories = new Set(HOOK_BANK.map((h) => h.category));
  for (const c of ["Calcul", "Vrai ou faux", "Mythe démonté", "Titre YouTube"]) assert.ok(categories.has(c), c);
});

test("bibliothèque du Studio : prompts « outil comme moyen » et hooks testés", async () => {
  const { CONTENT_PROMPTS } = await import("../content-library");
  const byTitle = (t: string) => CONTENT_PROMPTS.find((p) => p.title === t)?.prompt ?? "";
  assert.match(byTitle("Montrer mon outil sans parler de l'outil (4 formats)"), /avant 20 secondes/);
  assert.match(byTitle("Montrer mon outil sans parler de l'outil (4 formats)"), /jamais dans le texte/);
  assert.match(byTitle("Tester 10 hooks sur un format qui marche"), /3 premières secondes/);
  assert.match(byTitle("Surfer sur une actualité"), /à vérifier/);
});

test("bibliothèque du Studio : revue hebdomadaire et matrice sans rien inventer (C58)", async () => {
  const { CONTENT_PROMPTS } = await import("../content-library");
  const byTitle = (n: string) => CONTENT_PROMPTS.find((p) => p.title === n)?.prompt ?? "";
  assert.match(byTitle("Revue hebdomadaire courte des tests de contenu"), /visibilité/);
  assert.match(byTitle("Revue hebdomadaire courte des tests de contenu"), /Ne conclus rien sur une seule publication/);
  assert.match(byTitle("Matrice sujet, angle, format et appel à l'action"), /aucun témoignage ni aucun résultat inventé/);
});

test("règles d'écriture : rétention d'un reel (relance, liste annoncée, précision, une seule action à la fin)", () => {
  assert.match(VOCABULARY_PROMPT_BLOCK, /4 à 7 secondes/);
  assert.match(VOCABULARY_PROMPT_BLOCK, /annonce son nombre/);
  assert.match(VOCABULARY_PROMPT_BLOCK, /situation exacte/);
  // 23/12 : objectif abonnés, « abonne-toi » passe dans la phrase du guide (avant : interdit en fin de reel).
  assert.match(VOCABULARY_PROMPT_BLOCK, /abonne-toi, commente \[numéro\]/);
  assert.match(VOCABULARY_PROMPT_BLOCK, /aucune phrase signature recopiée/);
  assert.doesNotMatch(VOCABULARY_PROMPT_BLOCK, /Voilà, ce soir tu te couches moins bête/);
});

test("règles d'écriture : exemple, geste applicable et longueur de phrases variée", () => {
  assert.match(VOCABULARY_PROMPT_BLOCK, /appliquer au moins un geste/);
  assert.match(VOCABULARY_PROMPT_BLOCK, /phrase longue qui explique et une phrase courte/);
});

test("shorts viraux : transition qui casse le rythme signalée, ICP et règles dans le prompt", () => {
  const found = checkVocabulary("Je vais te montrer. C'est parti ! Sans plus attendre").map((i) => i.found.toLowerCase());
  assert.ok(found.includes("c'est parti"));
  assert.ok(found.includes("sans plus attendre"));
  assert.deepEqual(checkVocabulary("Du coup j'ai pris le poulet"), []);
  assert.match(VOCABULARY_PROMPT_BLOCK, /CLIENTE IDÉALE/);
  assert.match(VOCABULARY_PROMPT_BLOCK, /annonce ce qu'elle verra à la fin/);
  assert.match(VOCABULARY_PROMPT_BLOCK, /fait débat/);
});

test("YouTube : critères d'acceptation, hook qui lève le doute, miniatures testées dans le fil", async () => {
  const yt = await import("../youtube-studio");
  assert.match(SCRIPT_VOICE_NOTES, /tout ce qui doit être vrai à la fin/);
  const ids = yt.PUBLISH_CHECKLIST.map((c) => c.id);
  for (const id of ["packaging_avant", "criteres_acceptation", "commentaires_positifs"]) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(yt.FEED_CHECKS.length, 7);
  assert.ok(yt.thumbnailIdeas({ title: "Ton ventre ne part pas" }).rules.some((r) => r.includes("faux fil")));
});

test("prise de parole : on ne s'excuse pas avant de parler, mais un personnage peut le dire", () => {
  const excuse = (t: string) => checkVocabulary(t).some((i) => i.why.startsWith("Tu t'excuses"));
  assert.ok(excuse("Petite vidéo rapide sur les protéines"));
  assert.ok(excuse("Désolé pour la lumière"));
  assert.ok(excuse("Je sais pas si ça va t'aider"));
  assert.ok(!excuse("Elle te dit : « Désolée, je crois qu'il est un peu sec. »"));
  assert.ok(!excuse("Tu sais pas si c'est du gras ou de l'eau"));
});

test("prompt du Studio : problème d'abord, miroir, phrase à retenir, déroulé d'une partie YouTube", () => {
  for (const re of [/Le problème avant la solution/, /Le miroir/, /La phrase à retenir : dix mots/]) assert.match(VOCABULARY_PROMPT_BLOCK, re);
  assert.match(SCRIPT_VOICE_NOTES, /l'erreur la plus commune/);
});

test("les structures des vraies vidéos arrivent dans la règle d'écriture", () => {
  const source = VOCABULARY_PROMPT_BLOCK;
  for (const s of ["au lieu de X, dis Y", "un petit twist", "quoi répondre mot pour mot"]) assert.ok(source.includes(s), s);
});

test("on parle à une femme : le masculin est signalé, le féminin passe", () => {
  assert.equal(checkVocabulary("Quand t'es vraiment fatigué le soir").some((i) => i.why === "Parlé au masculin"), true);
  assert.equal(checkVocabulary("Quand t'es vraiment fatiguée, tu te sens perdue").some((i) => i.why === "Parlé au masculin"), false);
});
