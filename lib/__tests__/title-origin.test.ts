import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanTitleOrigin, sharedTitleWords, titleOriginRefusal, withTitleOrigin } from "../title-origin";

const url = "https://app.notion.com/p/4407c035d8f081bd9fcee4121a8c57c4";

test("titre : il part d'un vrai titre et en garde des mots", () => {
  assert.equal(titleOriginRefusal("reel", "Ton physique 2027 en 12 semaines", { text: "Ton plan 2027 en douze semaines", url }), null);
  assert.equal(titleOriginRefusal("reel", "Salle chère ou salle pas chère", { text: "Le siège le plus cher ou le siège pas cher (traduit de l'espagnol)", url }), null);
  assert.equal(titleOriginRefusal("youtube", "Tu n'es pas obligée de courir pour progresser", { text: "Tu n’es pas obligé d'être parfait pour progresser", url }), null);
});

test("titre : inventé, sans fiche ou sans rapport, il est refusé", () => {
  assert.match(titleOriginRefusal("reel", "La muscu après l'hiver", null)!, /titre_origine/);
  assert.match(titleOriginRefusal("reel", "La muscu après l'hiver", { text: "La muscu change tout", url: "https://example.com" })!, /fiche Notion/);
  assert.match(titleOriginRefusal("reel", "La salle après les vacances", { text: "Le prix de la voiture", url })!, /presque rien/);
  // Des petits mots en commun ne font pas un titre repris.
  assert.match(titleOriginRefusal("reel", "La peur de la salle", { text: "La fin de la journée", url })!, /presque rien/);
});

test("titre : un post écrit n'a pas de titre à l'écran", () => {
  assert.equal(titleOriginRefusal("linkedin", "Mon post", null), null);
});

test("titre : le vrai titre est rangé après la source du texte", () => {
  const ref = withTitleOrigin("@a · https://app.notion.com/p/1\n« phrase »", { text: "Vrai titre", url });
  assert.equal(ref, `@a · https://app.notion.com/p/1\n« phrase »\nTitre : « Vrai titre » · ${url}`);
  // Une correction du texte garde la ligne, un autre titre la remplace.
  assert.equal(withTitleOrigin("@b · x", null, ref), `@b · x\nTitre : « Vrai titre » · ${url}`);
  assert.equal((withTitleOrigin(ref, { text: "Autre", url })!.match(/Titre :/g) ?? []).length, 1);
  assert.equal(withTitleOrigin(null, null), null);
});

test("titre : lu même quand le connecteur l'envoie en texte", () => {
  assert.deepEqual(cleanTitleOrigin(`{"texte":" Vrai  titre ","lien":"${url}"}`), { text: "Vrai titre", url });
  assert.equal(cleanTitleOrigin("pas du json"), null);
  assert.equal(cleanTitleOrigin({ texte: "" }), null);
  assert.deepEqual(sharedTitleWords("Tu progresses en muscu", "Comment progresser en musculation").shared, ["progresses", "en", "muscu"]);
});
