import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanMailFrom, MAIL_SENDER, REPLY_TO } from "../mail-sender";

test("sans domaine relié, rien ne change ; une adresse mal écrite ne bloque pas les envois", () => {
  assert.equal(MAIL_SENDER.email, REPLY_TO);
  assert.equal(cleanMailFrom(undefined), REPLY_TO);
  assert.equal(cleanMailFrom("emmanuel@"), REPLY_TO);
  assert.equal(cleanMailFrom(" Emmanuel@Exemple.app "), "emmanuel@exemple.app");
});

test("les 2 façons d'envoyer passent par le même expéditeur, et on peut répondre", () => {
  for (const f of ["utils/brevo.ts", "lib/brevo-mailing.ts"]) {
    const src = readFileSync(f, "utf8");
    assert.match(src, /sender: MAIL_SENDER/, f);
    assert.match(src, /replyTo: /, f);
    assert.doesNotMatch(src, /@gmail\.com/, f);
  }
});
