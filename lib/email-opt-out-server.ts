import { createAdminClient } from "@/lib/supabase-admin";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Ids des personnes qui ont demandé à ne plus recevoir les emails non essentiels.
 * Tolérant : si la colonne n'existe pas encore (migration 20261215 pas encore
 * exécutée) ou si la requête échoue, renvoie un ensemble vide plutôt que de
 * bloquer les envois.
 */
export async function getMarketingOptedOutIds(admin: Admin, ids: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  if (ids.length === 0) return out;
  for (let i = 0; i < ids.length; i += 500) {
    const { data, error } = await admin
      .from("profiles")
      .select("id")
      .in("id", ids.slice(i, i + 500))
      .not("marketing_emails_opt_out_at", "is", null);
    if (error) return new Set();
    for (const r of (data ?? []) as { id: string }[]) out.add(r.id);
  }
  return out;
}

/** Brevo : exclut l'adresse des campagnes (les emails de service restent délivrés). */
export async function setBrevoMarketingBlacklist(email: string, blacklisted: boolean): Promise<boolean> {
  try {
    const res = await fetch(`https://api.brevo.com/v3/contacts/${encodeURIComponent(email)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "api-key": process.env.BREVO_API_KEY! },
      body: JSON.stringify({ emailBlacklisted: blacklisted }),
    });
    // 404 : Brevo ne connaît pas encore l'adresse, rien à exclure.
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}
