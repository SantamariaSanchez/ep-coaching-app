import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getResourceRequests } from "@/utils/resource-requests";
import { getAllLeadMagnets, getCoachLeadMagnets } from "@/lib/lead-magnets";
import ResourceRequests from "@/components/resources/ResourceRequests";
import LeadMagnetsExplorer from "@/components/ressources/LeadMagnetsExplorer";
import CoachLeadMagnetManager from "@/components/coach/CoachLeadMagnetManager";
import {
  createResourceRequest,
  respondToResourceRequest,
  deleteResourceRequest,
} from "@/app/dashboard/client/ressources/request-actions";

export default async function CoachRessourcesPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client/ressources");

  // "Mes lead magnets" n'a de sens que pour un coach TIERS : le fondateur de
  // la plateforme n'en a pas besoin, ses lead magnets à lui sont déjà le
  // catalogue officiel des 1000 produit par la routine cloud (retour direct
  // 2026-09-02 : "moi mes leadmagnet c'est les 1000, donc enlève"). Un futur
  // coach tiers, qui n'a aucun accès au catalogue officiel, en a besoin.
  const isPlatformOwner = profile?.is_platform_owner ?? false;

  const [requests, leadMagnets, ownLeadMagnets] = await Promise.all([
    getResourceRequests(user.id),
    getAllLeadMagnets(),
    isPlatformOwner ? Promise.resolve([]) : getCoachLeadMagnets(user.id),
  ]);

  return (
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <h1 className="sr-only">{t("Ressources")}</h1>

      {/* Seule liste des guides de toute l'appli : le coach y retrouve le
          numéro d'un guide et copie son lien pour l'envoyer. */}
      <LeadMagnetsExplorer magnets={leadMagnets} />

      {!isPlatformOwner && <CoachLeadMagnetManager ownMagnets={ownLeadMagnets} />}

      <div className="mt-8 pt-6 border-t border-(--ep-line)/15">
        <ResourceRequests
          initialRequests={requests}
          isCoach={true}
          createRequest={createResourceRequest}
          respondToRequest={respondToResourceRequest}
          deleteRequest={deleteResourceRequest}
        />
      </div>
    </div>
  );
}
