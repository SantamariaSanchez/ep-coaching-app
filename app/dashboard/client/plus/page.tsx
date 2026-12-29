import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import { getAppSetup } from "@/lib/app-setup-server";
import { hiddenSegments } from "@/lib/app-setup";
import PlusMenu from "@/components/ui/PlusMenu";
import RankRow from "@/components/client/RankRow";
import SurprisesRow from "@/components/client/SurprisesRow";
import { getFoundSurprises, getTotalPoints } from "@/lib/gamification";

// Le dernier onglet, « Profil » : moi, puis tout ce qui n'a pas son propre onglet.
export default async function PlusPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role !== "client") redirect("/dashboard/coach/plus");
  const [setup, points, found] = await Promise.all([getAppSetup(user.id), getTotalPoints(user.id), getFoundSurprises(user.id)]);
  return (
    <PlusMenu
      space="client"
      hidden={[...hiddenSegments(setup, "client")]}
      isFounder={profile?.is_platform_owner === true}
      isFreeTier={!isSubscribed(profile)}
      rank={<><RankRow points={points} /><SurprisesRow found={found} /></>}
    />
  );
}
