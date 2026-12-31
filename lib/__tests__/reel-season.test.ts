import test from "node:test";
import assert from "node:assert/strict";
import { daysLeftToFilm, seasonFirst, seasonLabel } from "../reel-season";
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
  assert.equal(daysLeftToFilm("Tu peux faire la fête le 31", day("2026-12-26"), "Un nouvel an, y'a un mec qui rentre à 1 heure."), 4);
  assert.equal(daysLeftToFilm("Tu peux faire la fête le 31", day("2026-12-31")), -1);
  assert.equal(daysLeftToFilm("Ma séance du 31, le 31 mars", day("2026-12-26")), null);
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

test("saison : sans date dans le titre, l'ouverture compte, le milieu du texte non", () => {
  const now = day("2026-12-23");
  assert.equal(daysLeftToFilm("Un cadeau ou un souvenir", now, "Un cadeau ou un souvenir ? Le débat qui revient à chaque Noël.\n\nLa suite."), 1);
  assert.equal(daysLeftToFilm("La séance pour te punir", now, "Le 26 décembre, neuf heures, t'es déjà sur le tapis.\n\nLa suite."), 5);
  assert.equal(daysLeftToFilm("Ton programme est trop dur", now, "Change-le.\n\nEn janvier, tu verras."), null);
});

test("saison : l'étiquette n'apparaît que quand ça presse", () => {
  assert.equal(seasonLabel(1), "Encore 1 j");
  assert.equal(seasonLabel(0), "Dernier jour");
  assert.equal(seasonLabel(23), null);
  assert.equal(seasonLabel(-1), null);
  assert.equal(seasonLabel(null), null);
});
