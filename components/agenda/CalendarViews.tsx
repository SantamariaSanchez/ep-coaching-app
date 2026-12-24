"use client";

// Le mois et l'année (24/12/2026, « un agenda complet sur une année »). Le mois
// montre ce qui n'arrive pas tous les jours : rendez-vous, séances, ce qui a une
// date. L'année sert à sauter à un jour. Un tap ouvre la journée.

import { useMemo } from "react";
import { blockKind } from "@/lib/agenda-engine";
import { isBlockOnDate } from "@/lib/agenda-day";
import type { ScheduleBlock } from "@/utils/agenda";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const dow = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;

/** Les cases d'un mois, du lundi au dimanche ; null hors du mois. */
export function monthCells(year: number, month: number): (string | null)[] {
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const first = dow(iso(year, month, 1));
  const cells: (string | null)[] = [...Array<null>(first - 1).fill(null), ...Array.from({ length: count }, (_, i) => iso(year, month, i + 1))];
  while (cells.length % 7) cells.push(null);
  return cells;
}

interface Common {
  blocks: ScheduleBlock[];
  today: string;
  locale: string;
  colorOf: (b: ScheduleBlock) => string;
  onDay: (date: string) => void;
}

function initials(locale: string): string[] {
  return Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))));
}

export function MonthView({ year, month, blocks, today, locale, colorOf, onDay }: Common & { year: number; month: number }) {
  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const shown = useMemo(() => {
    // Repas, trajets et ce qui revient tous les jours rempliraient chaque case.
    const often = new Map<string, number>();
    for (const b of blocks) if (!b.specific_date) often.set(b.label, (often.get(b.label) ?? 0) + 1);
    return blocks.filter((b) => {
      const kind = blockKind(b);
      if (kind === "repas" || kind === "trajet") return false;
      return !!b.specific_date || kind === "seance" || (often.get(b.label) ?? 0) < 5;
    });
  }, [blocks]);
  return (
    <div className="ep-cal">
      <div className="ep-cal-head" aria-hidden>{initials(locale).map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="ep-cal-grid">
        {cells.map((date, i) => {
          if (!date) return <span key={`v${i}`} className="ep-cal-void" />;
          const list = shown.filter((b) => isBlockOnDate(b, date, dow(date))).sort((a, b) => a.start_time.localeCompare(b.start_time));
          return (
            <button key={date} type="button" className="ep-cal-day" data-today={date === today || undefined} data-past={date < today || undefined} onClick={() => onDay(date)} aria-label={new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}>
              <b>{Number(date.slice(8))}</b>
              {list.slice(0, 4).map((b) => <span key={b.id} style={{ "--hue": colorOf(b) } as React.CSSProperties}><i />{b.start_time.slice(0, 5)} <em>{b.label.replace(/^Séance : /, "")}</em></span>)}
              {list.length > 4 && <small>+{list.length - 4}</small>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function YearView({ year, blocks, today, locale, onDay, onMonth }: Omit<Common, "colorOf"> & { year: number; onMonth: (month: number) => void }) {
  const dated = useMemo(() => {
    const m = new Set<string>();
    for (const b of blocks) {
      const kind = blockKind(b);
      if (b.specific_date && kind !== "repas" && kind !== "trajet") m.add(b.specific_date);
    }
    return m;
  }, [blocks]);
  return (
    <div className="ep-year">
      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
        <section key={m} data-now={today.startsWith(`${year}-${pad(m)}`) || undefined}>
          <button type="button" className="ep-year-name" onClick={() => onMonth(m)}>{new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(year, m - 1, 15)))}</button>
          <div className="ep-year-grid">
            {monthCells(year, m).map((date, i) => date
              ? <button key={date} type="button" data-today={date === today || undefined} data-has={dated.has(date) || undefined} onClick={() => onDay(date)} aria-label={date}>{Number(date.slice(8))}</button>
              : <span key={`v${i}`} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
