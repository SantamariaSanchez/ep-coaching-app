import { test } from "node:test";
import assert from "node:assert/strict";
import { CALL_SCRIPTS } from "@/lib/call-scripts";
import { SETTING_STEPS } from "@/lib/setting-playbook";
import { EMPTY_BOOK, callSteps, cleanBook, isEdited, moveLine, settingSteps, withLine } from "@/lib/script-book";

test("sans rien changer, les textes de l'appli, tous, avec leur aide", () => {
  assert.deepEqual(settingSteps(EMPTY_BOOK).map((s) => s.lines.map((l) => l.text)), SETTING_STEPS.map((s) => s.messages));
  for (const script of CALL_SCRIPTS) {
    const steps = callSteps(EMPTY_BOOK, script);
    assert.deepEqual(steps.map((s) => s.lines.map(({ text, why, says }) => ({ text, why, says }))), script.steps.map((s) => s.questions.map(({ text, why, says }) => ({ text, why, says }))));
    // Chaque clé qui part en base passe le tri du serveur.
    for (const s of steps) assert.ok(cleanBook({ lines: { [`${script.id}:${s.id}`]: s.lines } }).lines[`${script.id}:${s.id}`], s.id);
  }
});

test("modifier, ajouter, déplacer, supprimer, revenir à l'origine", () => {
  const first = settingSteps(EMPTY_BOOK)[0].lines;
  const edited = withLine(first, { ...first[0], text: "Coucou [prénom]" });
  assert.equal(edited.length, first.length);
  const added = withLine(edited, { id: "m1", text: "Et toi ?" });
  assert.equal(added.at(-1)!.text, "Et toi ?");
  assert.equal(moveLine(added, "m1", -1).at(-2)!.id, "m1");
  assert.equal(moveLine(added, "m1", 1), added);
  const book = { ...EMPTY_BOOK, lines: { "setting:engager": added } };
  assert.equal(settingSteps(book)[0].lines[0].text, "Coucou [prénom]");
  assert.ok(isEdited(book, "setting:engager") && !isEdited(EMPTY_BOOK, "setting:engager"));
  // Une étape vidée reste vide : on ne remet pas les textes d'origine dans son dos.
  assert.deepEqual(settingSteps({ ...EMPTY_BOOK, lines: { "setting:engager": [] } })[0].lines, []);
});

test("ses propres étapes viennent après celles de l'appli", () => {
  const book = cleanBook({ steps: [{ id: "mine-abc", label: " Vocaux " }, { id: "engager", label: "piraté" }], lines: { "setting:mine-abc": [{ id: "m1", text: "Je t'envoie un vocal" }] } });
  const last = settingSteps(book).at(-1)!;
  assert.deepEqual([last.label, last.mine, last.lines[0].text, book.steps.length], ["Vocaux", true, "Je t'envoie un vocal", 1]);
});

test("ce qui arrive du navigateur est trié", () => {
  const b = cleanBook({ lines: { "setting:engager": [{ id: "a", text: "  ok  ", why: 3, bidon: 1 }, { id: "b", text: " " }, null], "../x": [{ id: "a", text: "x" }], "vente:prix": "non" } });
  assert.deepEqual(b.lines, { "setting:engager": [{ id: "a", text: "ok" }] });
  assert.deepEqual([cleanBook(null), cleanBook("x")], [EMPTY_BOOK, EMPTY_BOOK]);
});
