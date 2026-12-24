"use client";

import { useEffect, useState } from "react";
import { ChevronRight, CircleCheck, CircleDashed, CircleX, Target } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import DateField from "@/components/ui/DateField";
import Sheet from "@/components/ui/Sheet";
import {
  PHASE_DEFAULT_WEEKS,
  PHASE_DESCRIPTIONS,
  PHASE_LABELS,
  PHASE_ORDER,
  phaseWeekNumber,
  type AdherenceSignal,
  type CoachingPhase,
  type CoachingPhaseHistoryEntry,
  type CoachingPhaseState,
  type PhaseSuggestion,
} from "@/lib/coaching-phase-helpers";
import { advanceCoachingPhase, getCoachingPhaseHistoryAction, initCoachingPhase, undoCoachingPhase, updateCoachingPhaseDetails } from "@/app/dashboard/coach/clients/[id]/coaching-phase/actions";
import { safeAction } from "@/lib/safe-action";

const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** Phase de coaching : une ligne, le détail dans la fiche. Réservé au coach,
 *  jamais montré à la cliente. Le système propose, le coach décide. */
export default function CoachingPhasePanel({ clientId, phase, signals, suggestions }: {
  clientId: string;
  phase: CoachingPhaseState | null;
  signals: AdherenceSignal[];
  suggestions: PhaseSuggestion[];
}) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<CoachingPhase>(phase?.phase ?? "calibrage");
  const [start, setStart] = useState("");
  const [weeks, setWeeks] = useState("");
  const [note, setNote] = useState("");
  const [history, setHistory] = useState<CoachingPhaseHistoryEntry[] | null>(null);
  useEffect(() => { if (open && phase && !history) void getCoachingPhaseHistoryAction(clientId).then(setHistory); }, [open, phase, history, clientId]);

  const same = !!phase && target === phase.phase;

  function show() {
    setTarget(phase?.phase ?? "calibrage");
    setStart(phase?.since.slice(0, 10) ?? "");
    setWeeks(phase?.plannedWeeks ? String(phase.plannedWeeks) : "");
    setNote("");
    setOpen(true);
  }
  function pick(p: CoachingPhase) {
    setTarget(p);
    const back = p === phase?.phase;
    setStart(back ? phase!.since.slice(0, 10) : "");
    setWeeks(back ? (phase!.plannedWeeks ? String(phase!.plannedWeeks) : "") : String(PHASE_DEFAULT_WEEKS[p]));
  }
  async function run(action: () => Promise<{ error?: string }>, done: (res: { error?: string }) => void) {
    setBusy(true);
    const res = await safeAction(action);
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setHistory(null);
    setOpen(false);
    done(res);
  }
  const plannedWeeks = weeks.trim() === "" ? null : Number(weeks);

  function save() {
    if (!phase) { void run(() => initCoachingPhase(clientId), () => toast(t("Calibrage démarré"))); return; }
    if (same) { void run(() => updateCoachingPhaseDetails(clientId, { startedOn: start || null, plannedWeeks }), () => toast(t("Enregistré"))); return; }
    change();
  }
  function change() {
    const to = target;
    void run(() => advanceCoachingPhase(clientId, to, note || undefined, { startedOn: same ? null : start || null, plannedWeeks }), (res) => {
      const id = (res as { newId?: string }).newId;
      toast(`${t("Phase")} ${t(PHASE_LABELS[to]).toLowerCase()}`, id ? { actionLabel: t("Annuler"), onAction: () => void safeAction(() => undoCoachingPhase(clientId, id)).then((r) => { if (r.error) toast(t(r.error), { error: true }); }) } : undefined);
    });
  }

  return (
    <>
      <button type="button" className="ep-group-row" onClick={show}>
        <Target size={21} strokeWidth={1.8} aria-hidden />
        <span className="ep-group-text"><strong>{t("Phase")}</strong></span>
        <span className="ep-group-side">
          {phase ? `${t(PHASE_LABELS[phase.phase])}, ${t("semaine")} ${phase.plannedWeeks ? `${Math.min(phaseWeekNumber(phase.since), phase.plannedWeeks)}/${phase.plannedWeeks}` : phaseWeekNumber(phase.since)}` : t("À démarrer")}
        </span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </button>
      {open && (
        <Sheet
          label={t("Phase")}
          onClose={() => setOpen(false)}
          footer={
            <button type="button" className="ep-btn-primary" style={{ width: "100%" }} disabled={busy} onClick={save}>
              {!phase ? t("Démarrer le calibrage") : same ? t("Enregistrer") : `${t("Passer en")} ${t(PHASE_LABELS[target]).toLowerCase()}`}
            </button>
          }
        >
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Phase")}</h2>
          <div className="ep-form" style={{ marginTop: 16 }}>
            <div>
              {phase && (
                <div className="ep-seg" role="radiogroup" aria-label={t("Phase")}>
                  {PHASE_ORDER.map((p) => <button key={p} type="button" role="radio" aria-checked={target === p} onClick={() => pick(p)}>{t(PHASE_LABELS[p])}</button>)}
                </div>
              )}
              <p className="ep-form-hint" style={phase ? { marginTop: 12 } : { margin: 0 }}>{t(PHASE_DESCRIPTIONS[target])}</p>
            </div>
            {same && phase.phase === "calibrage" && signals.length > 0 && (
              <ul className="ep-group" data-inset>
                {signals.map((s) => (
                  <li key={s.id} className="ep-group-row">
                    {s.ok === null ? <CircleDashed size={20} className="ep-group-icon" aria-hidden /> : s.ok ? <CircleCheck size={20} className="ep-group-icon" style={{ color: "var(--ep-ok)" }} aria-hidden /> : <CircleX size={20} className="ep-group-icon" style={{ color: "var(--ep-bad)" }} aria-hidden />}
                    <span className="ep-group-text"><strong>{t(s.label)}</strong><small>{t(s.detail)}</small></span>
                  </li>
                ))}
              </ul>
            )}
            {same && suggestions.map((s) => <p key={s.id} className="ep-form-hint" style={{ margin: 0 }}>{t(s.text)}</p>)}
            {phase && (
              <div className="ep-field-pair">
                <div className="ep-field"><span>{t("Début")}</span><DateField label={t("Début")} value={start} onChange={setStart} placeholder={t("Aujourd'hui")} /></div>
                <label className="ep-field"><span>{t("Semaines prévues")}</span><input className="ep-input" type="number" inputMode="numeric" min={1} max={52} value={weeks} onChange={(e) => setWeeks(e.target.value)} /></label>
              </div>
            )}
            {phase && !same && <label className="ep-field"><span>{t("Note")}</span><input className="ep-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Pourquoi maintenant")} /></label>}
          </div>
          {same && <button type="button" className="ep-btn-secondary" style={{ width: "100%", marginTop: 16 }} disabled={busy} onClick={change}>{t("Repartir sur un nouveau bloc")}</button>}
          {history && history.length > 1 && (
            <ul className="ep-group" data-inset data-plain style={{ marginTop: 18 }}>
              {history.map((h) => (
                <li key={h.id} className="ep-group-row">
                  <span className="ep-group-text"><strong>{t(PHASE_LABELS[h.phase])}</strong>{h.note && <small>{h.note}</small>}</span>
                  <span className="ep-group-side">{day(h.started_at)}{h.ended_at ? ` - ${day(h.ended_at)}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </Sheet>
      )}
    </>
  );
}
