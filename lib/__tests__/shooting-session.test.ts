import test from "node:test";
import assert from "node:assert/strict";
import { shootingOrder, isFilmableScript } from "../shooting-session";

test("session : même format enchaîné, plus récent d'abord, format absent = face caméra", () => {
  const s = [
    { id: "b2", created_at: "2026-11-05", content_format: "broll_voix_off" },
    { id: "f1", created_at: "2026-11-01", content_format: "face_cam" },
    { id: "b1", created_at: "2026-11-02", content_format: "broll_voix_off" },
    { id: "f2", created_at: "2026-11-03", content_format: "face_cam" },
    { id: "n1", created_at: "2026-11-04", content_format: null },
  ];
  assert.deepEqual(shootingOrder(s).map((x) => x.id), ["n1", "f2", "f1", "b2", "b1"]);
  assert.deepEqual(shootingOrder([]), []);
});

test("prêt à tourner : texte non vide, vidéo, pas un post écrit", () => {
  const base = { status: "a_tourner", platform: "reel", content_format: "face_cam", content: "Hook : …" };
  assert.equal(isFilmableScript(base), true);
  assert.equal(isFilmableScript({ ...base, content: "   " }), false);
  assert.equal(isFilmableScript({ ...base, status: "tourne" }), false);
  assert.equal(isFilmableScript({ ...base, platform: "linkedin" }), false);
  assert.equal(isFilmableScript({ ...base, content_format: "carrousel" }), false);
});

test("chemin vers un lead : guide, mot géré à la main ou audit ; une question en commentaire ne compte pas", async () => {
  const { hasGuideCta } = await import("../reel-mix");
  assert.equal(hasGuideCta({ cta: "Commente 314, et je te l'envoie" }), true);
  assert.equal(hasGuideCta({ cta: "Commente COACHING" }), true);
  assert.equal(hasGuideCta({ cta: "Réserve ton audit gratuit de 30 minutes, le lien est dans ma bio" }), true);
  assert.equal(hasGuideCta({ cta: "Dis-moi dans les commentaires : toi, t'y vas ?" }), false);
});

test("session : un reel dont le sujet est un exercice passe après les vrais problèmes", () => {
  const s = [
    { id: "exo", title: "Leg curl assis ou allongé", created_at: "2026-10-01", content_format: "face_cam", cta: "Commente 880" },
    { id: "vrai", title: "J'ai tout gâché après un écart", created_at: "2026-10-05", content_format: "face_cam", cta: "Abonne-toi" },
  ];
  assert.deepEqual(shootingOrder(s).map((x) => x.id), ["vrai", "exo"]);
});
