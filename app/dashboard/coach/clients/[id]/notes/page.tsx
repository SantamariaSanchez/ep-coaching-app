import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import BackButton from "@/components/ui/BackButton";
import CoachNotesView from "@/components/ui/CoachNotesView";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile, getClientById } from "@/utils/auth";
import { getClientNotes, getClientKeyDecisions, getCurrentMonday, getISOWeekNumber } from "@/utils/notes";
import { saveCoachNote, saveKeyDecision, deleteKeyDecision } from "./actions";

export default async function CoachClientNotesPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const user = await getUser();
  if (!user) redirect("/");
  const [profile, client, notes, decisions] = await Promise.all([getProfile(user.id), getClientById(id, user.id), getClientNotes(id), getClientKeyDecisions(id)]);
  if (profile?.role === "client") redirect("/dashboard/client");
  if (!client) notFound();
  const weekStart = getCurrentMonday();

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <BackButton fallbackHref={`/dashboard/coach/clients/${id}`} expect={`/dashboard/coach/clients/${id}`} label={client.full_name ?? t("Cliente")} />
      <header className="ep-client-head">
        <h1 className="ep-page-title">{t("Notes")}</h1>
        <Link href={`/dashboard/coach/clients/${id}/notes/templates`} className="ep-round-btn" aria-label={t("Messages prêts")} title={t("Messages prêts")}><MessageCircle size={20} strokeWidth={1.8} aria-hidden /></Link>
      </header>
      <CoachNotesView
        clientId={id} firstName={(client.full_name ?? "").split(" ")[0] || t("elle")} weekStart={weekStart} weekNumber={getISOWeekNumber(weekStart)}
        notes={notes} decisions={decisions} saveNote={saveCoachNote} saveDecision={saveKeyDecision} deleteDecision={deleteKeyDecision}
      />
    </div>
  );
}
