import { recentWeighs } from "@/lib/weigh-up";
import { isMaternity } from "@/lib/maternity";
import { ensureOuraNightSynced } from "@/lib/oura-sync";
import { getLocale, getT } from "@/lib/i18n-server";
import { intlLocale } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase-server";
import { getUser } from "@/utils/auth";
import { getClientDailyLogs } from "@/utils/daily-logs";
import { getActiveDietPlan } from "@/utils/nutrition";
import BilanDayPicker from "@/components/ui/BilanDayPicker";
import { getAppSetup } from "@/lib/app-setup-server";
import { isWithinBilanBackfillWindow } from "@/lib/dates";
import { getTodayStepsActual } from "@/utils/steps";
import QuickBilan from "@/components/tracking/QuickBilan";
import BilanCollapse from "@/components/tracking/BilanCollapse";
import { isBilanDone } from "@/lib/bilan-quick";
import TrackingLevelPicker from "@/components/tracking/TrackingLevelPicker";
import WearableToggle from "@/components/tracking/WearableToggle";
import { ChevronDown } from "lucide-react";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import { bilanLayout, isWeighDay, nextWeighDayLabel } from "@/lib/tracking-profile";
import { setTrackingLevelAction, setWearableAction } from "@/app/actions/tracking";
import { nowInParis } from "@/lib/dates";
import BilanProgressView from "@/components/ui/BilanProgressLazy";
import { upsertDailyLog } from "./actions";
import { todayInParis } from "@/lib/dates";

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function fmt(dateStr: string, lang: string) {
  return capitalize(
    new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(dateStr + "T12:00:00"))
  );
}

export default async function ClientBilanPage({ searchParams }: { searchParams: Promise<{ jour?: string }> }) {
  // Session vérifiée sur place (utils/auth, signature locale) au lieu d'un
  // aller-retour au serveur d'authentification, et tout chargé en parallèle.
  const [t, user, { jour }, supabase] = await Promise.all([getT(), getUser(), searchParams, createServerSupabase()]);
  if (!user) redirect("/auth/client");

  // Un coach n'a pas de bilan "client" séparé du sien : sans cette
  // redirection, /dashboard/client/bilan chargeait quand même pour lui (les
  // daily_logs sont indexés par user id, pas par rôle) mais upsertDailyLog
  // (requireClient()) refusait ensuite l'enregistrement — la page semblait
  // fonctionner jusqu'au premier "Enregistrer", qui échouait silencieusement.

  // Le bilan quotidien (poids, sommeil, ressenti) est un outil de suivi
  // autonome accessible à tous les clients, gratuits ou coachés — c'est le
  // cœur du suivi de perte de poids en self-service. La progression
  // (tendances, moyennes globales, export) vit maintenant dans le même
  // écran plutôt que dans un onglet séparé qui montrait les mêmes données
  // autrement — voir components/ui/BilanProgressView.
  const today = todayInParis();
  // Bilan d'un jour passé (?jour=AAAA-MM-JJ, 30 jours max) : rattraper un
  // oubli avec exactement le même formulaire.
  const date = jour && /^\d{4}-\d{2}-\d{2}$/.test(jour) && isWithinBilanBackfillWindow(jour) ? jour : today;
  // Bague Oura connectée : la nuit arrive toute seule dans le bilan.
  await ensureOuraNightSynced(user.id, date);
  const [{ data: profile }, allLogs, autoSteps, activePlan, appSetup, tracking] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    getClientDailyLogs(user.id, 90),
    date === today ? getTodayStepsActual(user.id) : Promise.resolve(null),
    getActiveDietPlan(user.id),
    getAppSetup(user.id),
    getTrackingProfile(user.id),
  ]);
  if (profile?.role === "coach") redirect("/dashboard/coach/moi/bilan");
  const todayLog = allLogs.find((l) => l.log_date === date) ?? null;

  const layout = bilanLayout(tracking, appSetup.modules);
  const { isoDow } = nowInParis();
  const lastWeight = allLogs.find((l) => l.log_date < date && l.weight_morning != null)?.weight_morning ?? null;
  const weighs = isMaternity(appSetup.answers) ? [] : recentWeighs(allLogs, date);
  const lastSleep = allLogs.find((l) => l.log_date < date && l.sleep_hours != null)?.sleep_hours ?? null;

    // Fait = infos essentielles présentes (pas une simple ligne avec le poids).
  const doneToday = date === today && isBilanDone(todayLog, layout.minimum, isWeighDay(tracking, isoDow));

  const formBlock = (
    <div className="animate-scale-in">
      <QuickBilan
        key={date}
        today={date}
        existing={todayLog}
        action={upsertDailyLog}
        fields={layout.fields}
        extraFields={layout.extraFields}
        isWeighDay={date !== today || isWeighDay(tracking, isoDow)}
        nextWeighLabel={t(nextWeighDayLabel(tracking, isoDow) ?? "") || null}
        lastWeight={lastWeight} weighs={weighs}
        lastSleep={lastSleep}
        autoSteps={autoSteps}
        hasPlan={!!activePlan}
        trackerHref={date === today ? "/dashboard/client/nutrition" : `/dashboard/client/nutrition?jour=${date}`}
        tone={tracking.tone}
      />
    </div>
  );

  return (
    <div className="page-transition mx-auto px-4 pt-2 pb-24 md:pb-10" style={{ maxWidth: 1120 }}>
      <h1 className="sr-only">{t("Bilan")}, {fmt(date, intlLocale(await getLocale(user.id)))}</h1>
      <div style={{ marginBottom: 14 }}>
        <BilanDayPicker basePath="/dashboard/client/bilan" today={today} selected={date} logs={allLogs} />
      </div>

      {/* Mobile : le bilan du jour d'abord (c'est l'action), puis chiffres clés, puis courbes.
          Ordinateur : bilan du jour à gauche, chiffres clés et courbes à droite. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:gap-x-6 lg:items-start">

        <div className="order-1 lg:order-none lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-4 flex flex-col gap-4">
          <BilanCollapse key={date} doneAtLoad={doneToday}>{formBlock}</BilanCollapse>
        </div>

        <div className="order-3 lg:col-start-2 lg:row-start-1">
          <BilanProgressView logs={allLogs} exportHref={`/api/export/daily-logs/${user.id}`} />
          <details className="ep-disclosure ep-home-details">
            <summary><span className="ep-disclosure-text">{t("Réglages")}</span><ChevronDown size={18} className="ep-disclosure-chev" aria-hidden /></summary>
            <div className="flex flex-col gap-3 pb-3">
          <TrackingLevelPicker
            level={tracking.level}
            source={tracking.source}
            suggestion={tracking.suggestion}
            onPick={setTrackingLevelAction}
          />
          <WearableToggle value={tracking.wearable} onSet={setWearableAction} />
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
