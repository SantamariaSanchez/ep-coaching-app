import { test } from "node:test";
import assert from "node:assert/strict";
import { readableGuideContent, readableGuideText } from "../guide-text";

const same = (raw: string, expected: string) => assert.equal(readableGuideText(raw), expected);

test("une référence entre parenthèses part en entier", () => {
  same("Tu plafonnes autour de 1,6 g (Dupont et al., 2018).", "Tu plafonnes autour de 1,6 g.");
  same("Le risque baisse (Dupont et al., 2016, DOI 10.1016/S0140-6736(16)30370-1). Marche.", "Le risque baisse. Marche.");
  same("Ça se tient (Martin & Durand, 2006, DOI 10.1111/j.1600-0838.2004.00418.x).", "Ça se tient.");
  same("Pratique (essai contrôlé, 2023, Physical Therapy).", "Pratique.");
  same("Deux travaux le montrent (revues, 2018 et 2022) : dors.", "Deux travaux le montrent : dors.");
});

test("ce que la parenthèse explique reste", () => {
  same("Une séance (entre 45 et 60 minutes) suffit.", "Une séance (entre 45 et 60 minutes) suffit.");
  same("Vise un peu plus de pas (par exemple 2000 pas de plus que d'habitude).", "Vise un peu plus de pas (par exemple 2000 pas de plus que d'habitude).");
  same("Moins de fatigue (sur des repos courts, Dupont et al., 2017).", "Moins de fatigue (sur des repos courts).");
});

test("un auteur ou une revue dans la phrase disparaît sans la casser", () => {
  same("Selon Dupont et al. (Sports Medicine, 2023), la force baisse.", "Selon une étude, la force baisse.");
  same("C'est un signal utile, selon Dupont et al., 2013 (DOI 10.1249/MSS.0b013e318279a10a).", "C'est un signal utile.");
  same("Une étude publiée dans l'International Journal of Sports Physiology and Performance a suivi 12 femmes.", "Une étude a suivi 12 femmes.");
  same("Selon PubMed, une étude publiée dans Nutrients en 2026 a mesuré le sommeil.", "Une étude a mesuré le sommeil.");
});

test("les mots d'Emmanuel : glucides, pas de tiret long", () => {
  same("Un féculent et des légumes.", "Une source de glucides et des légumes.");
  same("Garde tes féculents — jamais zéro.", "Garde tes glucides, jamais zéro.");
});

test("un guide propre ne bouge pas, à toutes les profondeurs", () => {
  const guide = { intro: "Tu débutes.", sections: [{ heading: "Ta 1re séance", paragraphs: ["Pose ton téléphone (vraiment)."] }], n: 3, vide: null };
  assert.deepEqual(readableGuideContent(guide), guide);
  assert.deepEqual(readableGuideContent({ groups: [{ items: ["Dors (Dupont et al., 2019)."] }] }), { groups: [{ items: ["Dors."] }] });
});
