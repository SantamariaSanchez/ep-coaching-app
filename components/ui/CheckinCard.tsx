"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { CheckinAnswers, CheckinReply } from "@/components/checkin/CheckinAnswers";
import type { CheckIn } from "@/utils/checkins";
import type { WeeklyAverages } from "@/utils/daily-logs";
import { frNumber } from "@/lib/fr-number";

// Une semaine dans la liste du coach. Le retour se fait à un seul endroit, le
// check-in guidé : la carte ne porte plus un 2e formulaire à remplir.
export default function CheckinCard({ checkin, dailyAverages, open }: { checkin: CheckIn; dailyAverages?: WeeklyAverages; open?: boolean }) {
  const t = useT();
  const done = checkin.coach_replied_at != null;
  const weight = checkin.weight_avg ?? checkin.weight;
  const review = `/dashboard/coach/clients/${checkin.client_id}/checkins/${checkin.id}`;
  const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(new Date(checkin.week_start));

  return (
    <details className="ep-week-row ep-home-details" open={open}>
      <summary>
        <span className="ep-group-text">
          <strong>{t("Semaine")} {checkin.week_number}</strong>
          <small data-urgent={done ? undefined : ""}>{done ? day : t("Attend ton retour")}</small>
        </span>
        {weight != null && <span className="ep-group-side">{frNumber(weight, { maximumFractionDigits: 1 })} kg</span>}
        <ChevronDown size={18} className="ep-tile-chev" aria-hidden />
      </summary>
      <div style={{ display: "flex", flexDirection: "column", gap: 20, padding: "4px 18px 20px" }}>
        {done ? (
          <CheckinReply
            checkin={checkin}
            title={
              <div className="ep-sec-head" style={{ padding: 0, margin: 0 }}>
                <h2>{t("Ton retour")}</h2>
                <Link href={`${review}?etape=6`}>{t("Modifier")}</Link>
              </div>
            }
          />
        ) : (
          <Link href={review} className="ep-btn-primary" style={{ width: "100%" }}>{t("Faire le retour")}</Link>
        )}
        <CheckinAnswers checkin={checkin} averages={dailyAverages} />
      </div>
    </details>
  );
}
