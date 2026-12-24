"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useTransition } from "react";
import { Plus, X, Target, Check, Trash2, ChevronDown, Minus } from "lucide-react";
import type { BusinessGoal, GoalMetricType } from "@/lib/coach-business-goals";
import {
  createBusinessGoal,
  updateManualGoalValue,
  setGoalStatus,
  deleteBusinessGoal,
} from "@/app/dashboard/coach/business/goals-actions";
import { safeAction } from "@/lib/safe-action";

// Objectifs business chiffrés (Axe 6, passe "masterclass" 2026-09-09) : le
// coach fixe un objectif avec une date, la progression se lit d'un coup
// d'oeil plutôt que de devoir se souvenir où il en est. "clients_actifs" et
// "revenu_mois" avancent tout seuls (données déjà réelles dans l'appli),
// "personnalisé" se met à jour à la main (ex. abonnés Instagram).

const METRIC_LABELS: Record<GoalMetricType, string> = {
  clients_actifs: "Clients actifs",
  revenu_mois: "Revenu du mois",
  custom: "Personnalisé",
};

function eur(n: number): string {
  return n.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + "€";
}

function formatValue(goal: BusinessGoal, value: number): string {
  if (goal.metric_type === "revenu_mois") return eur(value);
  if (goal.metric_type === "custom" && goal.unit) return `${value} ${goal.unit}`;
  return String(value);
}

function daysUntil(dateStr: string): number {
  const target = new Date(dateStr + "T12:00:00").getTime();
  return Math.ceil((target - Date.now()) / (24 * 60 * 60 * 1000));
}

function GoalCard({
  goal,
  currentValue,
}: {
  goal: BusinessGoal;
  currentValue: number;
}) {
  const t = useT();
  const [value, setValue] = useState(currentValue);
  const [busy, setBusy] = useState(false);
  const [isPending, startTransition] = useTransition();
  const pct = Math.min(100, Math.round((value / goal.target_value) * 100));
  const editable = goal.metric_type === "custom" && goal.status === "active";

  function adjust(delta: number) {
    const next = Math.max(0, value + delta);
    setValue(next);
    startTransition(async () => {
      const res = await safeAction(() => updateManualGoalValue(goal.id, next));
      if (res.error) setValue(value); // revert
    });
  }

  function complete() {
    setBusy(true);
    startTransition(async () => {
      await safeAction(() => setGoalStatus(goal.id, "done"));
      setBusy(false);
    });
  }

  function abandon() {
    setBusy(true);
    startTransition(async () => {
      await safeAction(() => setGoalStatus(goal.id, "abandoned"));
      setBusy(false);
    });
  }

  function remove() {
    setBusy(true);
    startTransition(async () => {
      // MASTERCLASS.md Axe B (repasse 2026-09-10) : `busy` n'était jamais
      // remis à false en cas d'échec — la carte se retrouvait figée à
      // moitié transparente indéfiniment (pas de crash, mais elle a l'air
      // à moitié supprimée sans jamais l'être vraiment). En cas de succès,
      // le parent démonte de toute façon la carte via la revalidation, donc
      // ce reset n'a d'effet visible que sur l'échec.
      const res = await safeAction(() => deleteBusinessGoal(goal.id));
      if (res.error) setBusy(false);
    });
  }

  const overdue = goal.target_date && goal.status === "active" && daysUntil(goal.target_date) < 0;

  return (
    <div className="ep-card" style={{ padding: "16px 18px", opacity: busy ? 0.5 : 1 }}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-(--ep-strong) truncate">{goal.title}</p>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mt-0.5">
            {METRIC_LABELS[goal.metric_type]}
            {goal.target_date && (
              <span className={overdue ? "text-(--ep-accent)" : ""}>
                {" "}
                · {overdue
                  ? `en retard de ${Math.abs(daysUntil(goal.target_date))}j`
                  : goal.status === "active"
                  ? `dans ${daysUntil(goal.target_date)}j`
                  : new Date(goal.target_date + "T12:00:00").toLocaleDateString("fr-FR")}
              </span>
            )}
          </p>
        </div>
        {goal.status === "active" ? (
          <div className="flex gap-1 flex-shrink-0">
            <button onClick={complete} title={t("Marquer terminé")} aria-label={t("Marquer terminé")} className="text-(--ep-muted) hover:text-green-400 p-1">
              <Check size={14} />
            </button>
            <button onClick={abandon} title={t("Abandonner")} aria-label={t("Abandonner")} className="text-(--ep-muted) hover:text-amber-400 p-1">
              <X size={14} />
            </button>
          </div>
        ) : (
          <button onClick={remove} title={t("Supprimer")} aria-label={t("Supprimer")} className="text-(--ep-muted) hover:text-red-400 p-1 flex-shrink-0">
            <Trash2 size={13} />
          </button>
        )}
      </div>

      <div className="h-2 bg-(--ep-s2) rounded-full overflow-hidden mb-1.5">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${pct}%`,
            background: goal.status === "done" ? "var(--ep-ok)" : pct >= 100 ? "var(--ep-ok)" : "var(--ep-accent)",
          }}
        />
      </div>

      <div className="flex items-center justify-between">
        <p className="text-[11px] text-(--ep-muted)">
          {formatValue(goal, value)} <span className="text-(--ep-muted)">/ {formatValue(goal, goal.target_value)}</span>
          <span className="ml-1.5 font-semibold text-(--ep-ink)/60">{pct}%</span>
        </p>
        {editable && (
          <div className="flex items-center gap-1">
            <button onClick={() => adjust(-1)} disabled={isPending} aria-label={t("Diminuer")} className="w-6 h-6 rounded-full border border-(--ep-line)/30 text-(--ep-muted) hover:text-(--ep-strong) flex items-center justify-center">
              <Minus size={11} />
            </button>
            <button onClick={() => adjust(1)} disabled={isPending} aria-label={t("Augmenter")} className="w-6 h-6 rounded-full border border-(--ep-line)/30 text-(--ep-muted) hover:text-(--ep-strong) flex items-center justify-center">
              <Plus size={11} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function NewGoalForm({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [title, setTitle] = useState("");
  const [metricType, setMetricType] = useState<GoalMetricType>("clients_actifs");
  const [unit, setUnit] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    const res = await createBusinessGoal({
      title,
      metric_type: metricType,
      unit: metricType === "custom" ? unit : null,
      target_value: Number(targetValue),
      target_date: targetDate || null,
    });
    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    onClose();
  }

  return (
    <div className="rounded-lg border border-(--ep-line)/25 bg-(--ep-s2) p-3.5 space-y-2.5 mb-3">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={t("Ex. 10 clients actifs avant la fin de l'année")}
        aria-label={t("Titre de l'objectif")}
        className="w-full bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) placeholder-(--ep-ink)/20 outline-none focus:border-(--ep-accent)/60"
      />
      <div className="flex gap-1.5">
        {(Object.keys(METRIC_LABELS) as GoalMetricType[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMetricType(m)}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-widest border"
            style={{
              background: metricType === m ? "rgba(var(--ep-accent-rgb),0.15)" : "transparent",
              borderColor: metricType === m ? "rgba(var(--ep-accent-rgb),0.5)" : "rgba(var(--ep-line-rgb),0.25)",
              color: metricType === m ? "var(--ep-strong)" : "var(--ep-muted)",
            }}
          >
            {METRIC_LABELS[m]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input
          type="number"
          min={1}
          value={targetValue}
          onChange={(e) => setTargetValue(e.target.value)}
          placeholder={metricType === "revenu_mois" ? t("Objectif en €") : t("Objectif chiffré")}
          aria-label={t("Valeur cible")}
          className="bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) placeholder-(--ep-ink)/20 outline-none focus:border-(--ep-accent)/60"
        />
        <input
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          aria-label={t("Date cible (optionnel)")}
          className="bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) outline-none focus:border-(--ep-accent)/60"
        />
      </div>
      {metricType === "custom" && (
        <input
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder={t("Unité (ex. abonnés, clients, avis)")}
          aria-label={t("Unité")}
          className="w-full bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) placeholder-(--ep-ink)/20 outline-none focus:border-(--ep-accent)/60"
        />
      )}
      {error && <p className="text-[11px] text-red-400">{t(error)}</p>}
      <div className="flex gap-2">
        <button onClick={onClose} className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-strong) px-2">
          {t("Annuler")}
        </button>
        <button
          onClick={handleSubmit}
          disabled={saving || !title.trim() || !targetValue}
          className="flex-1 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest rounded-lg py-2.5"
        >
          {saving ? t("Création…") : t("Créer l'objectif")}
        </button>
      </div>
    </div>
  );
}

export default function BusinessGoals({
  goalsWithProgress,
}: {
  goalsWithProgress: { goal: BusinessGoal; currentValue: number }[];
}) {
  const t = useT();
  const [formOpen, setFormOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const active = goalsWithProgress.filter((g) => g.goal.status === "active");
  const archived = goalsWithProgress.filter((g) => g.goal.status !== "active");

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
          {active.length}{" "}{t("objectif")}{active.length !== 1 ? "s" : ""}{" "}{t("en cours")}
        </p>
        {!formOpen && (
          <button
            onClick={() => setFormOpen(true)}
            className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi)"
          >
            <Plus size={12} />{" "}{t("Nouvel objectif")}
          </button>
        )}
      </div>

      {formOpen && <NewGoalForm onClose={() => setFormOpen(false)} />}

      {active.length === 0 ? (
        <div className="bg-(--ep-s1) border border-dashed border-(--ep-line)/25 rounded-xl py-12 text-center">
          <Target size={22} className="text-(--ep-ink)/15 mx-auto mb-2.5" strokeWidth={1.5} />
          <p className="text-sm text-(--ep-muted)">{t("Aucun objectif en cours. Fixe-en un pour te donner un cap.")}</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-2.5">
          {active.map(({ goal, currentValue }) => (
            <GoalCard key={goal.id} goal={goal} currentValue={currentValue} />
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <div className="mt-4">
          <button
            onClick={() => setShowArchived((s) => !s)}
            className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/60"
          >
            <ChevronDown size={12} style={{ transform: showArchived ? "rotate(180deg)" : "none" }} />
            {archived.length}{" "}{t("terminé")}{archived.length !== 1 ? "s" : ""}{t("/abandonné")}{archived.length !== 1 ? "s" : ""}
          </button>
          {showArchived && (
            <div className="grid sm:grid-cols-2 gap-2.5 mt-2.5">
              {archived.map(({ goal, currentValue }) => (
                <GoalCard key={goal.id} goal={goal} currentValue={currentValue} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
