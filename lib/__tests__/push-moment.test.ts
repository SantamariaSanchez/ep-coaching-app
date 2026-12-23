import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hasFirstWin, markFirstWin, onFirstWin } from "@/lib/push-moment";

beforeEach(() => {
  const store = new Map<string, string>();
  Object.assign(globalThis, {
    window: new EventTarget(),
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
  });
});

test("rien n'est demandé avant la première victoire, puis une seule fois", () => {
  let asked = 0;
  onFirstWin(() => asked++);
  assert.equal(asked, 0);
  markFirstWin();
  markFirstWin();
  assert.equal(asked, 1);
  assert.equal(hasFirstWin(), true);
});

test("une victoire déjà passée déclenche tout de suite", () => {
  markFirstWin();
  let asked = 0;
  onFirstWin(() => asked++);
  assert.equal(asked, 1);
});

test("un composant démonté ne demande plus rien", () => {
  let asked = 0;
  onFirstWin(() => asked++)();
  markFirstWin();
  assert.equal(asked, 0);
});

test("l'écran de séance ne demande plus la permission", () => {
  assert.doesNotMatch(readFileSync("components/client/SessionView.tsx", "utf8"), /requestPermission/);
});
