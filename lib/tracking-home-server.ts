import { recentWeighs, type WeighPoint } from "@/lib/weigh-up";
import { isMaternity } from "@/lib/maternity";
import { HABIT_RULES } from "@/lib/coaching-knowledge";
import "server-only";
import { formatHours, isBilanDone } from "@/lib/bilan-quick";
import { getClientDailyLogs } from "@/utils/daily-logs";
import { getStepSettings, getTodayStepsActual } from "@/utils/steps";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import { bilanLayout, isWeighDay, nextWeighDayLabel, type BilanField } from "@/lib/tracking-profile";
import { nowInParis, todayInParis } from "@/lib/dates";
import type { AppSetup } from "@/lib/app-setup";
import type { DailyLog } from "@/utils/daily-logs";
import { frNumber } from "./fr-number";

// Données de la saisie rapide de l'accueil : les 3 infos du jour selon le
// niveau de suivi (lib/tracking-profile.ts), pré-remplies avec la dernière
// valeur connue. Renvoie null si rien ne doit être demandé.

export interface HomeQuickData {
  today: string;
  existing: DailyLog | null;
  fields: BilanField[];
  minimum: BilanField[];
  isWeighDay: boolean;
  nextWeighLabel: string | null;
  lastWeight: number | null;
  weighs: WeighPoint[];
  lastSleep: number | null;
  autoSteps: number | null;
  stepGoal: number;
  tone: "encourageant" | "neutre" | "technique";
  doneAtLoad: boolean;
  summary: string;
  /** Alimentation en repas cochés, sans chiffres (niveau Simple, relation à l'alimentation). */
  nutritionHabits: boolean;
  /** Relation à la nourriture signalée : ni poids ni calories affichés. */
  noNumbers: boolean;
  /** Bague ou montre : elle compte à sa place, rien à saisir. */
  wearable: boolean;
}

export async function getHomeQuickData(userId: string, setup: AppSetup): Promise<HomeQuickData | null> {
  try {
    const [tracking, logs, autoSteps, stepSettings] = await Promise.all([getTrackingProfile(userId), getClientDailyLogs(userId, 14), getTodayStepsActual(userId).catch(() => null), getStepSettings(userId).catch(() => null)]);
    const today = todayInParis();
    const { isoDow } = nowInParis();
    const layout = bilanLayout(tracking, setup.modules);
    const weighToday = isWeighDay(tracking, isoDow);
    const fields = layout.minimum.filter((f) => f !== "poids" || weighToday);
    if (fields.length === 0) return null;
    const existing = logs.find((l) => l.log_date === today) ?? null;
    const done = isBilanDone(existing, fields, weighToday);
    const bits: string[] = [];
    if (existing?.weight_morning != null) bits.push(`${frNumber(Math.round(existing.weight_morning * 10) / 10)} kg`);
    if (existing?.energy != null) bits.push(`énergie ${existing.energy}/5`);
    if (existing?.sleep_hours != null) bits.push(`sommeil ${formatHours(existing.sleep_hours)}`);
    if (existing?.training_name) bits.push(existing.training_name === "Repos" ? "repos" : "séance faite");
    return {
      today,
      existing,
      fields,
      minimum: fields,
      isWeighDay: weighToday,
      nextWeighLabel: nextWeighDayLabel(tracking, isoDow),
      lastWeight: logs.find((l) => l.log_date < today && l.weight_morning != null)?.weight_morning ?? null,
      weighs: weighToday && !isMaternity(setup.answers) ? recentWeighs(logs, today) : [],
      lastSleep: logs.find((l) => l.log_date < today && l.sleep_hours != null)?.sleep_hours ?? null,
      autoSteps: autoSteps ?? null,
      stepGoal: stepSettings?.daily_goal ?? HABIT_RULES.stepsTarget,
      tone: tracking.tone,
      doneAtLoad: done,
      summary: bits.join(", "),
      nutritionHabits: tracking.nutrition.detail === "habits",
      noNumbers: tracking.eatingSafety === "stop",
      wearable: tracking.wearable,
    };
  } catch {
    return null;
  }
}
