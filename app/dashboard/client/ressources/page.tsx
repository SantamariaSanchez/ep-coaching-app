import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getResourceRequests } from "@/utils/resource-requests";
import ResourceRequests from "@/components/resources/ResourceRequests";
import { createResourceRequest, respondToResourceRequest, deleteResourceRequest } from "./request-actions";

export default async function ClientRessourcesPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/ressources");

  // Aucun guide ici : être inscrit n'ouvre pas les lead magnets (règle
  // d'Emmanuel, 23/12/2026). Ils arrivent un par un, par lien.
  const requests = await getResourceRequests(profile?.coach_id ?? "");

  return (
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <h1 className="sr-only">{t("Ressources")}</h1>

        <ResourceRequests
          initialRequests={requests}
          isCoach={false}
          createRequest={createResourceRequest}
          respondToRequest={respondToResourceRequest}
          deleteRequest={deleteResourceRequest}
        />
    </div>
  );
}
