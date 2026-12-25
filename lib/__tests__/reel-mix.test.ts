import test from "node:test";
import assert from "node:assert/strict";
import { mixScripts, reelTopics, sourceCreator, type MixRow } from "../reel-mix";
import { studioOrder } from "../shooting-session";
import { daysLeftToFilm, daysLeftToPost } from "../reel-season";

const day = (d: string) => new Date(`${d}T12:00:00Z`);
const row = (id: string, creator: string, title: string, extra: Partial<MixRow> = {}): MixRow => ({
  id, title, platform: "reel", created_at: "2026-10-01", updated_at: "2026-10-01",
  source_reference: `${creator} · https://app.notion.com/p/43f7c035d8f0811ca491d8f70a24ec9c\n« un passage »`, ...extra,
});
const at = (h: number) => ({ updated_at: `2026-10-02T${String(h).padStart(2, "0")}:00:00Z` });

test("mélange : jamais 2 reels de suite du même créateur quand on peut l'éviter", () => {
  const rows = [
    row("a1", "@anna", "Titre un", at(23)), row("a2", "@anna", "Titre deux", at(22)), row("a3", "Anna (YouTube)", "Titre trois", at(21)),
    row("b1", "@bea", "Titre quatre", at(20)), row("c1", "@clo", "Titre cinq", at(19)),
  ];
  const ids = mixScripts(rows, day("2026-10-05")).map((r) => r.id[0]);
  assert.equal(ids[0], "a");
  assert.equal(ids[1] !== "a" && ids[2] !== "a", true, ids.join());
});

test("mélange : 2 reels sur le ventre ou vers le même guide ne se suivent pas", () => {
  const rows = [
    row("v1", "@anna", "Perdre le gras du ventre", at(23)), row("v2", "@bea", "Pourquoi ton bas du ventre ressort", at(22)), row("x", "@clo", "La salle à 6 heures", at(21)),
  ];
  assert.deepEqual(mixScripts(rows, day("2026-10-05")).map((r) => r.id), ["v1", "x", "v2"]);
  const same = [
    row("g1", "@anna", "Un", { ...at(23), cta: "Commente 821" }), row("g2", "@bea", "Deux", { ...at(22), cta: "Commente 821" }), row("g3", "@clo", "Trois", { ...at(21), cta: "Commente 415" }),
  ];
  assert.deepEqual(mixScripts(same, day("2026-10-05")).map((r) => r.id), ["g1", "g3", "g2"]);
});

test("mélange : ce qui passe juste avant compte, et rien ne se perd", () => {
  const rows = [row("a1", "@anna", "Un", at(23)), row("b1", "@bea", "Deux", at(22))];
  assert.deepEqual(mixScripts(rows, day("2026-10-05"), [row("z", "@anna", "Zéro")]).map((r) => r.id), ["b1", "a1"]);
  const many = Array.from({ length: 40 }, (_, i) => row(`s${i}`, `@c${i % 3}`, `Titre ${i}`, at(i % 24)));
  assert.equal(new Set(mixScripts(many, day("2026-10-05")).map((r) => r.id)).size, 40);
  assert.deepEqual(mixScripts([], day("2026-10-05")), []);
});

test("mélange : le créateur se lit dans la source, écrit de plusieurs façons", () => {
  assert.equal(sourceCreator("@ivan__ (traduit de l'espagnol) · https://app.notion.com/p/x\n« a »"), "ivan");
  assert.equal(sourceCreator("Claude"), null);
  assert.equal(sourceCreator(null), null);
  assert.deepEqual(reelTopics("Perdre le gras du ventre"), ["ventre"]);
});

test("Studio : un repas de Noël tourné se poste encore le 25, il ne se tourne plus", () => {
  const noel = "Ton repas de Noël sans culpabiliser";
  assert.equal(daysLeftToFilm(noel, day("2026-12-25")), -1);
  assert.equal(daysLeftToPost(noel, day("2026-12-25")), 1);
  assert.equal(daysLeftToPost(noel, day("2026-12-27")), -1);
  const rows = [row("autre", "@bea", "Je veux être tonique", { ...at(23) }), row("noel", "@anna", noel)];
  assert.equal(studioOrder(rows.map((r) => ({ ...r, status: "tourne" })), day("2026-12-25"))[0].id, "noel");
  assert.equal(studioOrder(rows.map((r) => ({ ...r, status: "a_tourner" })), day("2026-12-25"))[0].id, "autre");
});

test("saison : les fêtes durent jusqu'au 30, « avant janvier » s'arrête avant, « en 2027 » vaut nouvelle année", () => {
  assert.equal(daysLeftToFilm("Ta perte de gras pendant les fêtes", day("2026-12-25")), 5);
  assert.equal(daysLeftToFilm("Commence la salle avant janvier", day("2026-12-25")), 4);
  assert.equal(daysLeftToFilm("12 semaines pour changer", day("2026-12-25"), "Si tu veux changer ton physique en 2027, arrête."), 21);
  assert.equal(daysLeftToFilm("Peur de reprendre", day("2026-12-25"), "On est en novembre 2024, elle finit un régime."), null);
  assert.equal(daysLeftToFilm("12 semaines pour changer", day("2027-03-01"), "Si tu veux changer ton physique en 2027, arrête."), -1);
});
