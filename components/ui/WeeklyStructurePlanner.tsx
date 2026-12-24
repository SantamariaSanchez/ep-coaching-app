"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { Plus, X, CalendarDays } from "lucide-react";
import { DAY_LABELS, type ScheduleBlock } from "@/utils/agenda-shared";
import type { DayRow } from "./ProgramEditor";
import { withAlpha } from "@/lib/theme-color";

// Avant de choisir un seul exercice, la première vraie décision de structure
// est : quels jours réels de la semaine ce client s'entraîne-t-il, compte
// tenu de ce qu'il fait déjà les autres jours (travail, sommeil, autres
// créneaux) ? Un nombre de séances/semaine abstrait ("fréquence : 4") ne dit
// rien de ça — cet outil croise directement les séances du programme avec
// l'agenda réel du client (schedule_blocks, déjà alimenté côté client) pour
// que le placement soit une vraie décision informée, pas une supposition.
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

function timeShort(t: string): string {
  return t.slice(0, 5);
}

export default function WeeklyStructurePlanner({
  scheduleBlocks,
  days,
  onSetWeekday,
  onAddDay,
  onRemoveDay,
  subjectLabel = "ce client",
}: {
  scheduleBlocks: ScheduleBlock[];
  days: DayRow[];
  onSetWeekday: (dayLocalId: string, weekday: number | null) => void;
  onAddDay: (weekday: number) => void;
  onRemoveDay: (dayLocalId: string) => void;
  subjectLabel?: string;
}) {
  const tr = useT();
  const unassigned = days.filter((d) => !d.weekday);

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
        <CalendarDays size={12} />
        {tr("Planification hebdomadaire")}
      </p>
      <p className="text-[11px] text-(--ep-muted) mb-4 leading-relaxed max-w-2xl">
        {tr("Place chaque séance sur un vrai jour de la semaine, en tenant compte de ce que")}{" "}{subjectLabel}{" "}{tr("fait déjà ce jour-là (travail, sommeil, autres créneaux, depuis son agenda). Un jour libre sur le papier peut être un mauvais jour dans les faits (rentre tard, dort peu la veille...).")}
      </p>

      {scheduleBlocks.length === 0 && (
        <p className="text-[11px] text-amber-300 italic mb-4">
          {tr("Ce client n'a pas encore renseigné son agenda (onglet Agenda), le placement ci-dessous se fait à l'aveugle pour l'instant.")}
        </p>
      )}

      <div className="overflow-x-auto pb-2">
        <div className="flex gap-3" style={{ minWidth: `${WEEKDAYS.length * 172}px` }}>
          {WEEKDAYS.map((wd) => {
            const blocksForDay = scheduleBlocks.filter((b) => b.day_of_week === wd).sort((a, b) => a.start_time.localeCompare(b.start_time));
            const daysForWeekday = days.filter((d) => d.weekday === wd);
            return (
              <div key={wd} className="w-40 flex-shrink-0 bg-(--ep-s2) border border-(--ep-line)/20 rounded-lg p-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) mb-2">
                  {DAY_LABELS[wd]}
                </p>

                {/* Agenda réel du client ce jour-là */}
                <div className="space-y-1 mb-2.5 min-h-[1px]">
                  {blocksForDay.map((b) => (
                    <div
                      key={b.id}
                      className="text-[11px] leading-tight px-1.5 py-1 rounded"
                      style={{ backgroundColor: `${withAlpha(b.color, "18")}`, color: b.color, border: `1px solid ${withAlpha(b.color, "40")}` }}
                    >
                      <span className="font-semibold">{timeShort(b.start_time)}-{timeShort(b.end_time)}</span> {b.label}
                    </div>
                  ))}
                </div>

                {/* Séances du programme déjà placées ici */}
                <div className="space-y-1.5 mb-2">
                  {daysForWeekday.map((d) => (
                    <div
                      key={d.localId}
                      className="flex items-center justify-between gap-1 bg-(--ep-accent)/10 border border-(--ep-accent)/30 rounded px-1.5 py-1"
                    >
                      <span className="text-[11px] font-semibold text-(--ep-strong) truncate">{d.day_label || tr("Séance")}</span>
                      <button
                        type="button"
                        onClick={() => onSetWeekday(d.localId, null)}
                        title={tr("Détacher de ce jour")} aria-label={tr("Détacher de ce jour")}
                        className="text-(--ep-muted) hover:text-red-400 flex-shrink-0"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onAddDay(wd)}
                  className="w-full flex items-center justify-center gap-1 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/60 border border-dashed border-(--ep-line)/25 hover:border-(--ep-line)/45 rounded transition-colors"
                >
                  <Plus size={10} />
                  {tr("Séance")}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {unassigned.length > 0 && (
        <div className="mt-4 pt-4 border-t border-(--ep-line)/15">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-300 mb-2">
            {tr("Séances pas encore placées sur un jour précis")}
          </p>
          <div className="flex flex-wrap gap-2">
            {unassigned.map((d) => (
              <div key={d.localId} className="flex items-center gap-1.5 bg-(--ep-s2) border border-amber-500/25 rounded-lg px-2 py-1.5">
                <span className="text-[11px] font-semibold text-(--ep-strong)">{d.day_label || tr("Séance")}</span>
                <Select
                  value=""
                  onChange={(e) => e.target.value && onSetWeekday(d.localId, parseInt(e.target.value, 10))}
                  aria-label={`Placer ${d.day_label || "la séance"}`}
                  className="bg-(--ep-s1) border border-(--ep-line)/30 rounded px-1 py-0.5 text-[11px] text-(--ep-ink)/70 focus:outline-none"
                >
                  <option value="">{tr("Placer…")}</option>
                  {WEEKDAYS.map((wd) => (
                    <option key={wd} value={wd}>{DAY_LABELS[wd]}</option>
                  ))}
                </Select>
                <button
                  type="button"
                  onClick={() => onRemoveDay(d.localId)}
                  title={tr("Supprimer cette séance")} aria-label={tr("Supprimer cette séance")}
                  className="text-(--ep-muted) hover:text-red-400"
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
