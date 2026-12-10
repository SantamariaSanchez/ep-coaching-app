import { test } from "node:test";
import assert from "node:assert/strict";
import { swipeTarget, lockAxis, shouldCommit, dragOffset } from "../swipe-nav";

const tabs = ["/a", "/b", "/c"].map((href) => ({ href, label: href }));
const subs = ["/b/1", "/b/2", "/b/3"].map((href) => ({ href, label: href }));

test("avance dans les sous-onglets avant de changer de rubrique", () => {
  assert.equal(swipeTarget({ tabs, activeTab: 1, subs, activeSub: 0 }, 1)?.href, "/b/2");
  assert.equal(swipeTarget({ tabs, activeTab: 1, subs, activeSub: 2 }, -1)?.href, "/b/2");
});

test("au bout des sous-onglets, passe à la rubrique voisine", () => {
  assert.equal(swipeTarget({ tabs, activeTab: 1, subs, activeSub: 2 }, 1)?.href, "/c");
  assert.equal(swipeTarget({ tabs, activeTab: 1, subs, activeSub: 0 }, -1)?.href, "/a");
});

test("sans sous-onglets, change directement de rubrique", () => {
  assert.equal(swipeTarget({ tabs, activeTab: 0, subs: [], activeSub: -1 }, 1)?.href, "/b");
});

test("aux extrémités, rien (effet élastique)", () => {
  assert.equal(swipeTarget({ tabs, activeTab: 0, subs: [], activeSub: -1 }, -1), null);
  assert.equal(swipeTarget({ tabs, activeTab: 2, subs: [], activeSub: -1 }, 1), null);
  assert.equal(swipeTarget({ tabs, activeTab: -1, subs: [], activeSub: -1 }, 1), null);
});

test("un défilement vertical n'est jamais pris pour un swipe", () => {
  assert.equal(lockAxis(5, 3), "none");
  assert.equal(lockAxis(20, 30), "y");
  assert.equal(lockAxis(20, 16), "y");
  assert.equal(lockAxis(40, 10), "x");
});

test("valide un glissé long ou un geste vif, pas un frôlement", () => {
  assert.equal(shouldCommit(-80, 600), true);
  assert.equal(shouldCommit(40, 60), true);
  assert.equal(shouldCommit(40, 400), false);
  assert.equal(shouldCommit(20, 10), false);
});

test("le retour visuel reste borné", () => {
  assert.equal(dragOffset(1000, true), 110);
  assert.equal(dragOffset(-1000, false), -36);
});
