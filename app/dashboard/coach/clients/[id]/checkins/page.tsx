import { getT } from "@/lib/i18n-server";
import BackButton from "@/components/ui/BackButton";
﻿import { redirect, notFound } from "next/navigation";
import { getUser, getProfile, getClientById } from "@/utils/auth";
import { getClientCheckins } from "@/utils/checkins";
import { getWeekDailyLogs, computeWeeklyAverages } from "@/utils/daily-logs";
import CheckinCard from "@/components/ui/CheckinCard";
import CheckinDaySettings from "@/components/ui/CheckinDaySettings";

export default async function ClientCheckinsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ envoye?: string }>;
}) {
  const [t, { id }, { envoye }] = await Promise.all([getT(), params, searchParams]);

  const user = await getUser();
  if (!user) redirect("/");

  const [profile, client, checkins] = await Promise.all([
    getProfile(user.id),
    getClientById(id, user.id),
    getClientCheckins(id),
  ]);

  if (profile?.role === "client") redirect("/dashboard/client");
  if (!client) notFound();

  // Moyennes du bilan quotidien de la semaine de chaque check-in — pour le
  // coach uniquement (voir DailyAveragesRecap dans CheckinCard).
  const checkinsWithAverages = await Promise.all(
    checkins.map(async (checkin) => ({
      checkin,
      averages: computeWeeklyAverages(await getWeekDailyLogs(id, checkin.week_start)),
    }))
  );

  const firstPending = checkins.findIndex((c) => !c.coach_replied_at);

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      {/* Retour réel vers la fiche (même onglet), sinon la fiche sur l'onglet checkins. */}
      <BackButton
        fallbackHref={`/dashboard/coach/clients/${id}?tab=checkins`}
        expect={`/dashboard/coach/clients/${id}`}
        label={client.full_name ?? t("Client")}
      />
      <header>
        <h1 className="ep-page-title">{t("Check-ins")}</h1>
        {envoye === "1" && <p role="status" className="ep-home-date">{t("Ton retour est parti.")}</p>}
      </header>

      {checkins.length > 0 && (
        <div className="ep-group">
          {checkinsWithAverages.map(({ checkin, averages }, i) => (
            <CheckinCard key={checkin.id} checkin={checkin} dailyAverages={averages} open={i === firstPending} />
          ))}
        </div>
      )}
      <CheckinDaySettings clientId={id} currentDay={client.checkin_day} />
    </div>
  );
}
