import test from "node:test";
import assert from "node:assert/strict";
import { daysLeftToFilm, seasonFirst } from "../reel-season";
import { shootingOrder } from "../shooting-session";

const day = (d: string) => new Date(`${d}T12:00:00Z`);

test("saison : jours restants, passage d'année et hors saison", () => {
  assert.equal(daysLeftToFilm("Ton repas de Noël sans culpabiliser", day("2026-12-22")), 2);
  assert.equal(daysLeftToFilm("Ton repas de Noël sans culpabiliser", day("2026-12-27")), -1);
  assert.equal(daysLeftToFilm("Les restes de Noël jusqu'au 28", day("2026-12-27")), 1);
  assert.equal(daysLeftToFilm("Commencer la salle en janvier", day("2026-12-22")), 24);
  assert.equal(daysLeftToFilm("Commencer la salle en janvier", day("2027-01-15")), 0);
  assert.equal(daysLeftToFilm("Commencer la salle en janvier", day("2027-01-16")), -1);
  assert.equal(daysLeftToFilm("J'ai tout gâché après un écart", day("2026-12-22")), null);
});

test("saison : le jour est celui de Paris", () => {
  // 23 h 30 UTC le 24 décembre : on est déjà le 25 à Paris.
  assert.equal(daysLeftToFilm("Ton repas de Noël", new Date("2026-12-24T23:30:00Z")), -1);
});

test("session : le plus pressé en tête, tous formats confondus, le hors saison à la fin", () => {
  const s = [
    { id: "guide", title: "Un kilo de plus en une nuit", created_at: "2026-10-01", content_format: "face_cam", cta: "Commente 925" },
    { id: "janvier", title: "Ta cure détox de janvier", created_at: "2026-12-01", content_format: "face_cam" },
    { id: "noel", title: "Ton repas de Noël sans culpabiliser", created_at: "2026-12-02", content_format: "broll_voix_off" },
  ];
  assert.deepEqual(shootingOrder(s, day("2026-12-22")).map((x) => x.id), ["noel", "janvier", "guide"]);
  assert.deepEqual(shootingOrder(s, day("2026-12-27")).map((x) => x.id), ["janvier", "guide", "noel"]);
});

test("saison : une vidéo YouTube garde sa place", () => {
  const rows = [{ title: "Le reel" }, { title: "Reprendre en janvier", platform: "youtube" }];
  assert.deepEqual(seasonFirst(rows, day("2026-12-22")).map((r) => r.title), ["Le reel", "Reprendre en janvier"]);
});
