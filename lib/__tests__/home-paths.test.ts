import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { homePaths, selfHomeDay } from "../home-paths";
import type { HomeDayData } from "../client-home";

test("chaque adresse de l'accueil mène à une page qui existe", () => {
  for (const self of [false, true])
    for (const href of Object.values(homePaths(self))) assert.ok(existsSync(`app${href}/page.tsx`), href);
});

test("la journée du coach pointe vers ses pages, avec le repas gardé", () => {
  const day = {
    blocks: [{ href: "/dashboard/client/program" }, { href: "/dashboard/client/nutrition?repas=lunch" }, { href: "/dashboard/client/agenda" }],
    todos: [{ href: "/dashboard/client/bilan" }, { href: "/dashboard/client/messages" }],
  } as unknown as HomeDayData;
  const r = selfHomeDay(day);
  assert.deepEqual(r.blocks.map((b) => b.href), ["/dashboard/coach/moi/programme", "/dashboard/coach/moi/nutrition?repas=lunch", "/dashboard/coach/moi/agenda"]);
  assert.deepEqual(r.todos.map((b) => b.href), ["/dashboard/coach/moi/bilan", "/dashboard/client/messages"]);
});
