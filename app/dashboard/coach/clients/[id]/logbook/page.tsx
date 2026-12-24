import { getT } from "@/lib/i18n-server";
import BackButton from "@/components/ui/BackButton";
﻿import { redirect, notFound } from "next/navigation";
import { getUser, getProfile, getClientById } from "@/utils/auth";
import { getAllClientSessions, getClientPersonalRecords } from "@/utils/sessions";
import { getClientIntake } from "@/utils/client-intake";
import CoachLogbookClient from "@/components/coach/CoachLogbookClient";

export default async function CoachClientLogbookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getT();
  const { id } = await params;

  const user = await getUser();
  if (!user) redirect("/");

  const [profile, client, sessions, records, intake] = await Promise.all([
    getProfile(user.id),
    getClientById(id, user.id),
    getAllClientSessions(id, 10),
    getClientPersonalRecords(id),
    getClientIntake(id),
  ]);

  if (profile?.role === "client") redirect("/dashboard/client");
  if (!client) notFound();

  return (
    <div className="px-6 py-8 max-w-4xl mx-auto page-transition">
      {/* Retour réel vers la fiche (même onglet), sinon la fiche sur l'onglet logbook. */}
      <BackButton
        fallbackHref={`/dashboard/coach/clients/${id}?tab=logbook`}
        expect={`/dashboard/coach/clients/${id}`}
        label={client.full_name ?? t("Client")}
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors mb-6"
      />

      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
            {t("Logbook")}
          </p>
          <h1 className="text-3xl font-semibold uppercase tracking-tight">
            {client.full_name ?? t("Client")}
          </h1>
        </div>
        <a
          href={`/api/export-logbook?clientId=${id}`}
          className="inline-flex items-center gap-2 border border-(--ep-line)/30 hover:border-(--ep-line)/60 text-(--ep-muted) hover:text-(--ep-ink)/80 text-xs font-semibold uppercase tracking-widest px-4 py-2 rounded-lg transition-colors"
        >
          {t("Exporter CSV")}
        </a>
      </div>

      <CoachLogbookClient
        clientId={id}
        sessions={sessions}
        records={records}
        declaredInjuries={intake?.injuries ?? null}
        declaredHealthIssues={intake?.health_issues ?? null}
      />
    </div>
  );
}
