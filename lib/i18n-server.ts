import { cookies, headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUser } from "@/utils/auth";
import { EN } from "@/lib/i18n-en";
import { isLocale, LOCALE_COOKIE, makeT, type Locale, type Translator } from "@/lib/i18n";

/**
 * Langue de l'interface, lue dans le cookie posé par Paramètres > Langue.
 * Sans cookie (nouvel appareil), on reprend le choix enregistré sur le compte.
 */
export async function getLocale(userId?: string): Promise<Locale> {
  try {
    const v = (await cookies()).get(LOCALE_COOKIE)?.value;
    if (isLocale(v)) return v;
  } catch {
    return "fr";
  }
  if (userId) {
    try {
      const { data } = await createAdminClient().from("user_settings").select("locale").eq("user_id", userId).maybeSingle();
      if (isLocale(data?.locale)) return data.locale;
    } catch {}
  }
  // Aucun choix enregistré : langue du téléphone.
  return getVisitorLocale();
}

export async function getT(): Promise<Translator> {
  // Même résolution que le layout (cookie, puis choix du compte, puis
  // téléphone) : getUser est mémoïsé pour le rendu, aucun appel en plus.
  let userId: string | undefined;
  try {
    userId = (await getUser())?.id;
  } catch {}
  return makeT(await getLocale(userId), EN);
}

/**
 * Langue d'un visiteur pas encore connecté (connexion, inscription,
 * onboarding) : son choix s'il en a fait un, sinon la langue du téléphone.
 */
export async function getVisitorLocale(): Promise<Locale> {
  try {
    const v = (await cookies()).get(LOCALE_COOKIE)?.value;
    if (isLocale(v)) return v;
    const accept = (await headers()).get("accept-language") ?? "";
    const first = accept.split(",")[0]?.trim().toLowerCase() ?? "";
    return first.startsWith("en") ? "en" : "fr";
  } catch {
    return "fr";
  }
}
