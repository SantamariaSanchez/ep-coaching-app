import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GUIDE_PRICE_CENTS, GUIDE_PRICE_LABEL, paidSale, saleLeadId, saleMetadata } from "../guide-sale";
import { postedReelCaption } from "../reel-caption";
import { guideDmReply } from "../dm-reply";
import { UUID_RE } from "../lead-origin";
import { leadMail } from "../sequences";
import { guideInviteUrl, verifyGuideKey, verifyInvite } from "../guide-access";

const paid = {
  id: "cs_test_1", payment_status: "paid", amount_total: GUIDE_PRICE_CENTS, currency: "eur",
  metadata: saleMetadata({ slug: "filmer", newsletter: true, platform: "instagram", scriptId: null, referrer: null, leadId: "11111111-2222-4333-8444-555555555555" }),
  customer_details: { email: "a@b.fr" },
};

test("un guide coûte 10 €", () => {
  assert.equal(GUIDE_PRICE_CENTS, 1000);
  assert.equal(GUIDE_PRICE_LABEL, "10 €");
});

test("seul un paiement entier, en euros, pour un guide, ouvre le guide", () => {
  assert.deepEqual(paidSale(paid), { slug: "filmer", email: "a@b.fr", newsletter: true, platform: "instagram", scriptId: null, referrer: null, leadId: "11111111-2222-4333-8444-555555555555" });
  assert.equal(paidSale({ ...paid, metadata: { ...paid.metadata, lead: "x' or 1" } })!.leadId, null);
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

test("l'email est gardé d'abord, le guide n'est jamais livré sans paiement", () => {
  const code = readFileSync("app/ressources/actions.ts", "utf8");
  const submit = code.slice(code.indexOf("export async function submitLead"), code.indexOf("export async function payGuide"));
  const official = submit.slice(submit.indexOf("  if (wanted.isOfficial) {"));
  assert.ok(official.indexOf("source: GUIDE_PENDING_SOURCE") > 0 && official.indexOf("source: GUIDE_PENDING_SOURCE") < official.indexOf("toPay: true"));
  assert.ok(official.indexOf("toPay: true") < official.indexOf('source: "ressources_public"'));
  assert.ok(!submit.includes("stripe."), "l'étape de l'email n'ouvre pas Stripe");
  const capture = readFileSync("lib/lead-capture.ts", "utf8");
  assert.ok(capture.indexOf("if (email && !pending) {") < capture.indexOf("guideUrlWithKey(appUrl, slug)"), "pas de lien du guide avant le paiement");
});

test("la relance d'un guide pas payé mène au paiement, pas au guide", () => {
  const run = readFileSync("lib/sequences-run.ts", "utf8");
  assert.ok(run.includes("l.source === GUIDE_PENDING_SOURCE ? guideInviteUrl("));
  const m = leadMail({ step: "j2", guideTitle: "Filme-toi", guideUrl: "https://x/ressources/filmer?lien=abc", appUrl: "https://x", candidatureUrl: "https://f", unpaid: { price: GUIDE_PRICE_LABEL } })!;
  assert.ok(m.html.includes(GUIDE_PRICE_LABEL) && !/tu as pris/.test(m.html));
});

test("le lien d'une relance montre la page, il n'ouvre pas le guide", () => {
  const before = process.env.UNSUBSCRIBE_SECRET;
  process.env.UNSUBSCRIBE_SECRET = "secret-de-test";
  const url = new URL(guideInviteUrl("https://x", "filmer", "email"));
  assert.equal(url.searchParams.get("cle"), null);
  assert.ok(verifyInvite("filmer", url.searchParams.get("lien")));
  assert.ok(!verifyGuideKey("filmer", url.searchParams.get("lien")));
  if (before === undefined) delete process.env.UNSUBSCRIBE_SECRET; else process.env.UNSUBSCRIBE_SECRET = before;
});
