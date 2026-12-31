import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import CoachingOffer from "@/components/client/CoachingOffer";

export const dynamic = "force-dynamic";

export default async function AbonnementPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach");
  // Déjà accompagnée : sa page, c'est son coach.
  if (isSubscribed(profile)) redirect("/dashboard/client/coach");
  return <CoachingOffer userId={user.id} profile={profile} />;
}
