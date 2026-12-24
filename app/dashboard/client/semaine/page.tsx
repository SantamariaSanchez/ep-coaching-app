import { getT } from "@/lib/i18n-server";
import Link from "next/link";
import { getAppSetup } from "@/lib/app-setup-server";
import { isOn } from "@/lib/app-setup";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import { todayInParis } from "@/lib/dates";
import { getWeeklyReview } from "@/lib/weekly-review";
import { addDaysToDate, MAX_WEEKS_BACK, mondayOf, pickStartGoals, resolveWeekStart } from "@/lib/weekly-review-helpers";
import WeeklyReview from "@/components/ui/WeeklyReview";
import WeeklyReviewReflection from "@/components/ui/WeeklyReviewReflection";

// Revue de la semaine, ouverte à TOUS les membres (gratuits compris) :
// contrairement au check-in, rien ici n'a besoin d'un coach pour être lu.
// Tout vient de ce que la personne a déjà noté ailleurs dans l'appli.
export default async function ClientSemainePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  // Le coach a sa propre revue dans son espace "Moi" (même contenu, même
  // navigation que le reste de son suivi perso).
  if (profile?.role === "coach") redirect("/dashboard/coach/moi/semaine");

  const sp = await searchParams;
  const param = typeof sp.semaine === "string" ? sp.semaine : null;
  const today = todayInParis();
  const weekStart = resolveWeekStart(param, today);
  const currentMonday = mondayOf(today);
  const [data, appSetup, intakeRes] = await Promise.all([
    getWeeklyReview(user.id, weekStart, today),
    getAppSetup(user.id),
    createAdminClient().from("client_intake").select("goal_3_months, goal_12_months").eq("client_id", user.id).maybeSingle().then((r) => r, () => ({ data: null })),
  ]);
  const goals = pickStartGoals((intakeRes?.data as { goal_3_months: string | null; goal_12_months: string | null } | null) ?? null);

  return (
    <div className="px-4 pt-5 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <h1 className="ep-title-xl" style={{ marginBottom: 20 }}>{t("Ma semaine")}</h1>

      {data ? (
        <div className="flex flex-col gap-3">
          {goals && (
            <div className="ep-group">
              {goals.short && <div className="ep-group-row"><span className="ep-group-text"><small>{t("Objectif à 3 mois")}</small><strong>{goals.short}</strong></span></div>}
              {goals.long && <div className="ep-group-row"><span className="ep-group-text"><small>{t("Objectif à 12 mois")}</small><strong>{goals.long}</strong></span></div>}
            </div>
          )}
          <WeeklyReview
            show={{ entrainement: isOn(appSetup, "entrainement"), nutrition: isOn(appSetup, "nutrition"), pas: isOn(appSetup, "pas"), sommeil: isOn(appSetup, "sommeil"), poids: isOn(appSetup, "poids") }}
            data={data}
            basePath="/dashboard/client/semaine"
            today={today}
            canGoNext={weekStart < currentMonday}
            canGoPrev={weekStart > addDaysToDate(currentMonday, -7 * MAX_WEEKS_BACK)}
          />
          <WeeklyReviewReflection key={data.weekStart} weekStart={data.weekStart} existing={data.reflection} />
        </div>
      ) : (
        <div className="ep-card" style={{ padding: "20px 18px" }} role="alert">
          <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--ep-warn)", display: "flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={15} />{" "}{t("Impossible de charger ta semaine")}
          </p>
          <p style={{ margin: "6px 0 0", fontSize: 12, color: "var(--ep-muted)", lineHeight: 1.5 }}>
            {t("Tes données sont intactes, c'est la lecture qui a échoué. Recharge la page dans un instant.")}
          </p>
        </div>
      )}

      {/* Membre gratuit : invitation discrète à faire relire sa revue par un
          coach, sans jamais bloquer la revue elle-même. */}
      {!isSubscribed(profile) && (
        <Link
          href="/dashboard/client/abonnement"
          className="ep-card ep-press flex items-center justify-between gap-3"
          style={{ marginTop: 12, padding: "14px 18px", textDecoration: "none" }}
        >
          <div className="min-w-0">
            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--ep-ink)" }}>
              {t("Envoie ta revue à un coach chaque semaine")}
            </p>
            <p style={{ margin: "3px 0 0", fontSize: 11, color: "var(--ep-muted)", lineHeight: 1.45 }}>
              {t("Avec l'accompagnement, ton coach la lit et te répond avec tes ajustements.")}
            </p>
          </div>
          <ArrowRight size={16} style={{ color: "var(--ep-accent)", flexShrink: 0 }} />
        </Link>
      )}
    </div>
  );
}
