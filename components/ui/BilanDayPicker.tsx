import Link from "next/link";
import { intlLocale } from "@/lib/i18n";
import { getLocale, getT } from "@/lib/i18n-server";
import { Check } from "lucide-react";
import BilanOtherDay from "./BilanOtherDay";
import type { DailyLog } from "@/utils/daily-logs";

// Choisir le jour du bilan (demande directe 2026-09-27 : "on peut pas faire
// les bilans d'hier, pas simple quand on a oublié de logger"). Les 7
// derniers jours en un tap, avec leur état, et n'importe quel jour des 30
// derniers via le champ date. Liens simples, aucun JavaScript nécessaire.

function shift(date: string, delta: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function bilanState(log: DailyLog | undefined): "complet" | "partiel" | "vide" {
  if (!log) return "vide";
  const morning = log.weight_morning != null && log.sleep_hours != null && log.sleep_rating != null;
  const evening = log.steps != null && log.digestion != null && log.stress != null && log.hunger != null;
  if (morning && evening) return "complet";
  return "partiel";
}

export default async function BilanDayPicker({ basePath, today, selected, logs }: { basePath: string; today: string; selected: string; logs: DailyLog[] }) {
  const [t, lang] = await Promise.all([getT(), getLocale()]);
  const locale = intlLocale(lang);
  const byDate = new Map(logs.map((l) => [l.log_date, l]));
  const days = Array.from({ length: 7 }, (_, i) => shift(today, -6 + i));

  return (
    <div className="ep-day-pick">
      <ol className="ep-week" data-pick="true" aria-label={t("Choisir le jour")}>
        {days.map((d) => {
          const st = bilanState(byDate.get(d));
          const active = d === selected;
          const dt = new Date(`${d}T12:00:00`);
          return (
            <li key={d} data-today={d === today || undefined} data-done={st === "complet" || undefined} data-planned={st === "partiel" || undefined} data-picked={active || undefined}>
              <Link
                href={d === today ? basePath : `${basePath}?jour=${d}`}
                aria-current={active ? "date" : undefined}
                aria-label={`${new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(dt)}, ${t("bilan")} ${t(st)}`}
              >
                <span>{new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(dt)}</span>
                <i>{st === "complet" && !active ? <Check size={18} strokeWidth={3} aria-hidden /> : dt.getDate()}</i>
              </Link>
            </li>
          );
        })}
      </ol>
      <BilanOtherDay basePath={basePath} min={shift(today, -30)} max={today} value={selected} label={t("Choisir un autre jour")} />
    </div>
  );
}
