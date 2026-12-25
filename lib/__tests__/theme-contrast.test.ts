import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// En thème clair, la couleur choisie sert de fond aux boutons (texte blanc) et
// de couleur aux petits textes. Les 2 doivent se lire, pour tout le monde : 4,5
// au minimum. Un rose, un vert et un orange trop pâles sont passés avant ce test.

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const SELECTORS = [
  'html[data-theme="douce"] {\n  --ep-muted',
  ...["bleu", "vert", "violet", "orange"].map((c) => `html[data-theme="claire"][data-accent="${c}"] {`),
];

for (const selector of SELECTORS) {
  test(`couleur lisible en clair : ${selector.split(" {")[0]}`, () => {
    const start = css.indexOf(selector);
    assert.ok(start >= 0, "bloc introuvable");
    const block = css.slice(start, css.indexOf("\n}", start));
    const value = (name: string) => block.match(new RegExp(`--ep-${name}: (#[0-9A-Fa-f]{6});`))?.[1] ?? assert.fail(name);
    for (const accent of ["accent", "accent-hi", "accent-hi2"]) {
      assert.ok(contrast(value(accent), "#FFFFFF") >= 4.5, `${accent} et blanc : ${contrast(value(accent), "#FFFFFF").toFixed(2)}`);
      assert.ok(contrast(value(accent), value("page")) >= 4.5, `${accent} et fond : ${contrast(value(accent), value("page")).toFixed(2)}`);
    }
  });
}
