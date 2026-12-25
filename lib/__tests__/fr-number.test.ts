import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { test } from "node:test";
import { frNumber } from "../fr-number";

test("les milliers gardent leur espace", () => {
  assert.equal(frNumber(1267), "1\u00a0267");
  assert.equal(frNumber(7000), "7\u00a0000");
  assert.equal(frNumber(62.45, { maximumFractionDigits: 1 }), "62,5");
});

test("aucun écran n'affiche un nombre sans passer par frNumber", () => {
  const seen = execSync(`grep -rnE 'toLocaleString\\("fr(-FR)?"' --include=*.ts --include=*.tsx app components lib || true`, { encoding: "utf8" })
    .split("\n")
    .filter((l) => l && !/__tests__|lib\/fr-number\.ts|timeZone|dateStyle|weekday|hour/.test(l));
  assert.deepEqual(seen, []);
});
