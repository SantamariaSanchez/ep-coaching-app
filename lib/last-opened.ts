import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase-admin";

// La dernière ouverture de l'appli. `last_sign_in_at` de Supabase ne bouge que
// quand on retape son mot de passe : une membre qui reste connectée passait
// pour absente, et son compte aurait été supprimé au bout de 60 jours.
// Rangée dans app_metadata, que seul le serveur peut écrire.

const DAY_MS = 86_400_000;
/** Le jeton garde l'ancienne valeur jusqu'à une heure : on évite de réécrire. */
const written = new Map<string, number>();

/** Vrai quand la dernière ouverture notée date d'un jour ou plus. */
export function openingIsStale(seenAt: unknown, now: number): boolean {
  const seen = typeof seenAt === "string" ? new Date(seenAt).getTime() : NaN;
  return Number.isNaN(seen) || now - seen >= DAY_MS;
}

/** La plus récente des deux : la dernière ouverture, ou la dernière connexion. */
export function lastOpenedAt(user: Pick<User, "app_metadata" | "last_sign_in_at" | "created_at">): string | null {
  const dates = [user.app_metadata?.vu_le, user.last_sign_in_at, user.created_at]
    .filter((d): d is string => typeof d === "string" && !Number.isNaN(new Date(d).getTime()))
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
  return dates[0] ?? null;
}

export async function rememberOpening(user: Pick<User, "id" | "app_metadata">, now = Date.now()): Promise<void> {
  if (!openingIsStale(user.app_metadata?.vu_le, now)) return;
  if (now - (written.get(user.id) ?? 0) < DAY_MS) return;
  written.set(user.id, now);
  const { error } = await createAdminClient().auth.admin.updateUserById(user.id, {
    app_metadata: { vu_le: new Date(now).toISOString() },
  });
  if (error) written.delete(user.id);
}
