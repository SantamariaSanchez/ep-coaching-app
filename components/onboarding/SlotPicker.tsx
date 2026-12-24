"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { formatLiveTime, formatParis, parisDateKey } from "@/lib/live-time";

export interface Slot { startsAt: string; durationMinutes: number }

/** Les jours en haut, les heures du jour dessous. */
export default function SlotPicker({ slots, value, onChange }: { slots: Slot[]; value: Slot | null; onChange: (s: Slot) => void }) {
  const t = useT();
  const days = [...new Set(slots.map((s) => parisDateKey(s.startsAt)))];
  const [day, setDay] = useState(days[0]);
  return (
    <>
      <div className="ep-slot-days">
        {days.map((d) => {
          const first = slots.find((s) => parisDateKey(s.startsAt) === d)!.startsAt;
          return (
            <button key={d} type="button" aria-pressed={d === day} aria-label={formatParis(first, { weekday: "long", day: "numeric", month: "long" })} onClick={() => setDay(d)}>
              {formatParis(first, { weekday: "short" }).replace(".", "")}<b>{Number(d.slice(8))}</b>
            </button>
          );
        })}
      </div>
      <div className="ep-slots" role="group" aria-label={t("Heures")}>
        {slots.filter((s) => parisDateKey(s.startsAt) === day).map((s) => (
          <button key={s.startsAt} type="button" aria-pressed={value?.startsAt === s.startsAt} onClick={() => onChange(s)}>{formatLiveTime(s.startsAt)}</button>
        ))}
      </div>
    </>
  );
}
