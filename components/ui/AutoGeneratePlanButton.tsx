"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { Wand2, Loader2, ChevronDown, ChevronUp, Info } from "lucide-react";
import type { PlanSuggestions } from "@/app/dashboard/coach/clients/[id]/autogenerate/actions";
import type { ExerciseSuggestion } from "@/lib/plan-generator";

const PHASE_LABEL: Record<string, string> = {
  deficit: "Perte de gras (déficit)",
  maintenance: "Maintenance",
  surplus: "Prise de muscle",
};

function ExerciseChip({ ex }: { ex: ExerciseSuggestion }) {
  return (
    <div className="bg-(--ep-s2) border border-(--ep-line)/20 rounded-lg px-3 py-2">
      <p className="text-xs font-semibold text-(--ep-strong)">{ex.name}</p>
      <p className="text-[11px] text-(--ep-muted) mt-0.5">{ex.reason}</p>
    </div>
  );
}

export default function AutoGeneratePlanButton({
  clientId,
  hasIntake,
  generatePlanSuggestions,
}: {
  clientId: string;
  hasIntake: boolean;
  generatePlanSuggestions: (clientId: string) => Promise<PlanSuggestions>;
}) {
  const t = useT();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<PlanSuggestions | null>(null);
  const [expandedDay, setExpandedDay] = useState<number | null>(0);

  async function handleRun() {
    setRunning(true);
    const res = await generatePlanSuggestions(clientId);
    setRunning(false);
    setResult(res);
  }

  return (
    <div className="bg-gradient-to-br from-(--ep-s1) to-(--ep-s2) border border-(--ep-accent)/25 rounded-xl p-4 mb-6">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-(--ep-ink)/6 flex items-center justify-center flex-shrink-0">
          <Wand2 size={16} className="text-(--ep-accent)" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-(--ep-strong)">{t("Suggestions à partir de la fiche client")}</p>
          <p className="text-[11px] text-(--ep-muted) mt-0.5 leading-relaxed">
            {t("Calcule des objectifs nutrition indicatifs et propose plusieurs exercices possibles par groupe musculaire (jamais un seul choix imposé).")}{" "}<strong className="text-(--ep-ink)/60">{t("Rien n'est enregistré automatiquement.")}</strong>{" "}{t("C'est à toi de reporter ce qui te semble pertinent dans le calculateur TDEE ou l'éditeur de programme.")}
          </p>
          {!hasIntake && (
            <p className="text-[11px] text-amber-400 mt-2">{t("Remplis et enregistre la fiche client d'abord.")}</p>
          )}
          <button
            onClick={handleRun}
            disabled={running || !hasIntake}
            className="mt-3 flex items-center gap-1.5 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-40 text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest px-4 py-2.5 rounded-lg transition-colors"
          >
            {running ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
            {running ? t("Calcul…") : t("Voir des suggestions")}
          </button>

          {result?.error && <p className="text-[11px] text-red-400 mt-3"><Glyph value="⚠" /> {result.error}</p>}

          {result && !result.error && (
            <div className="mt-4 space-y-4">
              {result.warnings.map((w, i) => (
                <p key={i} className="text-[11px] text-amber-400"><Glyph value="⚠" /> {w}</p>
              ))}

              <div className="flex items-start gap-2 bg-(--ep-s2) border border-(--ep-line)/15 rounded-lg px-3 py-2.5">
                <Info size={12} className="text-(--ep-muted) flex-shrink-0 mt-0.5" />
                <p className="text-[11px] text-(--ep-muted) leading-relaxed">
                  {t("Tiré de ta bibliothèque selon niveau, catégorie et matériel à éviter. Vérifie toujours pour ce client.")}
                </p>
              </div>

              {result.nutrition && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2">
                    {t("Nutrition suggérée :")}{" "}{PHASE_LABEL[result.nutrition.phase]}
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: t("Kcal"), value: result.nutrition.calories },
                      { label: t("Prot."), value: `${result.nutrition.proteins}g` },
                      { label: t("Gluc."), value: `${result.nutrition.carbs}g` },
                      { label: t("Lip."), value: `${result.nutrition.fats}g` },
                    ].map((m) => (
                      <div key={m.label} className="bg-(--ep-s2) border border-(--ep-line)/20 rounded-lg px-2 py-2 text-center">
                        <p className="text-sm font-semibold text-(--ep-strong)">{m.value}</p>
                        <p className="text-[11px] text-(--ep-muted) uppercase tracking-wider">{m.label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.nutrition?.dietFramework && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2">
                    {t("Répartition conseillée sur la journée")}
                  </p>
                  <div className="border border-(--ep-line)/15 rounded-lg overflow-hidden">
                    {result.nutrition.dietFramework.meals.map((m) => (
                      <div key={m.name} className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] border-b border-(--ep-line)/10 last:border-b-0">
                        <span className="font-semibold text-(--ep-strong)">{t(m.name)}</span>
                        <span className="text-(--ep-muted)">
                          {m.calories} kcal · {m.proteins} g P · {m.carbs} g G · {m.fats} g L · {m.fiber} g {t("fibres")}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-(--ep-muted) mt-2 leading-relaxed">
                    <strong>{t("Protéines")}</strong> : {result.nutrition.dietFramework.proteinSources.join(", ")}.{" "}
                    <strong>{t("Féculents")}</strong> : {result.nutrition.dietFramework.carbSources.join(", ")}.{" "}
                    <strong>{t("Lipides")}</strong> : {result.nutrition.dietFramework.fatSources.join(", ")}.
                  </p>
                  <ul className="mt-2 space-y-1 text-[11px] text-(--ep-muted) leading-relaxed list-disc pl-4">
                    {result.nutrition.dietFramework.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                    {result.nutrition.dietFramework.warnings.map((w) => (
                      <li key={w} className="text-(--ep-ink)/70">{w}</li>
                    ))}
                  </ul>
                  {result.nutrition.dietFramework.watch.length > 0 && (
                    <div className="mt-2">
                      <p className="text-[11px] font-semibold text-(--ep-muted) mb-1">{t("Points de vigilance")}</p>
                      <ul className="space-y-0.5 text-[11px] text-(--ep-muted) leading-relaxed list-disc pl-4">
                        {result.nutrition.dietFramework.watch.map((w) => (
                          <li key={w.label}><strong>{w.label}</strong> : {w.advice}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {result.program && result.program.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2">
                    {t("Pistes d'exercices par jour")}
                  </p>
                  <div className="space-y-2">
                    {result.program.map((day, i) => (
                      <div key={day.dayLabel} className="border border-(--ep-line)/15 rounded-lg overflow-hidden">
                        <button
                          onClick={() => setExpandedDay(expandedDay === i ? null : i)}
                          aria-expanded={expandedDay === i}
                          className="w-full flex items-center justify-between px-3 py-2 bg-(--ep-s2) text-left"
                        >
                          <span className="text-xs font-semibold text-(--ep-strong)">{day.dayLabel}</span>
                          {expandedDay === i ? (
                            <ChevronUp size={13} className="text-(--ep-muted)" />
                          ) : (
                            <ChevronDown size={13} className="text-(--ep-muted)" />
                          )}
                        </button>
                        {expandedDay === i && (
                          <div className="p-3 space-y-3">
                            {day.groups.map((g) => (
                              <div key={g.group}>
                                <p className="text-[11px] font-semibold text-(--ep-muted) mb-1.5">{g.group}</p>
                                <div className="grid sm:grid-cols-2 gap-1.5">
                                  {[...g.compound, ...g.isolation].map((ex) => (
                                    <ExerciseChip key={ex.name} ex={ex} />
                                  ))}
                                  {g.compound.length === 0 && g.isolation.length === 0 && (
                                    <p className="text-[11px] text-(--ep-muted) italic">{t("Aucun exercice disponible pour ce groupe.")}</p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.roadmap && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2">
                    {t("Road map suggérée")}
                  </p>
                  <div className="bg-(--ep-s2) border border-(--ep-line)/20 rounded-lg px-3 py-2.5 space-y-1.5">
                    {result.roadmap.phases.map((p) => (
                      <p key={p.label} className="text-xs text-(--ep-strong)">
                        <strong>{p.label}</strong> : {p.start_date} → {p.end_date}
                      </p>
                    ))}
                    {result.roadmap.objectives.map((o) => (
                      <p key={o.label} className="text-[11px] text-(--ep-muted)">
                        <Glyph value="🎯" /> {o.label}{" "}{t(": objectif")}{" "}{o.term === "short" ? t("court terme") : t("long terme")}{" "}{t("pour")}{" "}{o.target_date}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
