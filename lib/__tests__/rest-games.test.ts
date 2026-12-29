import { test } from "node:test";
import assert from "node:assert/strict";
import { FIRST_PLATE, PADS, dropPlate, isBetter, nextPad, platePosition, reflexScore, regrow } from "../rest-games";
import { SURPRISES, daysHere, surpriseOf } from "../surprises";
import { picStyle } from "../pics";

test("un disque posé pile ne perd rien, sinon ce qui dépasse tombe", () => {
  assert.deepEqual(dropPlate({ x: 20, w: 50 }, 21), { plate: { x: 20, w: 50 }, perfect: true });
  assert.deepEqual(dropPlate({ x: 20, w: 50 }, 30), { plate: { x: 30, w: 40 }, perfect: false });
  assert.deepEqual(dropPlate({ x: 20, w: 50 }, 10), { plate: { x: 20, w: 40 }, perfect: false });
  assert.equal(dropPlate({ x: 20, w: 20 }, 60), null);
});

test("3 pile de suite rendent de la largeur, jamais plus que le premier", () => {
  assert.deepEqual(regrow({ x: 30, w: 20 }, 2), { x: 30, w: 20 });
  assert.deepEqual(regrow({ x: 30, w: 20 }, 3), { x: 28, w: 24 });
  assert.equal(regrow({ x: 24, w: 55 }, 5).w, FIRST_PLATE.w);
});

test("le disque passe toujours au-dessus de la pile, à toutes les largeurs", () => {
  for (const w of [6, 20, 56]) for (const n of [1, 2, 30]) {
    const xs = Array.from({ length: 900 }, (_, i) => platePosition(w, i / 60, n));
    for (const target of [22, 40, 78 - w]) assert.ok(xs.some((x) => Math.abs(x - target) < 2.2), `${w} ${n} ${target}`);
  }
});

test("réflexe : le plus lent ne compte pas, et le plus petit gagne", () => {
  assert.equal(reflexScore([300, 280, 320, 900, 300]), 300);
  assert.equal(reflexScore([]), 0);
  assert.equal(isBetter("reflexe", 250, 300), true);
  assert.equal(isBetter("reflexe", 0, 300), false);
  assert.equal(isBetter("disques", 12, 11), true);
  assert.equal(isBetter("memoire", 4, null), true);
});

test("mémoire : jamais 3 fois la même touche de suite", () => {
  for (let i = 0; i < 40; i++) assert.notEqual(nextPad([2, 1, 1], i / 40), 1);
  assert.ok(nextPad([], 0.999) < PADS);
});

test("surprises : connues, dessinées, et le jour 1 est le jour de l'inscription", () => {
  assert.equal(new Set(SURPRISES.map((s) => s.id)).size, SURPRISES.length);
  for (const s of SURPRISES) assert.ok(picStyle(s.pic));
  assert.equal(surpriseOf("pirate"), null);
  assert.equal(daysHere("2026-12-29T08:00:00Z", new Date("2026-12-29T20:00:00Z")), 1);
  assert.equal(daysHere("2026-12-01T08:00:00Z", new Date("2026-12-29T09:00:00Z")), 29);
});
