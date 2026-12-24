import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { getPositioning } from "@/lib/positioning-server";
import { getT } from "@/lib/i18n-server";
import PositioningBuilder from "@/components/coach/PositioningBuilder";

export const dynamic = "force-dynamic";

// Ma niche (2026-10-07) : le positionnement du coach construit
// pas à pas, sur le modèle du Notion du fondateur, puis réutilisé partout
// (bio, scripts, Claude, page Notion du coach).
export default async function PositioningPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") redirect("/dashboard/client");
  const t = await getT();

  const [{ data }, { count }] = await Promise.all([
    getPositioning(user.id),
    createAdminClient().from("api_tokens").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
  ]);

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Ma niche")}</h1>
      <PositioningBuilder initial={data} hasClaudeKey={(count ?? 0) > 0} />
    </div>
  );
}
