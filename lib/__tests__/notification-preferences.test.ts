import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { categoryForType, shouldSendPush } from "@/lib/notification-preferences";

// Un coach coupe « Mon coaching » pour ne plus avoir ses rappels de repas :
// ce qui touche ses clientes et ses ventes doit quand même arriver.
const COACH_EVENTS = [
  "admin_event", "lead_captured", "audit_booked", "prequal_received", "client_intake_done", "coach_checkin",
  "coach_correction", "flash_request", "live_booked", "client_eating_signal", "client_maternity", "engagement_review_coach",
];

test("« Mon coaching » coupé : un lead, un audit ou une cliente passe quand même", () => {
  for (const type of COACH_EVENTS) assert.equal(shouldSendPush({ coaching: true, communaute: true }, type), true, type);
});

test("« Mon coaching » coupé : les rappels et les petites nouvelles se taisent", () => {
  for (const type of ["meal_reminder", "nutrition_reminder", "missed_session_reminder", "daily_bilan_reminder_evening", "weekly_progress_recap", "session_complete", "steps_goal_reached"]) {
    assert.equal(categoryForType(type), "coaching", type);
    assert.equal(shouldSendPush({ coaching: true }, type), false, type);
    assert.equal(shouldSendPush({}, type), true, type);
  }
});

test("chaque événement coach existe vraiment dans le code", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) { if (name !== "__tests__") walk(path); }
      else if (path.endsWith(".ts") && !path.endsWith("notification-preferences.ts")) files.push(path);
    }
  };
  walk("app"); walk("lib");
  const code = files.map((f) => readFileSync(f, "utf8")).join("\n");
  for (const type of COACH_EVENTS) assert.ok(code.includes(`type: "${type}"`), type);
});
