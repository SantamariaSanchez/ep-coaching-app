import { getT } from "@/lib/i18n-server";
import BackButton from "@/components/ui/BackButton";
﻿import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getUser, getProfile, getClientById } from "@/utils/auth";
import {
  getClientNotes,
  getClientKeyDecisions,
  getCurrentMonday,
  getISOWeekNumber,
} from "@/utils/notes";
import { saveCoachNote, saveKeyDecision, deleteKeyDecision } from "./actions";
import CoachNotesView from "@/components/ui/CoachNotesView";
import { FileText } from "lucide-react";

export default async function CoachClientNotesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getT();
  const { id } = await params;

  const user = await getUser();
  if (!user) redirect("/");

  const [profile, client, notes, decisions] = await Promise.all([
    getProfile(user.id),
    getClientById(id, user.id),
    getClientNotes(id),
    getClientKeyDecisions(id),
  ]);

  if (profile?.role === "client") redirect("/dashboard/client");
  if (!client) notFound();

  const weekStart = getCurrentMonday();
  const weekNumber = getISOWeekNumber(weekStart);

  // Current week's note (if it exists)
  const currentWeekNote = notes.find((n) => n.week_start === weekStart) ?? null;

  // Previous note weight for variation auto-calc
  const prevNoteWithWeight = notes.find(
    (n) => n.weight != null && n.week_start !== weekStart
  );
  const prevNoteWeight = prevNoteWithWeight?.weight ?? null;

  return (
    <div className="px-6 py-8 max-w-4xl mx-auto page-transition">
      <div className="flex items-center justify-between mb-6">
        {/* Retour réel vers la fiche (même onglet), sinon la fiche sur l'onglet Profil. */}
        <BackButton
          fallbackHref={`/dashboard/coach/clients/${id}`}
          expect={`/dashboard/coach/clients/${id}`}
          label={client.full_name ?? t("Client")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors"
        />
        <Link
          href={`/dashboard/coach/clients/${id}/notes/templates`}
          className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 border border-(--ep-line)/30 hover:border-(--ep-line)/60 px-3 py-2 rounded-lg transition-colors"
        >
          <FileText size={12} />
          {t("Templates messages")}
        </Link>
      </div>

      <div className="mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
          {t("Notes coach")}
        </p>
        <h1 className="text-3xl font-semibold uppercase tracking-tight">
          {client.full_name}
        </h1>
        <p className="mt-1 text-xs text-(--ep-muted)">
          {t("Semaine")}{" "}{weekNumber} · {notes.length}{" "}{t("note")}{notes.length !== 1 ? "s" : ""}{" "}
          · {decisions.length}{" "}{t("décision")}{decisions.length !== 1 ? "s" : ""}
        </p>
      </div>

      <CoachNotesView
        clientId={id}
        weekStart={weekStart}
        weekNumber={weekNumber}
        notes={notes}
        decisions={decisions}
        currentWeekNote={currentWeekNote}
        prevNoteWeight={prevNoteWeight}
        saveNote={saveCoachNote}
        saveDecision={saveKeyDecision}
        deleteDecision={deleteKeyDecision}
      />
    </div>
  );
}
