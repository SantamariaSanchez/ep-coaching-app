import { createAdminClient } from "@/lib/supabase-admin";
import { getT } from "@/lib/i18n-server";
import ClaudeHub from "@/components/ai/ClaudeHub";
import type { ClaudeRole } from "@/lib/claude-prompts";
import BackLink from "@/components/ui/BackLink";

// Rendu commun de la page « Claude » (coach, client, équipe).
export async function ClaudeHubPage({ userId, role }: { userId: string; role: ClaudeRole }) {
  const t = await getT();
  const backHref = role === "coach" ? "/dashboard/coach/plus" : role === "staff" ? "/equipe" : "/dashboard/client/plus";
  const { data: tokens } = await createAdminClient()
    .from("api_tokens")
    .select("id, name, created_at, last_used_at")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });
  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <BackLink fallback={backHref} />
      <h1 className="ep-page-title" style={{ margin: "6px 0 14px" }}>{t("Claude")}</h1>
      <ClaudeHub role={role} tokens={(tokens ?? []) as { id: string; name: string; created_at: string; last_used_at: string | null }[]} />
    </div>
  );
}
