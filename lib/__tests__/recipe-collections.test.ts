import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCollections, toggleInCollection, collectionsOf, collectionNames, FAVORITES } from "../recipe-collections";

test("nettoyage des métadonnées : forme inconnue, doublons, noms vides", () => {
  assert.deepEqual(cleanCollections(null), {});
  assert.deepEqual(cleanCollections(["x"]), {});
  assert.deepEqual(cleanCollections({ " Batch ": ["a", "a", 3, ""], "": ["b"], X: "pas une liste" }), { Batch: ["a"] });
});

test("ajout, retrait, collection vidée supprimée sauf les favoris", () => {
  let c = toggleInCollection({}, FAVORITES, "r1");
  c = toggleInCollection(c, "Batch du dimanche", "r1");
  assert.deepEqual(collectionsOf(c, "r1").sort(), ["Batch du dimanche", FAVORITES].sort());
  c = toggleInCollection(c, "Batch du dimanche", "r1");
  assert.equal(c["Batch du dimanche"], undefined);
  c = toggleInCollection(c, FAVORITES, "r1");
  assert.deepEqual(c[FAVORITES], []);
  assert.deepEqual(collectionNames({ Zèbre: ["a"], Apéro: ["b"] }), [FAVORITES, "Apéro", "Zèbre"]);
});

import { collectionsToRows, rowsToCollections } from "../recipe-collections";

test("aller-retour table ↔ collections", () => {
  const c = { [FAVORITES]: ["a"], Batch: ["b", "c"] };
  const rows = collectionsToRows("u1", c);
  assert.equal(rows.length, 3);
  assert.deepEqual(rowsToCollections(rows), c);
  assert.deepEqual(rowsToCollections([]), { [FAVORITES]: [] });
});
