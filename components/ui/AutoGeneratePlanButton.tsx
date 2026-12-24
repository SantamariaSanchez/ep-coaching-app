"use client";

import { useState } from "react";
import { ChevronRight, Wand2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/ui/Sheet";
import type { PlanSuggestions } from "@/app/dashboard/coach/clients/[id]/autogenerate/actions";

const PHASE_LABEL: Record<string, string> = { deficit: "Perte de gras", maintenance: "Maintenance", surplus: "Prise de muscle" };
const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** Des idées calculées depuis sa fiche (chiffres, exercices, road map). Rien
 *  n'est enregistré : le coach reprend ce qu'il veut dans ses outils. */
export default function AutoGeneratePlanButton({ clientId, generatePlanSuggestions }: {
  clientId: string;
  generatePlanSuggestions: (clientId: string) => Promise<PlanSuggestions>;
}) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<PlanSuggestions | null>(null);

  async function show() {
    setOpen(true);
    if (plan) return;
    const res = await generatePlanSuggestions(clientId).catch(() => null);
    if (!res || res.error) { setOpen(false); toast(t(res?.error ?? "Impossible de calculer. Réessaie."), { error: true }); return; }
    setPlan(res);
  }

  const n = plan?.nutrition;
  const f = n?.dietFramework;
  return (
    <>
      <div className="ep-group ep-settings" style={{ marginBottom: 20 }}>
        <button type="button" className="ep-group-row" onClick={() => void show()}>
          <Wand2 size={21} strokeWidth={1.8} aria-hidden />
          <span className="ep-group-text"><strong>{t("Des idées pour son plan")}</strong></span>
          <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
        </button>
      </div>
      {open && (
        <Sheet label={t("Des idées pour son plan")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Des idées pour son plan")}</h2>
          {!plan ? <p className="ep-form-hint" style={{ marginTop: 16 }}>{t("Calcul…")}</p> : (
            <div className="ep-form" style={{ marginTop: 16 }}>
              {plan.warnings.length > 0 && <ul className="ep-bullets" data-warn>{plan.warnings.map((w) => <li key={w}>{t(w)}</li>)}</ul>}
              {n && (
                <section>
                  <div className="ep-sec-head"><h2>{t(PHASE_LABEL[n.phase])}</h2></div>
                  <dl className="ep-figures">
                    <div><dd>{n.calories}</dd><dt>kcal</dt></div>
                    <div><dd>{n.proteins} g</dd><dt>{t("protéines")}</dt></div>
                    <div><dd>{n.carbs} g</dd><dt>{t("glucides")}</dt></div>
                    <div><dd>{n.fats} g</dd><dt>{t("lipides")}</dt></div>
                  </dl>
                  {f && (
                    <>
                      <ul className="ep-group" data-inset data-plain style={{ marginTop: 16 }}>
                        {f.meals.map((m) => (
                          <li key={m.name} className="ep-group-row">
                            <span className="ep-group-text"><strong>{t(m.name)}</strong><small>{m.proteins} g {t("protéines")}, {m.carbs} g {t("glucides")}, {m.fats} g {t("lipides")}</small></span>
                            <span className="ep-group-side">{m.calories} kcal</span>
                          </li>
                        ))}
                      </ul>
                      <ul className="ep-bullets" style={{ marginTop: 14 }}>
                        {[...f.warnings, ...f.tips, ...f.watch.map((w) => `${w.label} : ${w.advice}`)].map((x) => <li key={x}>{x}</li>)}
                      </ul>
                    </>
                  )}
                </section>
              )}
              {plan.program?.map((d) => (
                <details key={d.dayLabel} className="ep-more">
                  <summary>{d.dayLabel}</summary>
                  <ul className="ep-group" data-inset data-plain>
                    {d.groups.filter((g) => g.compound.length + g.isolation.length > 0).map((g) => (
                      <li key={g.group} className="ep-group-row">
                        <span className="ep-group-text"><strong>{t(g.group)}</strong><small>{[...g.compound, ...g.isolation].map((x) => x.name).join(", ")}</small></span>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
              {plan.roadmap && (
                <section>
                  <div className="ep-sec-head"><h2>{t("Road map")}</h2></div>
                  <ul className="ep-group" data-inset data-plain>
                    {plan.roadmap.phases.map((p) => (
                      <li key={p.label} className="ep-group-row"><span className="ep-group-text"><strong>{p.label}</strong></span><span className="ep-group-side">{day(p.start_date)} - {day(p.end_date)}</span></li>
                    ))}
                    {plan.roadmap.objectives.map((o) => (
                      <li key={o.label} className="ep-group-row"><span className="ep-group-text"><strong>{o.label}</strong></span><span className="ep-group-side">{day(o.target_date)}</span></li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
