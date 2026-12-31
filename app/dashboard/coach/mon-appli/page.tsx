import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getAppSetup } from "@/lib/app-setup-server";
import { defaultAnswers } from "@/lib/app-setup-defaults";
import { getClientIntake } from "@/utils/client-intake";
import AppSetupList from "@/components/setup/AppSetupList";
import BrandingCard from "@/components/coach/BrandingCard";
import { getCoachTier } from "@/lib/coach-tier";
import { createAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

// "Mon appli" côté coach : sa façon de travailler (évolutive), ses objectifs,
// ses plateformes, et ce qu'il suit pour lui-même dans son espace Moi.
export default async function CoachAppSetupPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") redirect("/dashboard/client/mon-appli");
  const [setup, intake, tier, brandRow] = await Promise.all([
    getAppSetup(user.id),
    getClientIntake(user.id),
    getCoachTier(user.id),
    createAdminClient().from("profiles").select("brand_name, brand_color, brand_logo_url").eq("id", user.id).maybeSingle(),
  ]);
  const brand = (brandRow.data ?? {}) as { brand_name?: string | null; brand_color?: string | null; brand_logo_url?: string | null };
  const initial = defaultAnswers(setup, { role: "coach", gender: intake?.gender, trainingAccess: intake?.training_access });
  return (
    <div className="page-transition ep-page-medium ep-stack px-4 py-4">
      <h1 className="sr-only">{t("Mon appli")}</h1>
      {!profile.is_platform_owner && (
        <BrandingCard premium={tier === "premium"} initial={{ name: brand.brand_name ?? null, color: brand.brand_color ?? null, logoUrl: brand.brand_logo_url ?? null }} />
      )}
      <AppSetupList role="coach" initialAnswers={initial} isMan={intake?.gender === "Homme"} />
    </div>
  );
}
