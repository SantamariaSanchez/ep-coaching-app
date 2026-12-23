import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Les mails de bienvenue et les compteurs d'inscriptions lisent
// terms_accepted_at : chaque porte d'entrée d'une cliente doit la remplir.
for (const file of ["app/auth/client/actions.ts", "lib/oauth-finish.ts"]) {
  test(`${file} : une cliente inscrite reçoit la suite et compte`, () => {
    const inserts = readFileSync(file, "utf8").split('.from("profiles").insert({').slice(1).map((b) => b.slice(0, b.indexOf("});")));
    const client = inserts.filter((b) => b.includes('role: "client"'));
    assert.ok(client.length > 0);
    for (const b of client) assert.match(b, /terms_accepted_at:/);
  });
}
