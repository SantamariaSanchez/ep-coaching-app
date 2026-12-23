import test from "node:test";
import assert from "node:assert/strict";
import { endingIsSpoken, withSpokenEnding } from "../reel-ending";

const body = "La réponse est sur tes chips.\n\nC'est du poivron, séché et écrasé.";
const ask = "T'avais dit quoi, toi, graine, racine ou écorce ?";

test("la fin rangée à part est ajoutée au texte lu, une seule fois", () => {
  const once = withSpokenEnding(body, ask);
  assert.equal(once, `${body}\n\n${ask}`);
  assert.equal(withSpokenEnding(once, ask), once);
});

test("une fin déjà dite avec un petit mot en plus n'est pas doublée", () => {
  const said = `${body}\n\nEt toi, t'es plutôt du genre à tout raconter avant, ou à rien dire ?`;
  assert.equal(withSpokenEnding(said, "T'es plutôt du genre à tout raconter avant, ou à rien dire ?"), said);
  const more = `${body}\n\nPartage ça à ta pote qui donne son numéro à tout le monde, on en a toutes une.`;
  assert.ok(endingIsSpoken(more, "Partage ça à ta pote qui donne son numéro à tout le monde."));
});

test("une nouvelle fin remplace l'ancienne", () => {
  const before = withSpokenEnding(body, ask);
  assert.equal(withSpokenEnding(before, "Abonne-toi, commente 855 et je t'envoie le guide en privé", ask), `${body}\n\nAbonne-toi, commente 855 et je t'envoie le guide en privé.`);
});

test("sans fin ou sans texte, rien ne change", () => {
  assert.equal(withSpokenEnding(body, null), body);
  assert.equal(withSpokenEnding("", ask), "");
});

test("demande de commentaire posée avant la révélation : pas répétée à la fin", () => {
  const cta = "Commente 798 et je t'envoie la checklist de ta première séance";
  const middle = `Quatre raisons, trois sont fausses.\n\nAvant la dernière, ${cta.toLowerCase()}.\n\n${"Et la quatrième elle est vraie parce que tout le monde a peur d'avoir l'air perdue en arrivant. ".repeat(4)}`;
  assert.equal(withSpokenEnding(middle, cta), middle.trim());
  assert.equal(endingIsSpoken(middle, "Commente 415 et je t'envoie la checklist de ta première séance"), false);
  const question = "Et toi, laquelle tu te dis le plus souvent ?";
  assert.equal(endingIsSpoken(`${question}\n\n${"Une longue suite de mots qui raconte encore autre chose pendant un moment. ".repeat(4)}`, question), false);
});
