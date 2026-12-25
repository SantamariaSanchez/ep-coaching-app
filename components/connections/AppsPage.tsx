import { redirect } from "next/navigation";
import { getUser } from "@/utils/auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { getStepsSyncStatus } from "@/utils/steps";
import { isOuraConfigured } from "@/lib/oura";
import { getT } from "@/lib/i18n-server";
import ConnectedApps from "./ConnectedApps";

// Montre, bague, téléphone, salle : tout ce qui remplit l'appli à ta place.
export default async function AppsPage({ base }: { base: string }) {
  const user = await getUser();
  if (!user) redirect("/");
  const t = await getT();
  const [phone, { data: oura }] = await Promise.all([
    getStepsSyncStatus(user.id),
    createAdminClient().from("oura_connections").select("last_synced_at").eq("client_id", user.id).maybeSingle(),
  ]);
  return (
    <div className="ep-page-medium ep-stack px-4 py-6">
      <h1 className="ep-page-title">{t("Applis connectées")}</h1>
      <ConnectedApps
        phone={{ linked: phone.hasToken, last: phone.lastUsedAt }}
        oura={isOuraConfigured() ? { linked: !!oura, last: (oura as { last_synced_at: string | null } | null)?.last_synced_at ?? null } : null}
        base={base}
      />
    </div>
  );
}
