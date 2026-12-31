import { test } from "node:test";
import assert from "node:assert/strict";
import { fillFirstName, mailToHtml, mailToText, subjectToBrevo, subjectToText } from "../mail-text";
import { MAIL_TEMPLATES } from "../mail-templates";

test("un message devient des paragraphes, le prénom et le lien suivent", () => {
  assert.equal(
    mailToHtml("Salut {prénom},\n\nLigne 1\nLigne 2\n\nC'est là : https://ep-coaching.vercel.app/a."),
    '<p>Salut {{contact.PRENOM}},</p><p>Ligne 1<br>Ligne 2</p><p>C\'est là : <a href="https://ep-coaching.vercel.app/a">https://ep-coaching.vercel.app/a</a>.</p>'
  );
});

test("un chevron tapé reste du texte, jamais une balise", () => {
  assert.equal(mailToHtml("<script>x</script> & 2 < 3"), "<p>&lt;script&gt;x&lt;/script&gt; &amp; 2 &lt; 3</p>");
});

test("chaque modèle se lit sans balise et repart à l'identique", () => {
  for (const m of MAIL_TEMPLATES) {
    const text = mailToText(m.body);
    assert.doesNotMatch(text, /<[a-z/]|contact\.PRENOM/i, m.key);
    assert.equal(mailToText(mailToHtml(text)), text, m.key);
    assert.equal(subjectToBrevo(subjectToText(m.subject)), m.subject, m.key);
  }
});

test("à 1 personne, le prénom est rempli, ou retiré proprement", () => {
  assert.equal(fillFirstName("Salut {{contact.PRENOM}},", "Léa Martin"), "Salut Léa,");
  assert.equal(fillFirstName("Salut {{contact.PRENOM}},", null), "Salut,");
});
