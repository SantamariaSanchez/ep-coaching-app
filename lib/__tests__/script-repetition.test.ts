import { test } from "node:test";
import assert from "node:assert/strict";
import { bodyRefusal, connectorRefusal, connectorStartShare, findStamps, officialToneRefusal, reportedSourceRefusal, rhythmRefusal, stampRefusal, strangerRefusal, wordsPerSentence } from "../script-repetition";

test("« ton corps » : une fois dans un reel, deux dans une vidéo longue", () => {
  assert.equal(bodyRefusal("reel", "Ton corps garde de l'eau après un repas salé."), null);
  assert.match(bodyRefusal("reel", "Ton corps s'adapte et ton corps change.")!, /2 fois/);
  assert.equal(bodyRefusal("youtube", "Ton corps s'adapte et ton corps change."), null);
  assert.match(bodyRefusal("youtube", "Ton corps. Ton corps. Le corps.")!, /maximum 2/);
  assert.equal(bodyRefusal("reel", "le haut du corps et le bas du corps"), null);
});

test("rythme : un texte haché est refusé, une phrase parlée passe", () => {
  const hache = "T'as mangé pareil. T'as fait tes séances. Et t'es là. Tu cherches. ".repeat(8);
  assert.match(rhythmRefusal("reel", hache)!, /haché/);
  const parle = "Parce que quand tu manges plus salé que d'habitude tu gardes de l'eau, donc ton poids monte et c'est normal. ".repeat(5);
  assert.equal(rhythmRefusal("reel", parle), null);
  assert.equal(rhythmRefusal("youtube", hache), null);
  assert.equal(rhythmRefusal("reel", "Court. Très court."), null);
  assert.equal(wordsPerSentence("un deux trois. quatre"), 2);
});

test("tampon : une phrase déjà dans trois autres scripts est refusée, le CTA du guide reste permis", () => {
  const others = Array(3).fill("Blabla. Voilà, ce soir tu te couches moins bête. Abonne-toi, commente 415 et je t'envoie le guide en privé.");
  assert.match(stampRefusal("Une info. Voilà, ce soir tu te couches moins bête.", others)!, /3 autres/);
  assert.equal(stampRefusal("Si tu te compares, abonne-toi, commente 866 et je t’envoie le guide en privé.", others), null);
  assert.equal(stampRefusal("Et ça te fait une petite anecdote à raconter.", others), null);
  assert.equal(findStamps("Voilà, ce soir tu te couches moins bête.", others.slice(1)).length, 0);
});

test("tampon : les petits mots de liaison (« parce qu'il y a ») ne sont pas des tampons", () => {
  const others = Array(5).fill("Tu payes plus parce qu'il y a une option.");
  assert.equal(stampRefusal("Et en fait non, parce qu'il y a cinquante-deux semaines.", others), null);
  const gym = Array.from({ length: 4 }, () => "Depuis que tu vas à la salle, tu fais 2 séances par semaine.");
  assert.equal(stampRefusal("Personne sait que tu vas à la salle.", gym), null);
});

test("tampon YouTube : une phrase recopiée est refusée, la présentation et la phrase santé restent permises", () => {
  const others = Array(3).fill("Retiens bien ça, c'est là que la plupart des filles décrochent. Moi c'est Emmanuel Santamaria Sanchéz, je suis coach sportif en ligne. Parles-en à un professionnel de santé, ton médecin par exemple.");
  assert.match(stampRefusal("Retiens bien ça, c'est là que la plupart des filles décrochent.", others, "youtube")!, /3 autres/);
  assert.equal(stampRefusal("Moi c'est Emmanuel Santamaria Sanchéz, je suis coach sportif en ligne. Parles-en à un professionnel de santé, ton médecin par exemple.", others, "youtube"), null);
});

test("reel : le renvoi vers un médecin passe dans la légende, pas à l'oral", () => {
  assert.match(officialToneRefusal("reel", "Et si ça dure, parles-en à un médecin.")!, /légende/);
  assert.match(officialToneRefusal("reel", "Va voir un professionnel de santé.")!, /légende/);
  assert.match(officialToneRefusal("reel", "Comme une cheffe d’entreprise avec tes employés.")!, /sa vie/);
  assert.equal(officialToneRefusal("reel", "Le médecin de Napoléon notait tout, et ta mère en parle encore."), null);
  assert.equal(officialToneRefusal("youtube", "Parles-en à ton médecin."), null);
});

test("signature IA : trop de phrases en « Et » ou « Donc » est refusé", () => {
  const ours = "Tu regardes ton téléphone le soir dans ton lit. Et là tu vois une story de ta copine. Et en fait elle est à la mer. Donc tu te dis que ta vie est nulle. ".repeat(3);
  assert.match(connectorRefusal("reel", ours)!, /75 %/);
  const real = "Tu regardes ton téléphone le soir dans ton lit et tu tombes sur une story de ta copine. Elle est à la mer. Toi tu trouves ta vie nulle, alors que t'as passé une bonne journée. ".repeat(3);
  assert.equal(connectorRefusal("reel", real), null);
  assert.equal(connectorStartShare("Et oui. Elle rentre chez elle."), 0.5);
  assert.match(connectorRefusal("reel", real + "Bon, donc oui, donc non, donc peut-être, donc voilà, donc ok, donc bref.")!, /6 « donc »/);
  assert.equal(connectorRefusal("youtube", ours), null);
});

test("le moule d'ouverture et « tu te dis » sont refusés dans un reel", () => {
  const body = " Le petit rond ouvert en haut avec un trait dedans, celui de ton ordi et de la machine à café. ".repeat(4);
  assert.match(connectorRefusal("reel", "Ce bouton cache deux chiffres, et t'appuies dessus tous les jours." + body)!, /deux morceaux/);
  assert.match(connectorRefusal("reel", "Ce bouton cache deux chiffres." + body + "Là tu te dis que c'est rien.")!, /tu te dis/);
  assert.equal(connectorRefusal("reel", "Ce bouton cache deux chiffres, tu les avais vus ?" + body), null);
  assert.equal(connectorRefusal("youtube", "Ce bouton cache deux chiffres, et t'appuies dessus." + body), null);
});

// 23/12/2026 : quand on raconte une rencontre, on enchaîne avec « et ». Une première
// phrase longue n'est pas un slogan en deux morceaux.
test("une histoire racontée à l'oral passe, le slogan symétrique non", () => {
  const recit = "Hier j'ai rencontré un gars qui réparait des vélos dans un garage, et il gagnait à peine de quoi payer son loyer tous les mois. Et il est parti parce que son patron ne voulait pas l'augmenter. Il me raconte ça comme si c'était rien du tout. Et moi je lui demande combien de temps ça lui a pris pour retrouver le même salaire. Il réfléchit, il compte sur ses doigts. Huit mois, avec des semaines où il mangeait chez sa sœur. Et il me dit que si c'était à refaire, il partirait un an plus tôt.";
  assert.equal(connectorRefusal("reel", recit), null);
  const slogan = "Tu manges bien, et tu grossis. " + recit;
  assert.match(connectorRefusal("reel", slogan) ?? "", /deux morceaux/);
});

// 25/12/2026 : une vidéo racontait le podcast d'un autre du début à la fin.
test("une vidéo dit l'avis d'Emmanuel, elle ne résume pas le podcast d'un autre", () => {
  const filler = "Tu fais ta séance, tu notes ton poids et tu rentres manger un vrai repas avec du riz et du poulet. ";
  const resume = ("Elle dit que le midi compte. Il répond que oui. Elle explique pourquoi. " + filler).repeat(4);
  assert.match(reportedSourceRefusal("youtube", resume)!, /12 fois/);
  assert.match(reportedSourceRefusal("reel", "Le coach du podcast est d'accord. " + filler + "La coach de la vidéo aussi.")!, /première personne/);
  // Une histoire vraie garde quelques « elle raconte », et un dialogue reste un dialogue.
  assert.equal(reportedSourceRefusal("youtube", "Elle raconte ça dans une vidéo. " + filler.repeat(12) + "Elle dit que ça a pris 2 ans."), null);
  assert.equal(reportedSourceRefusal("reel", "Il me dit : « tu viens ? ». Je lui dis non. Il lui dit que c'est dommage. " + filler), null);
  assert.equal(reportedSourceRefusal("linkedin", resume), null);
});

test("« je pense que c'est le » se dit partout : ce n'est pas une phrase collée", () => {
  const others = ["Moi je pense que c'est le stress.", "Franchement je pense que c'est le plus dur.", "En vrai je pense que c'est le début."];
  assert.equal(stampRefusal("Bon, je pense que c'est le gluten.", others), null);
});

test("la vie d'un inconnu est refusée partout, pas les gens croisés dans sa propre scène", () => {
  for (const line of [
    "Y'a un gars, il dit que tout le monde calcule tout.",
    "Y'a une femme, dans un vlog, elle parlait du travail.",
    "C'est l'histoire d'une maman. Elle avait 40 ans.",
    "C'est un entrepreneur belge qui raconte ça.",
    "Écoute ce qui est arrivé à un mec.",
  ]) assert.match(strangerRefusal("reel", line)!, /inconnu/, line);
  for (const line of [
    "Et si y'a un mec à côté qui vient t'expliquer un truc, tu dis merci.",
    "Au travail, on te dit que t'as changé.",
    "Imagine, t'es coiffeur, et t'as une cliente qui trouve ça cher.",
    "Ta copine elle te raconte sa rupture.",
  ]) assert.equal(strangerRefusal("reel", line), null, line);
  assert.match(strangerRefusal("linkedin", "Y'a un gars, il dit non.")!, /inconnu/);
  assert.equal(strangerRefusal(null, "Y'a un gars, il dit non."), null);
});
