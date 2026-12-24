import test from "node:test";
import assert from "node:assert/strict";
import { isBusyPage, isLivePage, isWrite } from "../fresh-nav";

const O = "https://app.test";
test("une écriture vide la mémoire, une lecture non", () => {
  assert.equal(isWrite("/api/client/sessions/1", "PATCH", O), true);
  assert.equal(isWrite("/api/client/sessions/1", "GET", O), false);
  assert.equal(isWrite("/dashboard/client/nutrition", "POST", O, true), true);
  assert.equal(isWrite("https://x.supabase.co/rest/v1/food_logs", "POST", O), true);
});
test("notifications, IA et auth ne vident rien", () => {
  assert.equal(isWrite("/api/push/subscribe", "POST", O), false);
  assert.equal(isWrite("/api/ai/analyze-meal", "POST", O), false);
  assert.equal(isWrite("https://x.supabase.co/auth/v1/token", "POST", O), false);
});
test("pages vivantes et pages en cours d'usage", () => {
  assert.equal(isLivePage("/dashboard/coach/messages/12"), true);
  assert.equal(isLivePage("/dashboard/coach/moi/nutrition"), false);
  assert.equal(isBusyPage("/dashboard/client/logbook/session/3"), true);
});
