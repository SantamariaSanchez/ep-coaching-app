import test from "node:test";
import assert from "node:assert/strict";
import { groupCaptions, remapScenes, remapTime, remapWords, type MontageScene, type MontageWord } from "../reel-montage";
import { REEL_CAPTION_MAX_WORDS } from "../reel-visual-codes";

const w = (s: string, start = 0, step = 0.3): MontageWord[] => s.split(" ").map((texte, i) => ({ texte, debut: start + i * step, fin: start + (i + 1) * step }));

test("les temps suivent les coupes, un instant coupé disparaît", () => {
  assert.equal(remapTime(5, [[0, 2], [4, 8]]), 3);
  assert.equal(remapTime(3, [[0, 2], [4, 8]]), null);
  const kept = remapWords([{ texte: "a", debut: 1, fin: 1.5 }, { texte: "euh", debut: 2.5, fin: 3 }, { texte: "b", debut: 4, fin: 4.5 }], [[0, 2], [4, 8]]);
  assert.deepEqual(kept.map((m) => [m.texte, m.debut, m.fin]), [["a", 1, 1.5], ["b", 2, 2.5]]);
});

test("sous-titres : 4 mots au plus, coupés à la ponctuation et aux silences, aucun mot perdu", () => {
  const mots = [...w("tu fais du leg curl assis, et tu sens rien du tout"), { texte: "normal", debut: 9, fin: 9.4 }];
  const g = groupCaptions(mots);
  assert.ok(g.every((c) => c.mots.length <= REEL_CAPTION_MAX_WORDS && c.fin > c.debut));
  assert.deepEqual(g.flatMap((c) => c.mots), mots);
  assert.ok(g.some((c) => c.mots[c.mots.length - 1].texte === "assis,"));
  assert.deepEqual(g[g.length - 1].mots.map((m) => m.texte), ["normal"]);
  g.slice(1).forEach((c, i) => assert.ok(c.debut >= g[i].fin));
});

test("scènes : recalées avec leurs éléments, refusées si illisibles ou mal placées", () => {
  const gardes: [number, number][] = [[0, 2], [4, 10]];
  const [a] = remapScenes([{ type: "schema", debut: 4, fin: 8, elements: [{ a: 5, texte: "x" }] }], gardes);
  assert.deepEqual([a.debut, a.fin, a.elements?.[0].a], [2, 6, 3]);
  const bad = (s: MontageScene[]) => assert.throws(() => remapScenes(s, gardes));
  bad([{ type: "schema", debut: 3, fin: 8 }]);
  bad([{ type: "visage", debut: 4, fin: 4.5 }]);
  bad([{ type: "schema", debut: 4, fin: 6, elements: [{ a: 7 }] }]);
  bad([{ type: "visage", debut: 4, fin: 6 }, { type: "chiffre", debut: 5, fin: 7 }]);
  bad([{ type: "schema", debut: 4, fin: 9, elements: [{ a: 6 }] }]);
});
