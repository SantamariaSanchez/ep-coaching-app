import { redirect, notFound } from "next/navigation";
import BackButton from "@/components/ui/BackButton";
import NoteTemplates from "@/components/ui/NoteTemplates";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile, getClientById } from "@/utils/auth";

export default async function NoteTemplatesPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const user = await getUser();
  if (!user) redirect("/");
  const [profile, client] = await Promise.all([getProfile(user.id), getClientById(id, user.id)]);
  if (profile?.role === "client") redirect("/dashboard/client");
  if (!client) notFound();

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <BackButton fallbackHref={`/dashboard/coach/clients/${id}/notes`} expect={`/dashboard/coach/clients/${id}/notes`} label={t("Notes")} />
      <h1 className="ep-page-title">{t("Messages prêts")}</h1>
      <NoteTemplates clientName={client.full_name ?? t("Cliente")} clientId={id} />
    </div>
  );
}
