import test from "node:test";
import assert from "node:assert/strict";
import { GUIDE_PRICE_LINE } from "../guide-price";
import { DM_REQUEST_LINE, REEL_CAPTION_FOLLOW, REEL_CAPTION_INTRO, buildReelCaption, captionAskRefusal, captionHealthLine, captionSubject, captionSubjectRefusal, commentAsks, commentFollowUp, postedReelCaption, withCaptionSubject } from "../reel-caption";
import { REEL_SERIES } from "../reel-series";

test("la description reprend la demande dite, puis l'abonnement", () => {
  assert.equal(buildReelCaption("T'es laquelle des deux ?"), `T'es laquelle des deux ?\n\n${REEL_CAPTION_FOLLOW}`);
  assert.equal(buildReelCaption("Envoie ça à une copine"), `Envoie ça à une copine.\n\n${REEL_CAPTION_FOLLOW}`);
  assert.equal(buildReelCaption("  "), null);
});

test("on repère les numéros et les mots en capitales à commenter", () => {
  assert.deepEqual(commentAsks("Abonne-toi, commente 89 et je t'envoie le guide"), ["089"]);
  assert.deepEqual(commentAsks("Commente COACHING. Commente « 798 »."), ["COACHING", "798"]);
  assert.deepEqual(commentAsks("Commente ton prénom, réponds en commentaire"), []);
});

test("une description qui demande un autre numéro que la vidéo est refusée", () => {
  assert.match(captionAskRefusal("Commente 817.", ["abonne-toi, commente 798"]) ?? "", /817.*798/);
  assert.match(captionAskRefusal("Commente COACHING.", ["T'es laquelle ?"]) ?? "", /ne le demande pas/);
  assert.equal(captionAskRefusal("Commente 089.", ["commente 089", null]), null);
  assert.equal(captionAskRefusal("Lequel tu connaissais pas ?", ["Abonne-toi"]), null);
});

test("un reel sans lien avec le coaching ne promet pas de perte de gras", () => {
  const maths = buildReelCaption("Envoie ça à ton pote", { title: "Personne a résolu ce calcul", content: "Prends un nombre, disons 57.", pillar: "Sous tes yeux" });
  assert.match(maths ?? "", /apprendre des trucs$/);
  assert.doesNotMatch(maths ?? "", /gras/);
  assert.match(buildReelCaption("T'es laquelle ?", { content: "Deux filles rigolent au fond de la salle.", pillar: "Ça t'est arrivé" }) ?? "", /déjà arrivé/);
});

test("un reel de coaching, de guide ou d'audit garde la promesse de coaching", () => {
  for (const reel of [
    { cta: "Dis-le en commentaire", content: "Ta séance dure une heure.", pillar: "Ça t'est arrivé" },
    { cta: "Abonne-toi, commente 234", content: "Ton jus d'orange du matin.", pillar: "Ce qu'on te vend" },
    { cta: "T'en es où ?", content: "Prends deux minutes.", pillar: "On fait le point" },
  ]) assert.ok(buildReelCaption(reel.cta, reel)?.endsWith(REEL_CAPTION_FOLLOW), reel.content);
});

test("l'abonnement n'est pas demandé deux fois de suite", () => {
  assert.equal(buildReelCaption("Abonne-toi si tu viens de regarder ton clavier bizarrement.", { content: "Ton clavier fait du bruit.", pillar: "Sous tes yeux" }), "Abonne-toi si tu viens de regarder ton clavier bizarrement.");
});

test("le sujet se pose sous la demande et remplace l'ancien", () => {
  const base = buildReelCaption("Il a les yeux de quelle couleur ?", { content: "Ton chat.", pillar: "Sous tes yeux" });
  const once = withCaptionSubject(base, "Pourquoi les chats blancs aux yeux bleus sont souvent sourds.");
  assert.equal(captionSubject(base), null);
  assert.equal(captionSubject(once), "Pourquoi les chats blancs aux yeux bleus sont souvent sourds.");
  const twice = withCaptionSubject(once, "La surdité du chat blanc expliquée simplement.");
  assert.equal(twice?.split("\n\n").length, 3);
  assert.match(twice ?? "", /apprendre des trucs$/);
});

test("la ligne d'aide 3114 survit au changement de sujet", () => {
  const before = "Partage ça.\n\nSi ça va vraiment pas, le 3114 répond jour et nuit.";
  assert.equal(captionSubject(before), null);
  assert.match(withCaptionSubject(before, "Parler à une IA comme à un psy.") ?? "", /psy\.\n\nSi ça va/);
  assert.match(withCaptionSubject("Nouvelle demande.", null, captionHealthLine(before)) ?? "", /3114/);
});

test("un sujet vide, trop court ou avec hashtag est refusé", () => {
  for (const bad of [null, "", "Les chats", "#chat blanc sourd aux yeux bleus", "a".repeat(141)]) assert.match(captionSubjectRefusal(bad) ?? "", /Sujet manquant/);
  assert.equal(captionSubjectRefusal("Pourquoi les salles de bain étaient roses dans les années 50."), null);
});

test("une description écrite à l'envers ne répète pas la demande", () => {
  const before = "Ventre gonflé tout le temps et quoi faire.\n\nCommente 947, je t'envoie le guide.\n\nFollow si t'es débutante";
  assert.equal(captionSubject(before), "Ventre gonflé tout le temps et quoi faire.");
  const next = withCaptionSubject("Commente 947, c'est gratuit.\n\nFollow si t'es débutante", captionSubject(before));
  assert.equal(next, "Commente 947, c'est gratuit.\n\nVentre gonflé tout le temps et quoi faire.\n\nFollow si t'es débutante");
  assert.equal(withCaptionSubject(before, "Un autre sujet bien clair."), "Commente 947, je t'envoie le guide.\n\nUn autre sujet bien clair.\n\nFollow si t'es débutante");
  assert.equal(captionSubject("Commente 714, je t'envoie le guide.\n\nCommente 714, je t'envoie le guide."), null);
});

test("la description copiée dit qui parle, une seule fois, et seulement pour un reel", () => {
  const caption = "Et toi, t'en penses quoi ?\n\nFollow si t'es débutante";
  const posted = postedReelCaption({ platform: "reel", instagram_caption: caption }, REEL_CAPTION_INTRO);
  assert.equal(posted, `${caption}\n\n${REEL_CAPTION_INTRO}`);
  assert.equal(postedReelCaption({ platform: "reel", instagram_caption: posted }, REEL_CAPTION_INTRO), posted);
  assert.equal(postedReelCaption({ platform: "youtube", instagram_caption: caption }, REEL_CAPTION_INTRO), caption);
  // Un autre coach n'est pas Emmanuel.
  assert.equal(postedReelCaption({ platform: "reel", instagram_caption: caption }, null), caption);
  assert.equal(postedReelCaption({ platform: "reel", instagram_caption: null }, REEL_CAPTION_INTRO), "");
});

test("un reel qui promet un message dit où il arrive, une seule fois", () => {
  const caption = "Commente 947 et je t'envoie le guide.\n\nLe ventre gonflé le soir.\n\nFollow si t'es débutante";
  const posted = postedReelCaption({ platform: "reel", instagram_caption: caption }, null);
  assert.equal(posted, `Commente 947 et je t'envoie le guide.\n\n${GUIDE_PRICE_LINE} ${DM_REQUEST_LINE}\n\nLe ventre gonflé le soir.\n\nFollow si t'es débutante`);
  assert.equal(postedReelCaption({ platform: "reel", instagram_caption: posted }, null), posted);
  assert.ok(postedReelCaption({ platform: "reel", instagram_caption: "Commente APPLI et je t'envoie le lien." }, null).includes(DM_REQUEST_LINE));
  assert.equal(postedReelCaption({ platform: "youtube", instagram_caption: caption }, null), caption);
});

test("on répond à un commentaire par une seule question, différente selon le format", () => {
  const all = REEL_SERIES.map((x) => commentFollowUp(x.label));
  assert.equal(new Set(all).size, REEL_SERIES.length);
  for (const q of all) {
    assert.match(q, /\?$/);
    assert.equal(q.split("?").length, 2, q);
    assert.ok(q.length <= 60, q);
  }
  assert.equal(commentFollowUp(null), commentFollowUp("On fait le point"));
});

test("une description écrite avant garde sa demande et parle à tout le monde", () => {
  const old = "T'es laquelle ?\n\nSe peser ou pas.\n\nFollow si t'es débutante et que tu veux perdre du gras et atteindre tes objectifs";
  assert.equal(postedReelCaption({ platform: "reel", instagram_caption: old }, null), `T'es laquelle ?\n\nSe peser ou pas.\n\n${REEL_CAPTION_FOLLOW}`);
  const yesterday = old.replace("Follow si t'es débutante et que tu veux perdre du gras et atteindre tes objectifs", "Follow si tu vas à la salle et que tu veux enfin atteindre tes objectifs");
  assert.ok(postedReelCaption({ platform: "reel", instagram_caption: yesterday }, null).endsWith(REEL_CAPTION_FOLLOW));
});

test("un prix déjà écrit dans la description ne se répète pas", () => {
  const posted = postedReelCaption({ platform: "reel", instagram_caption: "Commente 177 et je t'envoie ta première semaine (10 €).\n\nTrop timide pour aller à la salle" }, null);
  assert.equal(posted.split("10 €").length - 1, 1);
  assert.ok(posted.includes(DM_REQUEST_LINE));
});

test("une description sans phrase d'abonnement la reçoit, une seule fois et avant la présentation", () => {
  const caption = "Sur quel exercice tes mains lâchent en premier ?\n\nÀ quoi servent les sangles de tirage à la salle.";
  const script = { platform: "reel", instagram_caption: caption, pillar: "On fait le point" };
  const posted = postedReelCaption(script, REEL_CAPTION_INTRO);
  assert.equal(posted, `${caption}\n\n${REEL_CAPTION_FOLLOW}\n\n${REEL_CAPTION_INTRO}`);
  assert.equal(postedReelCaption({ ...script, instagram_caption: posted }, REEL_CAPTION_INTRO), posted);
  // Un autre coach garde sa description telle quelle.
  assert.equal(postedReelCaption(script, null), caption);
  assert.equal(postedReelCaption({ ...script, instagram_caption: `${caption}\n\n${REEL_CAPTION_INTRO}` }, REEL_CAPTION_INTRO), posted);
});
