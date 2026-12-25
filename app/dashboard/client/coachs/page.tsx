import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile, getActiveCoachesForDiscovery } from "@/utils/auth";
import CoachDiscoveryList from "@/components/client/CoachDiscoveryList";

export default async function ClientCoachsPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  // coaches est un contenu partagé, indépendant de profile : lancé en
  // parallèle plutôt qu'après la vérification "a déjà un coach".
  const [profile, coaches] = await Promise.all([getProfile(user.id), getActiveCoachesForDiscovery()]);
  if (profile?.coach_id) redirect("/dashboard/client");
  if (!coaches.length) redirect("/dashboard/client/abonnement");

  return (
    <div className="page-transition" style={{ padding: "32px 20px 100px", maxWidth: 480, margin: "0 auto" }}>
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <h1 className="ep-page-title">{t("Choisis ton coach")}</h1>
      </div>

      <CoachDiscoveryList coaches={coaches} />
    </div>
  );
}
