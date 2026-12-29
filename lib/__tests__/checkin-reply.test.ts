import { test } from "node:test";
import assert from "node:assert/strict";
import { currentGesture, joinReply, splitReply } from "../checkin-reply";

test("ce qui est écrit se relit à l'identique", () => {
  const text = joinReply("Tu as gardé tes 3 séances.\nTa presse est plus propre.", "Ajoute 1 yaourt au petit-déj");
  assert.deepEqual(splitReply(text), { seen: "Tu as gardé tes 3 séances.\nTa presse est plus propre.", gesture: "Ajoute 1 yaourt au petit-déj" });
});

test("un geste seul, ou un texte seul, suffit", () => {
  assert.deepEqual(splitReply(joinReply("", "Dors avant minuit")), { seen: "", gesture: "Dors avant minuit" });
  assert.deepEqual(splitReply(joinReply("Belle semaine", "  ")), { seen: "Belle semaine", gesture: "" });
});

test("un ancien retour s'affiche en entier", () => {
  assert.deepEqual(splitReply("Merci pour ton check-in !\n\nOn garde le plan."), { seen: "Merci pour ton check-in !\n\nOn garde le plan.", gesture: "" });
  assert.deepEqual(splitReply(null), { seen: "", gesture: "" });
});

test("rien ne se perd si du texte suit le geste", () => {
  const text = "Vu.\n\nTon geste de la semaine : marche\nEt envoie-moi une vidéo.";
  assert.deepEqual(splitReply(text), { seen: text, gesture: "" });
});

test("le geste reste 7 jours dans « Ma semaine », puis s'efface", () => {
  const now = new Date("2026-12-29T12:00:00Z");
  const row = (at: string | null, gesture = "Marche 10 minutes le midi") => ({ coach_notes: joinReply("Bien.", gesture), coach_replied_at: at });
  assert.equal(currentGesture(row("2026-12-27T09:00:00Z"), now), "Marche 10 minutes le midi");
  assert.equal(currentGesture(row("2026-12-20T09:00:00Z"), now), "");
  assert.equal(currentGesture(row(null), now), "");
  assert.equal(currentGesture(row("2026-12-27T09:00:00Z", ""), now), "");
  assert.equal(currentGesture(null, now), "");
});
