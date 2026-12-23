import test from "node:test";
import assert from "node:assert/strict";
import { REEL_CAPTION_FOLLOW, buildReelCaption, captionAskRefusal, commentAsks } from "../reel-caption";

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
