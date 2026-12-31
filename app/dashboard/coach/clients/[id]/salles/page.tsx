import { getT } from "@/lib/i18n-server";
import BackButton from "@/components/ui/BackButton";
import { redirect, notFound } from "next/navigation";
import { getUser, getProfile, getClientById } from "@/utils/auth";
import { getTrainingGyms } from "@/utils/training-gyms";
import TrainingGymsManager from "@/components/gyms/TrainingGymsManager";

export const dynamic = "force-dynamic";

// Salles d'entraînement d'un client : matériel, photos de machines, et
// rattachement des séances du programme (choix de la salle dans l'éditeur).
export default async function ClientGymsPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const user = await getUser();
  if (!user) redirect("/");
  const [profile, client] = await Promise.all([getProfile(user.id), getClientById(id, user.id)]);
  if (profile?.role === "client") redirect("/dashboard/client");
  if (!client) notFound();
  const gyms = await getTrainingGyms(id);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <BackButton fallbackHref={`/dashboard/coach/clients/${id}?tab=programme`} label={t("Programme")} className="ep-back" />
      <div className="ep-page-head"><h1 className="ep-page-title">{client.full_name ?? t("Client")}</h1></div>
      <TrainingGymsManager ownerId={id} gyms={gyms} />
    </div>
  );
}
