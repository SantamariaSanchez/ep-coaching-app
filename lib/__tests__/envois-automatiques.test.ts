import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = (name: string) => readFileSync(`app/api/cron/${name}/route.ts`, "utf8");

test("les messages du compte gratuit ne partent jamais à une cliente accompagnée", () => {
  for (const name of ["weekly-reengagement", "free-tier-expiring", "free-tier-inactivity", "coach-upsell"]) {
    assert.match(route(name), /\.neq\("subscription_status", "active"\)/, name);
  }
});

test("« réserve un appel avec ton coach » ne part qu'aux clientes accompagnées", () => {
  assert.match(route("stagnation-escalation"), /\.eq\("subscription_status", "active"\)/);
});

test("le mail du jour passe par toutes les fonctions avant la relance coaching", () => {
  assert.match(route("member-value-newsletter"), /doy % \(FEATURES\.length \+ 1\)/);
});
