"use server";

import { requireCoach } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { revalidatePath } from "next/cache";
import { cleanText, LIMITS } from "@/lib/sanitize";
import { todayInParis } from "@/lib/dates";
import type { ContactCategory, ContactStatus } from "@/lib/coach-network";

const VALID_CATEGORIES: ContactCategory[] = ["partenaire", "affilie", "influenceur", "fournisseur", "autre"];
const VALID_STATUSES: ContactStatus[] = ["a_contacter", "en_discussion", "actif", "inactif"];

/** Ajoute un contact, ou le modifie quand `id` est donné. */
export async function saveNetworkContact(data: {
  id?: string;
  name: string;
  category: ContactCategory;
  contact_info: string | null;
  status: ContactStatus;
  note: string | null;
}): Promise<{ error?: string; id?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const name = cleanText(data.name, LIMITS.name);
  if (!name) return { error: "Il manque le nom." };
  if (!VALID_CATEGORIES.includes(data.category) || !VALID_STATUSES.includes(data.status)) return { error: "Contact invalide." };

  const row = {
    name,
    category: data.category,
    contact_info: cleanText(data.contact_info ?? "", LIMITS.shortText) || null,
    status: data.status,
    note: cleanText(data.note ?? "", LIMITS.note) || null,
    ...(data.status === "a_contacter" ? {} : { last_contact_date: todayInParis() }),
  };
  const admin = createAdminClient();
  const table = admin.from("coach_network_contacts");
  const { data: saved, error } = await (data.id
    ? table.update(row).eq("id", data.id).eq("coach_id", guard.userId).select("id").maybeSingle()
    : table.insert({ ...row, coach_id: guard.userId }).select("id").single());
  if (error || !saved) return { error: "Ça n'a pas marché, réessaie." };

  revalidatePath("/dashboard/coach/business");
  return { id: saved.id };
}

export async function deleteNetworkContact(id: string): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const admin = createAdminClient();
  const { error } = await admin.from("coach_network_contacts").delete().eq("id", id).eq("coach_id", guard.userId);
  if (error) return { error: "Ça n'a pas marché, réessaie." };

  revalidatePath("/dashboard/coach/business");
  return {};
}
