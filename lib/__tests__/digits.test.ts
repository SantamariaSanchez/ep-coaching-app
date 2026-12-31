import { test } from "node:test";
import assert from "node:assert/strict";
import { hasSpelledNumber, toDigits } from "../digits";

test("les nombres passent en chiffres, « un » reste « un »", () => {
  const cases: [string, string][] = [
    ["Deux kilos en trois jours", "2 kilos en 3 jours"],
    ["Partir de zéro", "Partir de 0"],
    ["un mois et une semaine", "un mois et une semaine"],
    ["vingt et un ans, trente-cinq, soixante-dix-sept, quatre-vingts, quatre-vingt-dix-neuf", "21 ans, 35, 77, 80, 99"],
    ["cent euros, deux cents, trois cent cinquante, mille, deux mille vingt-six", "100 euros, 200, 350, 1000, 2026"],
    ["quatre-vingt-dix pour cent des gens", "90 % des gens"],
    ["soixante et onze et quatre-vingt-deux", "71 et 82"],
    ["dix-huit ans, dix-sept", "18 ans, 17"],
    ["cinq ou six fois, deux trois jours", "5 ou 6 fois, 2 3 jours"],
    ["l'une des deux", "l'une des 2"],
    ["cent mille euros", "100 000 euros"],
  ];
  for (const [from, to] of cases) assert.equal(toDigits(from), to, from);
});

test("ce qui n'est pas un nombre ne bouge pas", () => {
  for (const s of ["Un sac neuf", "un Coca Zéro", "un soda zéro", "la troisième fois", "Sixtine", "il y en a un", "une centaine", "le deuxième", "quelqu'un d'autre"]) assert.equal(toDigits(s), s);
  assert.equal(toDigits("neuf mois plus tard"), "9 mois plus tard");
  assert.equal(hasSpelledNumber("2 jours, un an"), false);
  assert.equal(hasSpelledNumber("deux jours"), true);
});

test("les nombres à virgule", () => {
  assert.equal(toDigits("Mardi, soixante-quatorze virgule deux. Mercredi, soixante-quinze virgule un."), "Mardi, 74,2. Mercredi, 75,1.");
  assert.equal(toDigits("un virgule six à deux virgule deux grammes"), "1,6 à 2,2 grammes");
  assert.equal(toDigits("soixante-treize virgule neuf"), "73,9");
  assert.equal(toDigits("mets une virgule ici"), "mets une virgule ici");
});

test("« un » et « une » restent en lettres devant un nom", () => {
  for (const [from, to] of [
    ["au bout d'1 minute", "au bout d'une minute"],
    ["1 heure de salle, 1 kilo et demi", "Une heure de salle, un kilo et demi"],
    ["C'est fini. 1 séance par semaine", "C'est fini. Une séance par semaine"],
    ["« 1 seul verre ? »", "« Un seul verre ? »"],
    ["elle a pris une heure, puis deux", "elle a pris une heure, puis 2"],
  ]) assert.equal(toDigits(from), to);
  for (const same of ["de 1 à 10", "1 ou 2 kilos", "1 mètre 85", "1 kg", "1 sur 3", "la semaine 1 à faire", "21 minutes", "2,1 minutes", "Commente 1 012"]) assert.equal(toDigits(same), same);
});
