import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile, getCommunityMembersWithActivity } from "@/utils/auth";
import MembresView from "@/components/community/MembresView";
import { relaunchMember } from "./actions";

export default async function CoachMembresPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  // members ne dépend que de user.id (déjà connu), pas du contenu de
  // profile : lancé en parallèle plutôt qu'après la vérification de rôle.
  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client/communaute/victoires");
  // Le fondateur voit tous les inscrits de l'appli, un coach ses membres gratuits.
  const platformView = !!profile?.is_platform_owner;
  const members = await getCommunityMembersWithActivity(user.id, { allPlatform: platformView });

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Membres")}</h1>
      <MembresView members={members} relaunchMember={relaunchMember} platformView={platformView} />
    </div>
  );
}
