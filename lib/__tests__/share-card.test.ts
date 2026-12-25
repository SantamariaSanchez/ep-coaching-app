import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { SHARE_IMAGE, answerShareImage, guideShareImage, shareCard } from "../share-card";

test("un lien envoyé en message a toujours son image", () => {
  const card = shareCard({ url: "/x", title: "Titre", description: "Texte" });
  assert.deepEqual(card.openGraph?.images, [SHARE_IMAGE]);
  assert.deepEqual(card.twitter?.images, [SHARE_IMAGE.url]);
  assert.ok(existsSync(`public${SHARE_IMAGE.url}`));
  assert.equal(guideShareImage("mon-guide", "Titre", "abcd2345").url, "/ressources/mon-guide/partage?lien=abcd2345");
});

test("aucune page ne réécrit son aperçu à la main, sinon elle perd l'image", () => {
  for (const file of readdirSync("app", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page.tsx"))) {
    assert.doesNotMatch(readFileSync(`app/${file}`, "utf8"), /\bopenGraph:/, file);
  }
});

test("chaque question a son image, avec la question écrite dessus", () => {
  assert.equal(answerShareImage("creatine-femme", "La créatine").url, "/reponses/creatine-femme/partage");
  assert.match(readFileSync("app/reponses/[slug]/page.tsx", "utf8"), /image: answerShareImage\(/);
  assert.match(readFileSync("app/reponses/[slug]/partage/route.tsx", "utf8"), /shareImage\(page\.h1/);
});

test("l'image d'un guide trouve sa police et son fond", () => {
  for (const asset of ["assets/inter-semibold.ttf", "assets/partage-guide.jpg"]) assert.ok(existsSync(asset), asset);
});
