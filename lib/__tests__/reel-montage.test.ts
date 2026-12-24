import test from "node:test";
import assert from "node:assert/strict";
import { MARGES, cadrages, groupBlocs, groupCaptions, placerForts, verifierScenes, zonesLibres, type MontageScene, type MontageWord } from "../reel-montage";
import { REEL_CAPTION_MAX_WORDS } from "../reel-visual-codes";

const w = (s: string, start = 0, step = 0.3): MontageWord[] => s.split(" ").map((texte, i) => ({ texte, debut: start + i * step, fin: start + (i + 1) * step }));
const visage = { x: 340, y: 520, w: 400, h: 480 };
const zones = zonesLibres(visage);
const ok = (s: MontageScene, duree = 60) => verifierScenes([s], [], duree, zones);
const non = (s: MontageScene | MontageScene[], motif: RegExp) => assert.throws(() => verifierScenes([s].flat(), [], 60, zones), motif);

test("sous-titres : 4 mots au plus, coupés à la ponctuation et aux silences, aucun mot perdu", () => {
  const mots = [...w("tu fais du leg curl assis, et tu sens rien du tout"), { texte: "normal", debut: 9, fin: 9.4 }];
  const g = groupCaptions(mots);
  assert.ok(g.every((c) => c.mots.length <= REEL_CAPTION_MAX_WORDS && c.fin > c.debut));
  assert.deepEqual(g.flatMap((c) => c.mots), mots);
  assert.ok(g.some((c) => c.mots[c.mots.length - 1].texte === "assis,"));
  assert.deepEqual(g[g.length - 1].mots.map((m) => m.texte), ["normal"]);
  g.slice(1).forEach((c, i) => assert.ok(c.debut >= g[i].fin));
});

test("blocs : 2 lignes au plus, le mot clé et les nombres en gros", () => {
  const b = groupBlocs(groupCaptions(w("tu fais 3 séances par semaine et ton ventre ne bouge pas.")), ["ventre"]);
  assert.ok(b.every((x) => x.lignes.length <= 2));
  const gros = b.flatMap((x) => x.lignes.flatMap((l) => l.mots)).filter((m) => m.cle).map((m) => m.texte);
  assert.deepEqual(gros, ["3", "ventre"]);
});

test("temps fort : calé sur la voix, refusé si les mots ne sont pas dits, jamais affiché deux fois", () => {
  const mots = w("tout le monde te dit de manger moins et ça marche pas");
  const { forts, captions } = placerForts([{ a: 2, lignes: ["manger", "MOINS"] }], mots);
  assert.equal(forts[0].debut, mots[6].debut);
  assert.deepEqual(forts[0].lignes.map((l) => l.grand), [false, true]);
  assert.ok(!captions.some((c) => c.mots.some((m) => m.texte === "moins")));
  assert.ok(captions.every((c) => c.fin <= forts[0].debut + 1e-9 || c.debut >= forts[0].fin - 1e-9));
  assert.throws(() => placerForts([{ a: 2, lignes: ["CARDIO"] }], mots), /ne sont pas dits/);
});

test("zones : rien sur le visage ni hors de ce qu'Instagram laisse voir", () => {
  for (const v of [visage, { ...visage, y: 300 }, { ...visage, y: 700 }, null]) {
    const z = zonesLibres(v);
    assert.ok(z.ySousTitres > (v ? v.y + v.h : 0) || z.ySousTitres === 1420);
    assert.ok(z.haut.y >= MARGES.haut && z.voile.y + z.voile.h < MARGES.bas);
    if (z.torse) assert.ok(z.torse.y + z.torse.h <= MARGES.bas);
  }
});

test("cadres : un sur deux, au début d'une phrase, jamais pendant un dessin", () => {
  const mots = [...w("une phrase assez longue pour tenir le cadre."), ...w("une autre phrase assez longue pour tenir aussi.", 3), ...w("et une dernière phrase pour finir la vidéo.", 6)];
  assert.deepEqual(cadrages(mots, [], [], 9), [{ debut: 3, fin: 6, force: 1.12 }]);
  assert.equal(cadrages(mots, [2.9], [], 9)[0].debut, 2.9);
  assert.deepEqual(cadrages(mots, [], [{ debut: 4, fin: 5 }], 9), []);
});

test("scènes : chacune à sa place, illisible ou mal placée refusée", () => {
  assert.equal(ok({ type: "note", debut: 1, fin: 4, texte: "Le repos", vers: 9 }).scenes[0].cadre, "haut");
  assert.equal(ok({ type: "commentaire", debut: 1, fin: 5, mot: "GUIDE", a: 2 }).scenes[0].cadre, "sous");
  assert.equal(ok({ type: "semaine", debut: 1, fin: 4, elements: [{ a: 1.2, jour: 0 }] }).scenes[0].cadre, "torse");
  assert.equal(ok({ type: "liste", debut: 1, fin: 4, elements: [{ a: 1.2, texte: "a" }, { a: 2, texte: "b" }] }).scenes[0].cadre, "carte");
  assert.equal(ok({ type: "decoupe", debut: 1, fin: 4, texte: "stop" }).scenes[0].cadre, "papier");
  non({ type: "note", debut: 1, fin: 4, texte: "Le repos" }, /vers/);
  non({ type: "verdict", debut: 1, fin: 4, options: ["Vrai", "Faux"], a: 2 }, /choix/);
  non({ type: "plein", debut: 1, fin: 8, image: "a.jpg" }, /5 secondes/);
  non({ type: "etapes", debut: 1, fin: 4, total: 3, actif: 4 }, /total et actif/);
  non({ type: "compteur", debut: 1, fin: 1.8, vers: 3 }, /trop courte/);
  non({ type: "liste", debut: 1, fin: 5, elements: [{ a: 1.2, texte: "une phrase entière recopiée à l'écran" }, { a: 2, texte: "b" }] }, /trop long/);
  non([{ type: "compteur", debut: 1, fin: 4, vers: 3 }, { type: "compteur", debut: 3, fin: 6, vers: 3 }], /chevauchent/);
  non({ type: "compteur", debut: 58, fin: 62, vers: 3 }, /hors du reel/);
});

test("alerte quand le motion design couvre trop le visage", () => {
  assert.ok(ok({ type: "compteur", debut: 0, fin: 8, vers: 3 }, 10).alertes.some((a) => /passages bruts/.test(a)));
});

test("mise en scène libre : des états dans l'ordre, et quelque chose à montrer", () => {
  const cles = [{ a: 1.2, x: 200 }, { a: 2, x: 700 }];
  assert.equal(ok({ type: "jeu", debut: 1, fin: 4, elements: [{ a: 1.2, image: "chocolat", cles }] }).scenes[0].cadre, "visage");
  non({ type: "jeu", debut: 1, fin: 4, elements: [{ a: 1.2, image: "chocolat" }] }, /états/);
  non({ type: "jeu", debut: 1, fin: 4, elements: [{ a: 1.2, texte: "L", cles: [...cles].reverse() }] }, /états/);
  non({ type: "jeu", debut: 1, fin: 4, elements: [{ a: 1.2, cles }] }, /texte, image/);
});

test("alerte quand le reel n'est fait que de cartes", () => {
  const liste = (debut: number): MontageScene => ({ type: "liste", debut, fin: debut + 3, elements: [{ a: debut + 0.2, texte: "a" }, { a: debut + 1, texte: "b" }] });
  const alerte = (s: MontageScene[]) => verifierScenes(s, [], 60, zonesLibres(visage)).alertes.some((a) => /dans une carte/.test(a));
  assert.ok(alerte([liste(1), liste(10)]));
  assert.ok(!alerte([liste(1)]));
});
