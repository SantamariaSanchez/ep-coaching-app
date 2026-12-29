import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "supabase", "migrations");
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(path.join(DIR, f), "utf8"));

/** Dernière version de la fonction qui gèle les colonnes de droits. */
const guard = files.filter((s) => s.includes("function public.protect_profile_privileged_columns()") && s.includes("new.role := old.role")).at(-1) ?? "";
const frozen = new Set([...guard.matchAll(/new\.(\w+) := old\.\1/g)].map((m) => m[1]));

test("personne ne se donne un droit en modifiant son propre profil", () => {
  const rights = [
    "role", "is_platform_owner", "coach_id", "subscription_status", "platform_subscription_status", "platform_plan",
    "trial_ends_at", "free_tier_started_at", "free_tier_warned_at", "locked_at", "deletion_warned_at",
    "referral_code", "referred_by", "is_ai_coach", "ai_coach_key", "email", "email_verified_at", "status",
  ];
  for (const c of rights) assert.ok(frozen.has(c), c);
});

test("une nouvelle colonne de droit sur les profils doit être gelée", () => {
  const added = new Set<string>();
  for (const sql of files) {
    for (const stmt of sql.split(";")) {
      if (!/alter table\s+(if exists\s+)?(public\.)?profiles\b/i.test(stmt)) continue;
      for (const m of stmt.matchAll(/add column\s+(?:if not exists\s+)?"?(\w+)"?/gi)) added.add(m[1].toLowerCase());
    }
  }
  assert.ok(added.size > 10, "les migrations n'ont pas été lues");
  const looksLikeRight = /(^role$|^is_|_plan$|subscription|stripe|trial|locked|free_tier|referr|_owner$|deletion|invite)/;
  const missing = [...added].filter((c) => looksLikeRight.test(c) && !frozen.has(c));
  assert.deepEqual(missing, []);
});
