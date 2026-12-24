"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Sheet from "@/components/ui/Sheet";
import TimeField from "@/components/ui/TimeField";
import { addAvailabilityRules, deleteAvailabilityRule, type AvailabilityRule } from "@/app/dashboard/coach/live/actions";
import { hhmmToMinutes } from "@/lib/live-time";
import { safeAction } from "@/lib/safe-action";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const DURATIONS = [15, 30, 45, 60];
const slots = (from: string, to: string, min: number) => Math.max(0, Math.floor((hhmmToMinutes(to.slice(0, 5)) - hhmmToMinutes(from.slice(0, 5))) / min));
const hm = (s: string) => s.slice(0, 5);

/** La semaine type : un jour par ligne, ses heures à côté, « + » pour ouvrir. */
export default function AvailabilityManager({ initialRules }: { initialRules: AvailabilityRule[] }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [days, setDays] = useState<number[] | null>(null);
  const [from, setFrom] = useState("17:00");
  const [to, setTo] = useState("20:00");
  const [min, setMin] = useState(45);
  const [busy, setBusy] = useState(false);
  const rules = initialRules.filter((r) => !gone.has(r.id));
  const n = slots(from, to, min);

  async function add() {
    if (!days?.length) return;
    setBusy(true);
    const res = await safeAction(() => addAvailabilityRules({ daysOfWeek: days, startTime: from, endTime: to, slotDurationMinutes: min }));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setDays(null);
    router.refresh();
  }
  async function remove(r: AvailabilityRule) {
    setGone((g) => new Set(g).add(r.id));
    const res = await safeAction(() => deleteAvailabilityRule(r.id));
    if (res.error) { setGone((g) => { const x = new Set(g); x.delete(r.id); return x; }); toast(t(res.error), { error: true }); return; }
    toast(t("Retiré"), {
      onAction: () => void safeAction(() => addAvailabilityRules({ daysOfWeek: [r.day_of_week], startTime: hm(r.start_time), endTime: hm(r.end_time), slotDurationMinutes: r.slot_duration_minutes })).then(() => router.refresh()),
    });
    router.refresh();
  }
  const [hold, holdMenu] = useHoldMenu<AvailabilityRule>((r) => ({
    title: `${t(DAYS[r.day_of_week - 1])}, ${hm(r.start_time)} ${t("à")} ${hm(r.end_time)}`,
    actions: [{ label: "Retirer", icon: Trash2, danger: true, run: () => void remove(r) }],
  }));

  return (
    <>
      <div className="ep-group">
        {DAYS.map((label, i) => {
          const list = rules.filter((r) => r.day_of_week === i + 1).sort((a, b) => a.start_time.localeCompare(b.start_time));
          return (
            <div key={label} className="ep-group-row ep-avail" data-off={list.length === 0 || undefined}>
              <strong>{t(label)}</strong>
              <span>
                {list.map((r) => (
                  <button key={r.id} type="button" {...hold(r)} onClick={() => void remove(r)} aria-label={`${t("Retirer")} ${hm(r.start_time)} ${t("à")} ${hm(r.end_time)}`} title={t("Retirer")}>
                    {hm(r.start_time)} {t("à")} {hm(r.end_time)}<small>{slots(r.start_time, r.end_time, r.slot_duration_minutes)} × {r.slot_duration_minutes} min</small>
                  </button>
                ))}
              </span>
              <button type="button" className="ep-round-btn" onClick={() => setDays([i + 1])} aria-label={`${t("Ouvrir des heures")}, ${t(label)}`}><Plus size={20} aria-hidden /></button>
            </div>
          );
        })}
      </div>
      {holdMenu}
      {days && (
        <Sheet label={t("Ouvrir des heures")} onClose={() => setDays(null)} footer={<button type="button" className="ep-btn-primary w-full" disabled={busy || days.length === 0 || n === 0} onClick={() => void add()}>{n === 0 ? t("Choisis une heure de fin plus tard") : `${t("Ouvrir")} ${n * days.length} ${t(n * days.length > 1 ? "créneaux" : "créneau")}`}</button>}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Ouvrir des heures")}</h2>
          <div className="ep-form" style={{ marginTop: 20, gap: 16 }}>
            <div className="ep-daypick" role="group" aria-label={t("Jours")}>
              {DAYS.map((d, i) => <button key={d} type="button" aria-label={t(d)} aria-pressed={days.includes(i + 1)} onClick={() => setDays(days.includes(i + 1) ? days.filter((x) => x !== i + 1) : [...days, i + 1])}>{t(d).charAt(0)}</button>)}
            </div>
            <div className="ep-live-when">
              <TimeField value={from} onChange={setFrom} label={t("Heure de début")} />
              <span>{t("à")}</span>
              <TimeField value={to} onChange={setTo} label={t("Heure de fin")} />
            </div>
            <div className="ep-chips" data-flush role="group" aria-label={t("Durée d'un appel")}>
              {DURATIONS.map((m) => <button key={m} type="button" className="ep-chip ep-chip-field" aria-pressed={min === m} onClick={() => setMin(m)}>{m} min</button>)}
            </div>
          </div>
        </Sheet>
      )}
    </>
  );
}
