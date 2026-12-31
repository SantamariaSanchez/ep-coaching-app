import { test } from "node:test";
import assert from "node:assert/strict";
import { AUTO_CATS, applyStudio, cleanStudio, inCat, CAT_LABEL_MAX } from "../studio-cats";

const mine = { id: "c_1", label: "Semaine de Paris" };

test("sans réglage, les catégories de l'appli sont là, dans l'ordre", () => {
  const p = cleanStudio(null);
  assert.deepEqual(p.cats.map((c) => c.id), AUTO_CATS.map((c) => c.id));
  assert.deepEqual(p.marks, {});
});

test("on crée, renomme, masque et déplace ; une automatique ne se perd jamais", () => {
  const p = applyStudio(cleanStudio(null), { type: "cats", cats: [mine, { id: "soon", label: "Urgent", off: true }] });
  assert.deepEqual(p.cats[0], mine);
  assert.deepEqual(p.cats[1], { id: "soon", label: "Urgent", off: true });
  assert.equal(p.cats.length, AUTO_CATS.length + 1);
  assert.equal(cleanStudio({ cats: [{ id: "c_2", label: "x".repeat(90) }] }).cats[0].label.length, CAT_LABEL_MAX);
});

test("la main gagne sur l'automatique, dans les 2 sens", () => {
  let p = applyStudio(cleanStudio(null), { type: "cats", cats: [mine] });
  assert.equal(inCat(p, "s1", "soon", true), true);
  p = applyStudio(p, { type: "mark", scripts: ["s1"], cat: "soon", on: false });
  assert.equal(inCat(p, "s1", "soon", true), false);
  p = applyStudio(p, { type: "mark", scripts: ["s1"], cat: "c_1", on: true });
  assert.equal(inCat(p, "s1", "c_1", false), true);
  p = applyStudio(p, { type: "mark", scripts: ["s1"], cat: "soon", on: null });
  assert.deepEqual(p.marks, { s1: { c_1: 1 } });
});

test("plusieurs scripts d'un coup", () => {
  let p = applyStudio(cleanStudio(null), { type: "cats", cats: [mine] });
  p = applyStudio(p, { type: "mark", scripts: ["s1", "s2"], cat: "c_1", on: true });
  assert.deepEqual(p.marks, { s1: { c_1: 1 }, s2: { c_1: 1 } });
});

test("supprimer une catégorie sort les scripts, sans toucher au reste", () => {
  let p = applyStudio(cleanStudio(null), { type: "cats", cats: [mine] });
  p = applyStudio(p, { type: "mark", scripts: ["s1"], cat: "c_1", on: true });
  p = applyStudio(p, { type: "mark", scripts: ["s1"], cat: "new", on: false });
  p = applyStudio(p, { type: "cats", cats: p.cats.filter((c) => c.id !== "c_1") });
  assert.deepEqual(p.marks, { s1: { new: 0 } });
});

test("un réglage abîmé ne casse rien", () => {
  const p = cleanStudio({ cats: [null, { id: "pirate", label: "x" }, { id: "c_3", label: "  " }, "a"], marks: { "s 1": { c_1: 1 }, s2: "x", s3: { inconnu: 1, new: 7 } } });
  assert.equal(p.cats.length, AUTO_CATS.length);
  assert.deepEqual(p.marks, {});
});

test("rien en plus par défaut, et ce qu'on ajoute survit aux autres réglages", () => {
  assert.deepEqual(cleanStudio(null).show, []);
  let p = applyStudio(cleanStudio(null), { type: "show", id: "posts", on: true });
  p = applyStudio(p, { type: "mark", scripts: ["s1"], cat: "new", on: true });
  p = applyStudio(p, { type: "cats", cats: [mine] });
  assert.deepEqual(p.show, ["posts"]);
  assert.deepEqual(applyStudio(p, { type: "show", id: "posts", on: false }).show, []);
  assert.deepEqual(cleanStudio({ show: ["posts", "x", "posts"] }).show, ["posts"]);
});

test("règles : par défaut rien ne se jette tout seul, et la corbeille passe après la correction", () => {
  assert.deepEqual(cleanStudio(null).rules, { fix: 4, bin: 0, max: 200 });
  let p = applyStudio(cleanStudio(null), { type: "rule", id: "bin", n: 14 });
  p = applyStudio(p, { type: "rule", id: "max", n: 99999 });
  assert.deepEqual(p.rules, { fix: 4, bin: 14, max: 1000 });
  assert.equal(applyStudio(p, { type: "rule", id: "bin", n: 2 }).rules.bin, 5);
  assert.deepEqual(applyStudio(p, { type: "show", id: "posts", on: true }).rules, p.rules);
  assert.deepEqual(cleanStudio({ rules: { fix: "x", bin: -4, max: null } }).rules, { fix: 4, bin: 0, max: 200 });
});
