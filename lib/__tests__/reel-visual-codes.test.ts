import test from "node:test";
import assert from "node:assert/strict";
import { CONTENT_FORMATS, buildFormatScriptPrompt, formatPromptBlock, getContentFormat } from "../content-formats";
import { REEL_VISUAL_CODES, hasReelVisualCodes } from "../reel-visual-codes";
import { EN } from "../i18n-en";

const MARK = "VISUEL DU REEL";

test("un reel parlé reçoit les codes visuels et demande des notes de montage à part", () => {
  const p = buildFormatScriptPrompt({ formatId: "face_cam", plateforme: "reel" });
  assert.equal(p.split(MARK).length, 2);
  assert.match(p, /\n6\. Notes de montage, à part du script/);
  for (const c of REEL_VISUAL_CODES) assert.ok(p.includes(c.rule), c.label);
  assert.ok(formatPromptBlock("face_cam").includes(MARK));
});

test("ni YouTube, ni post écrit, ni texte court, ni B-roll", () => {
  const yt = buildFormatScriptPrompt({ formatId: "face_cam", plateforme: "youtube" });
  assert.ok(!yt.includes(MARK) && !yt.includes("Notes de montage"));
  for (const id of ["texte_ecran", "broll_voix_off"]) {
    assert.equal(hasReelVisualCodes(getContentFormat(id), "reel"), false);
  }
  for (const f of CONTENT_FORMATS.filter((x) => !x.filmed)) assert.equal(hasReelVisualCodes(f), false, f.id);
});

test("chaque code visuel est traduit pour l'affichage en anglais", () => {
  for (const c of REEL_VISUAL_CODES) assert.ok(EN[c.rule] && EN[c.label], c.label);
});
