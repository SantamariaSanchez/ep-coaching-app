import { test } from "node:test";
import assert from "node:assert/strict";
import { reelLengthRefusal, wordCount, REEL_MAX_WORDS } from "../claude-writing-policy";

test("un reel de plus de 180 mots est refusé, YouTube et LinkedIn ne sont pas concernés", () => {
  const long = Array.from({ length: REEL_MAX_WORDS + 1 }, () => "mot").join(" ");
  const ok = Array.from({ length: 140 }, () => "mot").join(" ");
  assert.match(reelLengthRefusal("reel", long) ?? "", /trop long pour un reel/);
  assert.equal(reelLengthRefusal("reel", ok), null);
  assert.equal(reelLengthRefusal("youtube", long), null);
  assert.equal(reelLengthRefusal("linkedin", long), null);
  assert.equal(wordCount("  un  deux\ntrois "), 3);
});
