"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Ruler } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import DateField from "@/components/ui/DateField";
import Sheet from "@/components/ui/Sheet";
import type { Measurement } from "@/utils/measurements";
import { todayInParis } from "@/lib/dates";
import { safeAction } from "@/lib/safe-action";
import { MEASURES, latestMeasures, type MeasureKey } from "@/lib/measures-view";
import { frNumber } from "@/lib/fr-number";

export type LogMeasurementInput = {
  measuredAt: string;
  weight: number | null;
  waist: number | null;
  hips: number | null;
  chest: number | null;
  shoulders: number | null;
  armRelaxed: number | null;
  armFlexed: number | null;
  forearm: number | null;
  thigh: number | null;
  calf: number | null;
  abdomen: number | null;
  neck: number | null;
  bodyFat?: number | null;
  bodyFatMethod?: string | null;
  notes: string | null;
};

// Un 15 % à la balance et un 15 % au DEXA ne se comparent pas : la méthode
// reste avec chaque prise.
const METHODS = [["balance", "Balance"], ["pince", "Pince"], ["dexa", "DEXA"], ["estimation", "À l'œil"]] as const;

const num = (v?: string) => {
  const n = parseFloat((v ?? "").trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const day = (d: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(d + "T12:00:00"));
const show = (n: number) => frNumber(n, { maximumFractionDigits: 1 });

/** Une ligne : la dernière mesure. La fiche montre où elle en est depuis le début, et en ajoute une. */
export default function MeasurementsSection({ measurements, logMeasurement, showCircumferences = true, showBodyFat = false }: {
  /** Triées du plus récent au plus ancien. */
  measurements: Measurement[];
  logMeasurement: (input: LogMeasurementInput) => Promise<{ error?: string }>;
  /** Choix de « Mon appli ». */
  showCircumferences?: boolean;
  showBodyFat?: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [more, setMore] = useState(false);
  const [values, setValues] = useState<Partial<Record<MeasureKey, string>>>({});
  const [method, setMethod] = useState(measurements.find((m) => m.body_fat_method)?.body_fat_method ?? "balance");
  const [date, setDate] = useState(todayInParis);
  const [busy, setBusy] = useState(false);

  const fields = MEASURES.filter((f) => (f.key === "weight" ? true : f.key === "body_fat" ? showBodyFat : showCircumferences));
  const rows = latestMeasures(measurements, fields);
  const title = showCircumferences ? t("Mensurations") : t("Mesures");
  const main = rows.find((r) => r.key === "waist") ?? rows[0];
  const form = adding || rows.length === 0;

  async function save() {
    setBusy(true);
    const v = (k: MeasureKey) => num(values[k]);
    const res = await safeAction(() => logMeasurement({
      measuredAt: date, weight: v("weight"), waist: v("waist"), hips: v("hips"), chest: v("chest"), shoulders: v("shoulders"),
      armRelaxed: v("arm_relaxed"), armFlexed: v("arm_flexed"), forearm: v("forearm"), thigh: v("thigh"), calf: v("calf"), abdomen: v("abdomen"), neck: v("neck"),
      bodyFat: showBodyFat ? v("body_fat") : undefined, bodyFatMethod: showBodyFat && values.body_fat?.trim() ? method : undefined, notes: null,
    }));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setValues({});
    setAdding(false);
    setOpen(false);
    toast(t("Enregistré"));
    router.refresh();
  }

  return (
    <>
      <button type="button" className="ep-group-row" onClick={() => setOpen(true)}>
        <Ruler size={21} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
        <span className="ep-group-text"><strong>{title}</strong></span>
        <span className="ep-group-side">{main ? `${t(main.label)} ${show(main.value)} ${main.unit}` : t("Ajouter")}</span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </button>
      {open && (
        <Sheet
          label={title}
          onClose={() => { setOpen(false); setAdding(false); }}
          footer={form
            ? <button type="button" className="ep-btn-primary" style={{ width: "100%" }} disabled={busy || !Object.values(values).some((v) => num(v) != null)} onClick={() => void save()}>{t("Enregistrer")}</button>
            : <button type="button" className="ep-btn-primary" style={{ width: "100%" }} onClick={() => setAdding(true)}>{t("Nouvelle mesure")}</button>}
        >
          <h2 className="ep-sheet-title" style={{ paddingRight: 52, marginBottom: 16 }}>{title}</h2>
          {form ? (
            <>
              <DateField label={t("Date")} value={date} max={todayInParis()} onChange={setDate} />
              <div className="ep-measures">
                {fields.filter((f) => more || f.main).map((f) => (
                  <label key={f.key} className="ep-field">
                    <span>{t(f.label)}</span>
                    <span className="ep-unit"><input type="number" inputMode="decimal" step="0.1" className="ep-input" value={values[f.key] ?? ""} onChange={(e) => setValues((p) => ({ ...p, [f.key]: e.target.value }))} /><i>{f.unit}</i></span>
                  </label>
                ))}
              </div>
              {!more && fields.some((f) => !f.main) && <button type="button" className="ep-link-quiet" onClick={() => setMore(true)}>{t("Plus de mesures")}</button>}
              {showBodyFat && values.body_fat?.trim() && (
                <div className="ep-chips" style={{ marginTop: 16 }} role="group" aria-label={t("Masse grasse mesurée avec")}>
                  {METHODS.map(([v, l]) => <button key={v} type="button" aria-pressed={method === v} className="ep-chip" onClick={() => setMethod(v)}>{t(l)}</button>)}
                </div>
              )}
            </>
          ) : (
            <ul className="ep-group" data-inset>
              {rows.map((r) => (
                <li key={r.key} className="ep-group-row">
                  <span className="ep-group-text"><strong>{t(r.label)}</strong>{r.delta != null && r.delta !== 0 && <small>{r.delta > 0 ? "+" : "-"}{show(Math.abs(r.delta))} {r.unit} {t("depuis le")} {day(r.since!)}</small>}</span>
                  <span className="ep-group-side">{show(r.value)} {r.unit}</span>
                </li>
              ))}
            </ul>
          )}
        </Sheet>
      )}
    </>
  );
}
