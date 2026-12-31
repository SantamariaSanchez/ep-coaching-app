import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { asNote, notesBlock, NOTES_HEAD } from "../script-notes";

test("un ancien refus devient une remarque sans « Refusé » ni « rien n'est enregistré »", () => {
  assert.equal(asNote("Refusé : 4 « donc », maximum 3. Rien n'a été enregistré."), "4 « donc », maximum 3.");
  assert.equal(asNote("Titre refusé, rien n'est enregistré : « Le riz » ne dit pas de quoi parle le reel."), "« Le riz » ne dit pas de quoi parle le reel.");
  assert.equal(asNote("Titre hook refusé, rien n'est enregistré : « X » a 9 mots."), "« X » a 9 mots.");
  assert.equal(
    asNote("Script refusé : il contient des tournures.\n- « lundi » : dis « demain »\nRelis les transcripts. Rien n'a été enregistré."),
    "« lundi » : dis « demain »\nRelis les transcripts.",
  );
  assert.equal(asNote(null), null);
  assert.equal(asNote(""), null);
});

test("les remarques s'ajoutent à la réponse, sans doublon, et rien quand il n'y en a pas", () => {
  assert.equal(notesBlock([null, undefined, ""]), "");
  const block = notesBlock(["Refusé : a. Rien n'a été enregistré.", null, "Refusé : a. Rien n'a été enregistré.", "Refusé : b."]);
  assert.ok(block.includes(NOTES_HEAD));
  assert.equal(block.split("\n- ").length - 1, 2);
});

test("le style ne bloque plus l'enregistrement d'un script, la transcription d'origine si", () => {
  for (const file of ["mcp-tools.ts", "mcp-tools-daily.ts"]) {
    const src = readFileSync(join(process.cwd(), "lib", file), "utf8");
    // Tournures, mots, rythme, titre : des remarques.
    assert.doesNotMatch(src, /return text\(aiTicsRefusal\(/, file);
    assert.doesNotMatch(src, /return text\(weakHooksRefusal\(/, file);
    assert.doesNotMatch(src, /if \(repeated\) return text\(/, file);
    assert.doesNotMatch(src, /if \(badTitle\) return text\(/, file);
    assert.doesNotMatch(src, /if \(invented\) return text\(/, file);
    // Se répéter d'un reel à l'autre n'est plus signalé du tout : une marque se reconnaît à ça.
    assert.doesNotMatch(src, /stampRefusal/, file);
    assert.match(src, /notesBlock\(notes\)/, file);
    // Ce qui bloque toujours.
    assert.match(src, /sourceRefusal\(/, file);
    assert.match(src, /reelLengthRefusal\(/, file);
  }
});
