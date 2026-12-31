import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile } from "@/utils/auth";
import { getClientIntake } from "@/utils/client-intake";
import AnswersView from "@/components/science/AnswersView";

export const dynamic = "force-dynamic";

// « Réponses » : les questions d'une débutante, sans étude ni source affichée.
export default async function ClientAnswersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/science");
  const [t, { q }, intake] = await Promise.all([getT(), searchParams, getClientIntake(user.id)]);
  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Réponses")}</h1>
      <AnswersView query={typeof q === "string" ? q.slice(0, 120) : ""} gender={intake?.gender} />
    </div>
  );
}
