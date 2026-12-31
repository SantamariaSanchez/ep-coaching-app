import test from "node:test";
import assert from "node:assert/strict";
import { networkName, postUrl } from "../post-to";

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
