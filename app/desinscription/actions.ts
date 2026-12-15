"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { verifyUnsubscribeToken } from "@/lib/email-unsubscribe";
import { setBrevoMarketingBlacklist } from "@/lib/email-opt-out-server";

// Change la préférence « emails non essentiels » d'une personne, à partir du
// lien signé reçu par email. Les emails de service (sécurité du compte, fin
// d'essai) restent envoyés.
export async function setMarketingEmailPreference(formData: FormData): Promise<void> {
  const userId = String(formData.get("u") ?? "");
  const token = String(formData.get("t") ?? "");
  const optOut = formData.get("action") !== "resubscribe";
  const back = `/desinscription?u=${encodeURIComponent(userId)}&t=${encodeURIComponent(token)}`;

  if (!userId || !verifyUnsubscribeToken(userId, token)) redirect(`${back}&etat=invalide`);

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("email").eq("id", userId).maybeSingle();
  const email = (profile as { email: string | null } | null)?.email ?? null;

  const { error } = await admin
    .from("profiles")
    .update({ marketing_emails_opt_out_at: optOut ? new Date().toISOString() : null })
    .eq("id", userId);
  if (error) console.error("[desinscription] préférence non enregistrée en base", error.message);

  const brevoOk = email ? await setBrevoMarketingBlacklist(email, optOut) : false;

  if (error && !brevoOk) redirect(`${back}&etat=erreur`);
  redirect(`${back}&etat=${optOut ? "desinscrit" : "reinscrit"}`);
}
