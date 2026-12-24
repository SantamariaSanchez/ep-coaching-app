"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import Link from "next/link";
import {
  Gauge, Target, Compass, LayoutGrid, Layers, Network, CheckSquare,
  Sparkles, GraduationCap, ArrowRight,
} from "lucide-react";
import type { RoadmapHorizon } from "@/lib/coach-roadmap";
import { FUNNEL_STAGES, BUSINESS_CHECKLIST } from "@/lib/coach-business";
import type { BusinessGoal } from "@/lib/coach-business-goals";
import type { BusinessCanvas } from "@/lib/coach-business-canvas";
import type { NetworkContact } from "@/lib/coach-network";
import BusinessDashboard from "./BusinessDashboard";
import BusinessGoals from "./BusinessGoals";
import BusinessCanvasEditor from "./BusinessCanvasEditor";
import NetworkTracker from "./NetworkTracker";
import RoadmapPlanner, { type RoadmapMilestone } from "./RoadmapPlanner";
import BusinessChecklist from "./BusinessChecklist";

// Hub "Développer mon business" (Axe 6, passe "masterclass" 2026-09-09) —
// demande directe : "pas juste un petit onglet avec des cases à cocher
// mais une incroyable architecture... plein plein de fonctionnalités".
// 7 sections réelles plutôt qu'une page qui défile à l'infini : chacune se
// suffit à elle-même, un onglet grille (même esprit que ClientProfileTabs)
// plutôt qu'une navigation cachée dans un menu.

const TABS = [
  { key: "dashboard", label: "Tableau de bord", icon: Gauge },
  { key: "objectifs", label: "Objectifs", icon: Target },
  { key: "roadmap", label: "Roadmap", icon: Compass },
  { key: "canvas", label: "Modèle éco.", icon: LayoutGrid },
  { key: "funnel", label: "Funnel", icon: Layers },
  { key: "reseau", label: "Réseau", icon: Network },
  { key: "checklist", label: "Marque perso", icon: CheckSquare },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function BusinessHub({
  activeClientsCount,
  newClientsThisMonth,
  revenueThisMonth,
  goalsWithProgress,
  initialVisions,
  initialMilestones,
  canvas,
  networkContacts,
  checklistDone,
}: {
  activeClientsCount: number;
  newClientsThisMonth: number;
  revenueThisMonth: number;
  goalsWithProgress: { goal: BusinessGoal; currentValue: number }[];
  initialVisions: Partial<Record<RoadmapHorizon, string>>;
  initialMilestones: RoadmapMilestone[];
  canvas: BusinessCanvas | null;
  networkContacts: NetworkContact[];
  checklistDone: string[];
}) {
  const t = useT();
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");

  const activeGoals = goalsWithProgress.filter((g) => g.goal.status === "active");
  const nearestGoal =
    [...activeGoals]
      .filter((g) => g.goal.target_date)
      .sort((a, b) => (a.goal.target_date! < b.goal.target_date! ? -1 : 1))[0] ??
    activeGoals[0] ??
    null;

  const roadmapMilestonesDone = initialMilestones.filter((m) => m.done).length;
  const networkActiveCount = networkContacts.filter((c) => c.status === "actif").length;

  return (
    <div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 mb-5">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex-shrink-0 inline-flex items-center gap-1.5 min-h-10 px-3 rounded-full border whitespace-nowrap transition-colors ${
              activeTab === key
                ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                : "bg-(--ep-s1) border-(--ep-line)/20 text-(--ep-muted) hover:border-(--ep-line)/40 hover:text-(--ep-ink)/70"
            }`}
          >
            <Icon size={14} strokeWidth={activeTab === key ? 2.2 : 1.7} />
            <span className="text-[12px] font-semibold">{label}</span>
          </button>
        ))}
      </div>

      {/*
        Repasse 2026-09-15 : même piège de démontage déjà trouvé et corrigé
        ailleurs ce jour-là (MASTERCLASS.md Axe BW) — le canvas business
        annonce lui-même "s'enregistre tout seul quand tu cliques ailleurs"
        (autosave sur blur), un démontage en plein milieu d'une saisie
        pourrait couper cet autosave avant qu'il ne se déclenche. Les 7
        onglets restent désormais montés en permanence, seule la
        visibilité change.
      */}
      <div hidden={activeTab !== "dashboard"}>
        <BusinessDashboard
          activeClientsCount={activeClientsCount}
          newClientsThisMonth={newClientsThisMonth}
          revenueThisMonth={revenueThisMonth}
          checklistDone={checklistDone.length}
          checklistTotal={BUSINESS_CHECKLIST.length}
          roadmapMilestonesDone={roadmapMilestonesDone}
          roadmapMilestonesTotal={initialMilestones.length}
          nearestGoal={nearestGoal}
          networkActiveCount={networkActiveCount}
          networkTotalCount={networkContacts.length}
          onNavigate={(tab) => setActiveTab(tab as TabKey)}
        />
      </div>

      <div hidden={activeTab !== "objectifs"}>
        <BusinessGoals goalsWithProgress={goalsWithProgress} />
      </div>

      <div hidden={activeTab !== "roadmap"}>
        <RoadmapPlanner initialVisions={initialVisions} initialMilestones={initialMilestones} />
      </div>

      <div hidden={activeTab !== "canvas"}>
        <BusinessCanvasEditor canvas={canvas} />
      </div>

      <div hidden={activeTab !== "funnel"}>
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span />
          <Link
            href="/dashboard/coach/studio"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) flex-shrink-0"
          >
            <Sparkles size={12} />{" "}{t("Ouvrir le Studio")}{" "}<ArrowRight size={11} />
          </Link>
        </div>
        <div className="space-y-3">
          {FUNNEL_STAGES.map((stage) => (
            <div key={stage.key} className="ep-card" style={{ padding: "18px 20px" }}>
              <p className="text-sm font-semibold text-(--ep-strong) mb-3">{stage.label}</p>
              <div className="grid sm:grid-cols-3 gap-2">
                {stage.formats.map((f, i) => (
                  <div key={i} className="bg-(--ep-s2) border border-(--ep-line)/15 rounded-lg px-3 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) mb-1">{f.platform} · {f.format}</p>
                    <p className="text-[11px] text-(--ep-muted) leading-relaxed">{f.idea}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div hidden={activeTab !== "reseau"}>
        <NetworkTracker contacts={networkContacts} />
      </div>

      <div hidden={activeTab !== "checklist"}>
        <div>
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span />
            <Link
              href="/dashboard/coach/moi/formations"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) flex-shrink-0"
            >
              <GraduationCap size={12} />{" "}{t("ENTREPRENARIAL SECRET")}{" "}<ArrowRight size={11} />
            </Link>
          </div>
          <BusinessChecklist initialDone={checklistDone} />
        </div>
      </div>
    </div>
  );
}
