import test from "node:test";
import assert from "node:assert/strict";
import { networkName, postUrl, ownComment } from "../post-to";

test("LinkedIn et Threads s'ouvrent avec le texte déjà écrit", () => {
  const url = new URL(postUrl("linkedin", "J'ai une question & une réponse\n\nhttps://ep.fr/s/linkedin"));
  assert.equal(url.searchParams.get("text"), "J'ai une question & une réponse\n\nhttps://ep.fr/s/linkedin");
  assert.equal(new URL(postUrl("threads", "Salut")).searchParams.get("text"), "Salut");
});

test("un texte trop long n'est jamais coupé : le réseau s'ouvre vide, le texte est copié", () => {
  assert.equal(new URL(postUrl("linkedin", "é".repeat(3000))).searchParams.get("text"), null);
});

test("un reel et une story ouvrent Instagram, une vidéo ouvre YouTube Studio", () => {
  for (const p of ["reel", "post_insta", "story_insta"]) assert.equal(postUrl(p, "x"), "https://www.instagram.com/");
  assert.equal(postUrl("youtube", "x"), "https://studio.youtube.com/");
  assert.equal(networkName("reel"), "Instagram");
});

test("LinkedIn : le commentaire à coller sous son post, jamais avec un lien", () => {
  assert.equal(ownComment({ platform: "linkedin", instagram_caption: " Moi c'est le soir. " }), "Moi c'est le soir.");
  assert.equal(ownComment({ platform: "linkedin", instagram_caption: "Tout est là : https://exemple.fr" }), null);
  assert.equal(ownComment({ platform: "linkedin", instagram_caption: null }), null);
  // La légende d'un reel n'est pas un commentaire.
  assert.equal(ownComment({ platform: "reel", instagram_caption: "Commente 577" }), null);
});
