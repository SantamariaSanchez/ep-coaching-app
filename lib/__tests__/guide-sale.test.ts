import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GUIDE_PRICE_CENTS, GUIDE_PRICE_LABEL, paidSale, saleLeadId, saleMetadata } from "../guide-sale";
import { postedReelCaption } from "../reel-caption";
import { guideDmReply } from "../dm-reply";
import { UUID_RE } from "../lead-origin";

const paid = {
  id: "cs_test_1", payment_status: "paid", amount_total: GUIDE_PRICE_CENTS, currency: "eur",
  metadata: saleMetadata({ slug: "filmer", newsletter: true, platform: "instagram", scriptId: null, referrer: null }),
  customer_details: { email: "a@b.fr" },
};

test("un guide coûte 10 €", () => {
  assert.equal(GUIDE_PRICE_CENTS, 1000);
  assert.equal(GUIDE_PRICE_LABEL, "10 €");
});

test("seul un paiement entier, en euros, pour un guide, ouvre le guide", () => {
  assert.deepEqual(paidSale(paid), { slug: "filmer", email: "a@b.fr", newsletter: true, platform: "instagram", scriptId: null, referrer: null });
  assert.equal(paidSale({ ...paid, payment_status: "unpaid" }), null);
  assert.equal(paidSale({ ...paid, payment_status: "no_payment_required" }), null);
  assert.equal(paidSale({ ...paid, amount_total: 100 }), null);
  assert.equal(paidSale({ ...paid, currency: "usd" }), null);
  assert.equal(paidSale({ ...paid, metadata: { slug: "filmer" } }), null);
  assert.equal(paidSale({ ...paid, customer_details: null }), null);
});

test("le même paiement donne le même contact, un autre paiement un autre", () => {
  assert.match(saleLeadId("cs_1"), UUID_RE);
  assert.equal(saleLeadId("cs_1"), saleLeadId("cs_1"));
  assert.notEqual(saleLeadId("cs_1"), saleLeadId("cs_2"));
});

test("le prix se dit avant le lien : description du reel et message", () => {
  const caption = postedReelCaption({ platform: "reel", instagram_caption: "Commente 590 et je t'envoie la liste.\n\nSe filmer à la salle." }, null);
  assert.ok(caption.includes(GUIDE_PRICE_LABEL));
  assert.ok(!postedReelCaption({ platform: "reel", instagram_caption: "Commente COACHING et on en parle." }, null).includes(GUIDE_PRICE_LABEL));
  const dm = guideDmReply("Filme-toi", "https://x/g/590");
  assert.ok(dm.indexOf(GUIDE_PRICE_LABEL) >= 0 && dm.indexOf(GUIDE_PRICE_LABEL) < dm.indexOf("https://"));
});

test("la page ne livre plus un guide d'Emmanuel contre un simple email", () => {
  const code = readFileSync("app/ressources/actions.ts", "utf8");
  const pay = code.indexOf("if (wanted.isOfficial)");
  assert.ok(pay > 0 && pay < code.indexOf("await captureLead("), "le paiement passe avant la livraison");
});
