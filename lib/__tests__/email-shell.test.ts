import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { EMAIL_COLORS, UNSUBSCRIBE_MARKER, addUnsubscribeLink, wrapBrandedEmail } from "../email-shell";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (f === "__tests__" || f === "node_modules") return [];
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
}

test("l'enveloppe est claire, avec le corps au milieu et la place du désabonnement", () => {
  const html = wrapBrandedEmail("<p>Salut</p>");
  assert.ok(html.includes(`background:${EMAIL_COLORS.page}`));
  assert.ok(html.includes("<p>Salut</p>"));
  assert.ok(html.includes(UNSUBSCRIBE_MARKER));
  assert.ok(addUnsubscribeLink(html, "https://x.fr/stop").includes('href="https://x.fr/stop"'));
});

// Un texte blanc ou gris clair, lisible sur l'ancien fond rouge foncé, devient
// invisible sur la carte blanche. Un bouton garde son texte blanc.
test("aucun email n'a gardé une couleur de l'ancien habillage rouge foncé", () => {
  const bad: string[] = [];
  for (const f of [...files("lib"), ...files("app")]) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/style="([^"$]*)"/g)) {
      const s = m[1];
      if (/#270101|#1f0101|#E01E1E|#F5EDED|245,\s?237,\s?237|#890404/i.test(s)) bad.push(`${f} : ${s}`);
      const white = /(?:^|;)\s*color:\s*(?:white|#fff(?:fff)?)\b/i.test(s);
      if (white && !/background:|padding:/i.test(s)) bad.push(`${f} : texte blanc hors d'un bouton : ${s}`);
    }
  }
  assert.deepEqual(bad, []);
});
