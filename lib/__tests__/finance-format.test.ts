import test from "node:test";
import assert from "node:assert/strict";
import { eur, eurRound, parseEuros } from "@/lib/finance-format";

const plain = (s: string) => s.replace(/[\u202F\u00A0]/g, " ");

test("un montant rond s'écrit sans centimes", () => {
  assert.equal(plain(eur(45)), "45 €");
  assert.equal(plain(eur(12.99)), "12,99 €");
  assert.equal(plain(eurRound(1429.08)), "1 429 €");
});

test("un montant tapé à la main est lu, le reste est refusé", () => {
  assert.equal(parseEuros("1 200,50"), 1200.5);
  assert.equal(parseEuros("60 €"), 60);
  assert.equal(parseEuros("0"), null);
  assert.equal(parseEuros("-5"), null);
  assert.equal(parseEuros("abc"), null);
});
