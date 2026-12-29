import Link from "next/link";
import { ArrowRight } from "lucide-react";
import WeeklyReview from "@/components/ui/WeeklyReview";
import WeeklyReviewReflection from "@/components/ui/WeeklyReviewReflection";
import { currentGesture } from "@/lib/checkin-reply";
import { isOn } from "@/lib/app-setup";
import { getAppSetup } from "@/lib/app-setup-server";
import { todayInParis } from "@/lib/dates";
import { eatingSafetyLevel } from "@/lib/eating-safety";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { getT } from "@/lib/i18n-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getWeeklyReview } from "@/lib/weekly-review";
import { addDaysToDate, MAX_WEEKS_BACK, mondayOf, pickStartGoals, pickWeekIntention, resolveWeekStart } from "@/lib/weekly-review-helpers";
import { getJournalEntries } from "@/utils/mindset";

// « Ma semaine », la même pour une cliente, un membre gratuit et le suivi perso
// d'un coach. Tout vient de ce que la personne a déjà noté ailleurs.
export default async function SemainePage({ userId, basePath, week, invite }: {
  userId: string;
  basePath: string;
  week: string | string[] | undefined;
  /** Membre gratuit : une ligne pour faire relire sa semaine par un coach. */
  invite?: boolean;
}) {
  const t = await getT();
  const today = todayInParis();
  const weekStart = resolveWeekStart(typeof week === "string" ? week : null, today);
  const currentMonday = mondayOf(today);
  const [data, setup, intake, entries, eating, reply] = await Promise.all([
    getWeeklyReview(userId, weekStart, today),
    getAppSetup(userId),
    createAdminClient().from("client_intake").select("goal_3_months, goal_12_months").eq("client_id", userId).maybeSingle().then((r) => r, () => ({ data: null })),
    getJournalEntries(userId, 20),
    getEatingRelation(userId),
    weekStart === currentMonday
      ? createAdminClient().from("check_ins").select("coach_notes, coach_replied_at").eq("client_id", userId).not("coach_replied_at", "is", null).order("coach_replied_at", { ascending: false }).limit(1).maybeSingle().then((r) => r, () => ({ data: null }))
      : null,
  ]);
  // Relation à la nourriture signalée : ni poids ni repas comptés, comme au check-in.
  const quiet = eatingSafetyLevel(eating) === "stop";
  const goals = pickStartGoals((intake?.data as { goal_3_months: string | null; goal_12_months: string | null } | null) ?? null);
  // Ce qu'elle a écrit dimanche dernier, revu pendant la semaine où ça sert.
  const intention = weekStart === currentMonday
    ? pickWeekIntention(entries.filter((e) => e.prompt_key === "bilan_semaine" && e.id !== data?.reflection?.id), today)
    : null;
  const gesture = currentGesture(reply?.data as Parameters<typeof currentGesture>[0]);
  const rows = [
    gesture && { k: "Le geste de la semaine", v: gesture },
    intention && { k: "Ce que tu voulais faire cette semaine", v: intention },
    goals?.short && { k: "Objectif à 3 mois", v: goals.short },
    goals?.long && { k: "Objectif à 12 mois", v: goals.long },
  ].filter((r): r is { k: string; v: string } => !!r);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <h1 className="ep-page-title" style={{ margin: "4px 0 16px" }}>{t("Ma semaine")}</h1>
      {data ? (
        <div className="flex flex-col gap-3">
          {rows.length > 0 && (
            <div className="ep-group">
              {rows.map((r) => <div key={r.k} className="ep-group-row"><span className="ep-group-text"><small>{t(r.k)}</small><strong>{r.v}</strong></span></div>)}
            </div>
          )}
          <WeeklyReview
            show={{ entrainement: isOn(setup, "entrainement"), nutrition: !quiet && isOn(setup, "nutrition"), pas: isOn(setup, "pas"), sommeil: isOn(setup, "sommeil"), poids: !quiet && isOn(setup, "poids") }}
            data={data}
            basePath={basePath}
            today={today}
            canGoNext={weekStart < currentMonday}
            canGoPrev={weekStart > addDaysToDate(currentMonday, -7 * MAX_WEEKS_BACK)}
          />
          <WeeklyReviewReflection key={data.weekStart} weekStart={data.weekStart} existing={data.reflection} />
        </div>
      ) : (
        <div className="ep-empty" role="alert">
          <strong>{t("Ta semaine ne s'affiche pas")}</strong>
          <p>{t("Rien n'est perdu. Recharge la page.")}</p>
        </div>
      )}
      {invite && (
        <div className="ep-group" style={{ marginTop: 24 }}>
          <Link href="/dashboard/client/abonnement" className="ep-group-row">
            <span className="ep-group-text"><strong>{t("Faire relire ma semaine par un coach")}</strong></span>
            <ArrowRight size={18} className="ep-group-icon" aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}
