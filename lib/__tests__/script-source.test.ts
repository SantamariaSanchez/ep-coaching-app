import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findAiTics } from "../ai-tics";
import { cleanSource, hasRealSource, isNotionPage, isSmallEdit, longestCopy, ownSentences, sharedPhrases, sourceReference, sourceRefusal, swappedQuotes } from "../script-source";

// Textes écrits pour le test : le dépôt est public, aucune vraie transcription ici.
const url = "https://app.notion.com/p/43e7c035d8f0000000000000000000aa";
const passages = [
  "La majorité des gens qui ouvrent jamais leur boutique, c'est à cause de cinq ou six personnes autour d'eux, et ces gens-là pensent même pas à toi.",
  "Alors tu vas prendre une feuille, tu vas écrire leurs prénoms, et tu vas regarder combien de fois ils t'ont vraiment aidé cette année.",
];
const source = { url, creator: "@quelquun", passages };
const real = "La majorité des filles qui osent pas s'inscrire à la salle, c'est à cause de 5 ou 6 personnes autour d'elles. Et ces gens-là pensent même pas à toi quand ils mangent le soir. Donc prends une feuille, écris leurs prénoms, et regarde combien de fois ils t'ont vraiment aidé.";
const unrelated = "Le gras du ventre part en dernier chez beaucoup de femmes. Tu te regardes dans la glace et tu vois rien bouger, alors que ton jean flotte déjà un peu à la taille.";

test("un texte parti de son passage est accepté, même quand les nombres passent en chiffres", () => {
  assert.equal(sourceRefusal("reel", source, real), null);
});

test("un script sans source, avec Claude pour source ou sans rapport avec elle est refusé", () => {
  assert.match(sourceRefusal("reel", null, real) ?? "", /d'où il vient/);
  assert.match(sourceRefusal("youtube", { ...source, creator: "Claude" }, real) ?? "", /jamais Claude/);
  assert.match(sourceRefusal("reel", { ...source, url: "https://instagram.com/reel/abc" }, real) ?? "", /fiche Notion/);
  assert.match(sourceRefusal("reel", { ...source, passages: ["Une petite phrase."] }, real) ?? "", /passages au moins/);
  assert.match(sourceRefusal("reel", source, unrelated) ?? "", /presque pas de sa source/);
});

test("recopier la vidéo d'un autre est refusé", () => {
  assert.match(sourceRefusal("reel", source, passages.join(" ")) ?? "", /recopiés d'affilée/);
  assert.ok(longestCopy(passages, real).split(" ").length < 20);
});

test("un post LinkedIn demande aussi sa source, une fiche sans texte non", () => {
  assert.match(sourceRefusal("linkedin", null, real) ?? "", /d'où il vient/);
  assert.equal(sourceRefusal("reel", null, null), null);
});

test("des synonymes à la place des mots du créateur sont refusés", () => {
  const p = ["Quel que soit le métier que tu vas choisir, il y aura des complications, et tu laisses jamais assez de temps pour maîtriser celui que t'as commencé.", "À la fin du mois t'as rien maîtrisé, t'es bon nulle part, alors fais la même chose pendant 30 jours."];
  const exact = "Quel que soit le régime que tu vas choisir, il y aura des complications, et tu laisses jamais assez de temps pour maîtriser celui que t'as commencé. À la fin du mois t'as rien maîtrisé, t'es bonne nulle part, alors fais la même chose pendant 30 jours.";
  const synonyms = "Prends n'importe quel régime, t'auras des galères, et tu laisses jamais assez de temps à celui que t'as démarré. Au bout du mois tu sais rien faire, alors fais la même chose pendant 30 jours.";
  assert.equal(sourceRefusal("reel", { ...source, passages: p }, exact), null);
  assert.match(sourceRefusal("reel", { ...source, passages: p }, synonyms) ?? "", /synonymes/);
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

test("les petits mots partagés par tout le monde ne comptent pas", () => {
  assert.deepEqual(sharedPhrases(["il y a et c'est ça que tu as"], "il y a et c'est ça que tu as"), []);
});

test("la source rangée se relit, et le suivi des leads n'est pas perdu", () => {
  const ref = sourceReference(source, "Claude lead_magnets:131 guide");
  assert.ok(hasRealSource(ref));
  assert.match(ref, /lead_magnets:131/);
  assert.match(ref, /cinq ou six/);
  assert.equal(hasRealSource("Claude"), false);
  assert.equal(hasRealSource(null), false);
  assert.ok(isNotionPage("https://www.notion.so/Titre-43e7c035-d8f0-0000-0000-0000000000aa"));
  assert.equal(isNotionPage("https://notion.so.pirate.com/43e7c035d8f0000000000000000000aa"), false);
});

test("une faute corrigée ne redemande pas la source, un texte réécrit si", () => {
  assert.ok(isSmallEdit(real, real.replace("le soir", "le midi")));
  assert.equal(isSmallEdit(real, unrelated), false);
  assert.equal(isSmallEdit(null, real), false);
});

test("une source mal formée ne casse rien", () => {
  assert.equal(cleanSource("x"), null);
  assert.deepEqual(cleanSource({ passages: [1, " a "] }), { url: "", creator: "", passages: ["a"] });
});

test("une source envoyée en texte (connecteur ouvert avant l'ajout du champ) se lit pareil", () => {
  const sent = { lien: url, createur: "@quelquun", passages };
  assert.deepEqual(cleanSource(JSON.stringify(sent)), cleanSource(sent));
  assert.equal(cleanSource("[1"), null);
  assert.equal(sourceRefusal("reel", cleanSource(JSON.stringify(sent)), "Un texte sans rapport.") === null, false);
});

test("le connecteur n'écrit plus « Claude » à la place de la source", () => {
  const code = readFileSync("lib/mcp-tools.ts", "utf8");
  assert.doesNotMatch(code, /source_reference: "Claude"/);
  assert.match(code, /sourceRefusal\(platform, source, content, /);
  assert.match(code, /titleOriginRefusal\(platform, title, origin\)/);
  assert.match(readFileSync("lib/mcp-tools-daily.ts", "utf8"), /patch\.source_reference = withTitleOrigin\(sourceReference\(/);
});

test("un reel écrit surtout par Claude est refusé avec ses phrases, une histoire vraie non", () => {
  const mine = [
    "Le matin tu ouvres ton placard et tu restes plantée devant sans savoir quoi mettre.",
    "Ta copine t'attend en bas depuis un quart d'heure et elle commence à klaxonner.",
    "Tu finis par garder ton vieux jogging gris avec le trou au genou.",
    "Dans la voiture personne parle, la radio passe une chanson que t'aimes pas.",
    "En arrivant vous cherchez une place pendant 10 minutes sous la pluie.",
    "Le vestiaire sent le chlore et y'a plus un seul casier de libre.",
    "Du coup tu poses ton sac par terre dans un coin, tant pis.",
    "Et quand tu lèves la tête, la séance a déjà commencé sans toi.",
    "Une dame au premier rang se retourne, te sourit et te montre un tapis bleu.",
    "Tu poses ta bouteille à côté, elle roule jusqu'au miroir du fond.",
    "Dehors il fait nuit et le parking se vide petit à petit.",
    "La prof met de la musique trop forte et compte à voix haute dans son micro.",
    "Tu regardes l'horloge accrochée au-dessus de la porte, il reste encore 40 minutes.",
    "Quelqu'un ouvre une fenêtre, un courant d'air froid traverse toute la pièce.",
  ].join(" ");
  const own = ownSentences(passages, `${real} ${mine}`);
  assert.equal(own.sentences.length, 14);
  assert.ok(own.share > 0.75);
  assert.match(sourceRefusal("reel", source, `${real} ${mine}`) ?? "", /viennent de toi[\s\S]*vieux jogging/);
  assert.equal(sourceRefusal("reel", source, `${real} ${mine}`, true), null);
  assert.equal(sourceRefusal("youtube", source, `${real} ${mine}`), null);
  assert.ok(ownSentences(passages, real).share < 0.35);
});

test("une 2e fiche du même créateur complète une transcription courte", () => {
  const two = { lien: url, lien_2: url.replace("aa", "bb"), createur: "@quelquun", passages };
  assert.equal(cleanSource(two)?.url2, two.lien_2);
  assert.equal(sourceRefusal("reel", cleanSource(two), real), null);
  assert.match(sourceReference(cleanSource(two)!, null), /bb/);
  assert.match(sourceRefusal("reel", cleanSource({ ...two, lien_2: "https://instagram.com/reel/abc" }), real) ?? "", /lien_2/);
});

test("un échange remonté dans l'autre ordre est signalé", () => {
  // La transcription donne souvent une version coupée puis la version entière.
  const heard = "Je tenais la caisse toute seule. Il me dit débrouille-toi avec les cartons, alors tu portes, tu portes. Tu rigoles, t'es sérieuse là ? Et voilà, le lendemain j'y étais encore.";
  assert.deepEqual(swappedQuotes(heard, "Y'a une fille, elle tient la caisse.\nOn lui dit : « Tu rigoles, t'es sérieuse ? » Et elle : « Alors tu portes, tu portes. »"), [["Tu rigoles, t'es sérieuse ?", "Alors tu portes, tu portes."]]);
  assert.deepEqual(swappedQuotes(heard, "Le soir.\nElle dit : « Alors tu portes, tu portes. » Et l'autre : « Tu rigoles, t'es sérieuse ? »"), []);
  assert.deepEqual(swappedQuotes(heard, "« Tu rigoles, t'es sérieuse ? »\nElle répond : « Alors tu portes, tu portes. »"), []);
  assert.deepEqual(swappedQuotes(heard, "Le soir.\n« J'ai jamais le temps. » « Tu rigoles, t'es sérieuse ? »"), []);
});
