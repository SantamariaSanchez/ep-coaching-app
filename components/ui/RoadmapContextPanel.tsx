"use client";

import { useT } from "@/components/i18n/I18nProvider";
import type { RoadmapWithData } from "@/utils/roadmap";
import { todayInParis } from "@/lib/dates";

// Contexte road map partagé entre l'espace de conception programme
// (ProgramEditor) et diète (DietPlanManager) — ce qu'on construit ne doit
// jamais être déconnecté de la trajectoire déjà posée pour ce client.
export default function RoadmapContextPanel({
  roadmap,
  roadmapHref,
  subjectLabel,
  workTypeLabel = "ce que tu construis",
}: {
  roadmap: RoadmapWithData;
  roadmapHref?: string;
  subjectLabel: string;
  /** Ex. "ce programme", "cette diète" — utilisé dans le texte de repère en bas. */
  workTypeLabel?: string;
}) {
  const t = useT();
  if (!roadmap.roadmap) {
    return (
      <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-4">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
          {t("Road map")}
        </p>
        <p className="text-[11px] text-(--ep-muted)">
          {t("Pas de road map posée pour")}{" "}{subjectLabel}. {workTypeLabel}{" "}{t("n'est rattaché à aucune trajectoire déclarée.")}
          {roadmapHref && (
            <>
              {" "}
              <a href={roadmapHref} className="text-(--ep-accent) hover:text-(--ep-accent-hi) underline">
                {t("En créer une")}
              </a>
              .
            </>
          )}
        </p>
      </div>
    );
  }

  // MASTERCLASS.md Axe L : UTC, pas Paris.
  const today = todayInParis();
  const currentPhase =
    roadmap.phases.find((p) => p.start_date <= today && today <= p.end_date) ??
    [...roadmap.phases].sort((a, b) => b.end_date.localeCompare(a.end_date))[0] ??
    null;
  const upcomingObjectives = roadmap.objectives
    .filter((o) => !o.is_achieved)
    .sort((a, b) => a.target_date.localeCompare(b.target_date))
    .slice(0, 3);

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
          {t("Road map de")}{" "}{subjectLabel}
        </p>
        {roadmapHref && (
          <a href={roadmapHref} className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/60">
            {t("Voir la road map complète")}
          </a>
        )}
      </div>
      {currentPhase ? (
        <p className="text-xs text-(--ep-strong) mb-1">
          <span className="font-semibold">{t("Phase en cours :")}{" "}{currentPhase.label}</span>
          <span className="text-(--ep-muted)"> ({currentPhase.start_date} → {currentPhase.end_date})</span>
        </p>
      ) : (
        <p className="text-[11px] text-(--ep-muted) mb-1">{t("Aucune phase active actuellement dans la road map.")}</p>
      )}
      {currentPhase?.notes && <p className="text-[11px] text-(--ep-muted) leading-relaxed mb-2">{currentPhase.notes}</p>}
      {upcomingObjectives.length > 0 && (
        <div className="mt-2 pt-2 border-t border-(--ep-line)/15 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{t("Objectifs à venir")}</p>
          {upcomingObjectives.map((o) => (
            <p key={o.id} className="text-[11px] text-(--ep-muted)">
              {o.label} <span className="text-(--ep-muted)">({o.target_date})</span>
            </p>
          ))}
        </div>
      )}
      <p className="text-[11px] text-(--ep-muted) mt-2 leading-relaxed">
        {t("Ce que tu construis ci-dessous doit servir cette trajectoire, pas exister à côté.")}
      </p>
    </div>
  );
}
