import { test } from "node:test";
import assert from "node:assert/strict";
import { scheduledOutcome } from "../mailing-schedule";

const at = "2026-12-16T10:00:00Z";

test("envoi programmé : parti, encore en file, ou jamais parti après la marge", () => {
  assert.equal(scheduledOutcome("sent", at, new Date("2026-12-16T10:05:00Z")), "sent");
  assert.equal(scheduledOutcome("archive", at, new Date("2026-12-16T10:05:00Z")), "sent");
  assert.equal(scheduledOutcome("queued", at, new Date("2026-12-16T12:00:00Z")), "scheduled");
  assert.equal(scheduledOutcome("in_process", at, new Date("2026-12-16T12:00:00Z")), "scheduled");
  assert.equal(scheduledOutcome("suspended", at, new Date("2026-12-16T10:10:00Z")), "scheduled");
  assert.equal(scheduledOutcome("suspended", at, new Date("2026-12-16T11:00:00Z")), "failed");
  assert.equal(scheduledOutcome("draft", at, new Date("2026-12-16T11:00:00Z")), "failed");
  assert.equal(scheduledOutcome(undefined, at, new Date("2026-12-16T11:00:00Z")), "scheduled");
});
