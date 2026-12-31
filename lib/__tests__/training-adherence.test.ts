import { test } from "node:test";
import assert from "node:assert/strict";
import { comfortableSessions, onTrackThisWeek, trainingAdherence } from "../training-adherence";

test("séances tenues : le rappel reste le rappel simple", () => {
  const a = trainingAdherence({ plannedPerWeek: 4, done14d: 7, weeksSinceStart: 5, label: "Jambes" });
  assert.equal(a.level, "tenu");
  assert.match(a.reminder, /Tu avais « Jambes » de prévu/);
});

test("séances fragiles : on propose la version courte, sans culpabiliser", () => {
  const a = trainingAdherence({ plannedPerWeek: 4, done14d: 4, weeksSinceStart: 5, label: "Haut du corps" });
  assert.equal(a.level, "fragile");
  assert.match(a.reminder, /J'ai peu de temps/);
});

test("décroché : moins de séances par semaine, au moins 2, jamais plus que prévu", () => {
  const a = trainingAdherence({ plannedPerWeek: 4, done14d: 1, weeksSinceStart: 5 });
  assert.equal(a.level, "decroche");
  assert.equal(a.suggestedPerWeek, 2);
  assert.match(a.reminder, /en 2 séances par semaine/);
  const two = trainingAdherence({ plannedPerWeek: 2, done14d: 0, weeksSinceStart: 5 });
  assert.equal(two.suggestedPerWeek, null);
  assert.match(two.reminder, /version courte : 25 minutes/);
  // Ni score ni reproche : la phrase ne compte pas les séances ratées.
  for (const r of [a.reminder, two.reminder]) assert.doesNotMatch(r, /\d+ séances? sur \d+|prévues|raté|manqué/);
});

test("les deux premières semaines, et sans séance prévue, on ne conclut rien", () => {
  assert.equal(trainingAdherence({ plannedPerWeek: 4, done14d: 0, weeksSinceStart: 1 }).level, "inconnu");
  assert.equal(trainingAdherence({ plannedPerWeek: 0, done14d: 0, weeksSinceStart: 9 }).level, "inconnu");
});

test("une séance avancée la veille n'est pas une séance manquée", () => {
  assert.equal(onTrackThisWeek([1, 3, 5], 2, 5), false);
  assert.equal(onTrackThisWeek([1, 3, 5], 3, 5), true);
  assert.equal(onTrackThisWeek([1, 3, 5], 1, 3), false);
  assert.equal(onTrackThisWeek([], 0, 3), false);
});

test("le nombre de séances se compte avec les semaines qu'elle a vraiment", () => {
  // 1 par semaine d'habitude, elle en choisit 5 : on propose 2.
  assert.deepEqual(comfortableSessions(5, { done28d: 4, since28d: true }), { usual: 1, suggested: 2 });
  assert.deepEqual(comfortableSessions(6, { done28d: 12, since28d: true }), { usual: 3, suggested: 4 });
  // Une de plus que d'habitude : rien à dire.
  assert.equal(comfortableSessions(4, { done28d: 12, since28d: true }), null);
  assert.equal(comfortableSessions(2, { done28d: 2, since28d: true }), null);
  // Pas de vrai passé dans l'appli : on ne devine rien.
  assert.equal(comfortableSessions(5, null), null);
  assert.equal(comfortableSessions(5, { done28d: 6, since28d: false }), null);
  assert.equal(comfortableSessions(5, { done28d: 0, since28d: true }), null);
});
