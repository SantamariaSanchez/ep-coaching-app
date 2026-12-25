import { redirect } from "next/navigation";
import { getProfile, getUser } from "@/utils/auth";

// L'ancien « Bilan rapide » : les rappels déjà reçus ouvrent maintenant
// « Qu'est-ce que t'as mangé ? », une phrase suffit.
export default async function BilanRapidePage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  redirect(`${profile?.role === "coach" ? "/dashboard/coach/moi/nutrition" : "/dashboard/client/nutrition"}?noter=1`);
}
