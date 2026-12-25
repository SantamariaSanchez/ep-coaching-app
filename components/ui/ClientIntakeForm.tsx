"use client";

import { HABIT_RULES } from "@/lib/coaching-knowledge";
import { useState } from "react";
import { ChevronRight, Dumbbell, Footprints, HeartPulse, MapPin, NotebookPen, Target, UserRound, Utensils } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Select from "@/components/ui/Select";
import DateField from "@/components/ui/DateField";
import Sheet from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import type { ClientIntake, ClientIntakeInput } from "@/utils/client-intake";
import { ALLERGEN_LABELS, DIET_LABELS } from "@/lib/recipe-labels";
import { formatIsoFr } from "@/lib/roadmap-weeks";
import { frNumber } from "@/lib/fr-number";

// La fiche d'une personne : 7 lignes qui disent déjà l'essentiel, et on touche
// une ligne pour la corriger. Avant, 44 champs ouverts l'un sous l'autre.

type Key = keyof ClientIntakeInput;
type FieldDef =
  | { key: Key; label: string; kind: "text" | "long" | "date" }
  | { key: Key; label: string; kind: "num"; unit?: string; step?: string; max?: number }
  | { key: Key; label: string; kind: "choice" | "multi"; options: [string, string][] };

const DIETS = Object.entries(DIET_LABELS) as [string, string][];
const ALLERGENS = Object.entries(ALLERGEN_LABELS) as [string, string][];

const GROUPS: { key: string; label: string; icon: typeof Target; fields: FieldDef[] }[] = [
  {
    key: "goals", label: "Objectifs", icon: Target, fields: [
      { key: "goal_3_months", label: "Dans 3 mois", kind: "long" },
      { key: "goal_12_months", label: "Dans un an", kind: "long" },
      { key: "how_coach_can_help", label: "Ce que le coach peut faire", kind: "long" },
    ],
  },
  {
    key: "health", label: "Santé", icon: HeartPulse, fields: [
      { key: "health_issues", label: "Problèmes de santé", kind: "long" },
      { key: "injuries", label: "Blessures ou douleurs", kind: "long" },
      { key: "sleep_hours", label: "Sommeil par nuit", kind: "num", unit: "h", step: "0.5" },
      { key: "sleep_quality", label: "Qualité du sommeil, de 1 à 10", kind: "num", max: 10 },
      { key: "stress_level", label: "Stress, de 1 à 10", kind: "num", max: 10 },
      { key: "avg_daily_steps", label: "Pas par jour au départ", kind: "num" },
      { key: "wearable_device", label: "Montre ou bague", kind: "text" },
    ],
  },
  {
    key: "food", label: "Alimentation", icon: Utensils, fields: [
      { key: "diet_type", label: "Façon de manger", kind: "choice", options: DIETS },
      { key: "allergens", label: "Allergies", kind: "multi", options: ALLERGENS },
      { key: "disliked_foods", label: "Ce qui ne passe pas", kind: "long" },
      { key: "liked_foods", label: "Ce qui fait plaisir", kind: "long" },
      { key: "dietary_restrictions", label: "Autres précisions", kind: "long" },
      { key: "typical_day", label: "Une journée normale", kind: "long" },
      { key: "meals_current", label: "Repas par jour", kind: "num" },
      { key: "meals_ideal", label: "Repas voulus", kind: "num" },
      { key: "plan_preference", label: "Le plan", kind: "choice", options: [["fixe", "Des repas précis"], ["flexible", "Souple"]] },
      { key: "calorie_preference", label: "Les calories", kind: "choice", options: [["lineaire", "Pareil chaque jour"], ["variable", "Selon les jours"]] },
      { key: "cheat_meals_per_week", label: "Repas plaisir par semaine", kind: "num" },
      { key: "cheat_meal_impact", label: "Comment ça se passe après", kind: "long" },
      { key: "supplement_budget", label: "Budget compléments par mois", kind: "num", unit: "€" },
      { key: "known_calories", label: "Calories connues", kind: "num", unit: "kcal" },
      { key: "known_protein", label: "Protéines", kind: "num", unit: "g" },
      { key: "known_carbs", label: "Glucides", kind: "num", unit: "g" },
      { key: "known_fat", label: "Lipides", kind: "num", unit: "g" },
    ],
  },
  {
    key: "training", label: "Entraînement", icon: Dumbbell, fields: [
      { key: "sessions_current", label: "Séances aujourd'hui", kind: "num" },
      { key: "sessions_desired", label: "Séances voulues", kind: "num" },
      { key: "session_duration", label: "Durée d'une séance", kind: "text" },
      { key: "availability", label: "Jours et heures possibles", kind: "text" },
      { key: "exercises_problematic", label: "Exercices à éviter", kind: "long" },
      { key: "exercises_that_work", label: "Exercices qui marchent", kind: "long" },
      { key: "disliked_equipment", label: "Machines qui ne plaisent pas", kind: "long" },
      { key: "current_routine", label: "Ce qui est fait en ce moment", kind: "long" },
      { key: "preferred_split", label: "Répartition préférée", kind: "text" },
      { key: "cardio_preference", label: "Cardio préféré", kind: "text" },
    ],
  },
  {
    key: "place", label: "Lieu", icon: MapPin, fields: [
      { key: "training_access", label: "Où", kind: "choice", options: [["salle", "En salle"], ["domicile_equipe", "Maison, avec matériel"], ["domicile_minimal", "Maison, sans matériel"]] },
      { key: "gym_name", label: "Nom de la salle", kind: "text" },
      { key: "gym_link", label: "Lien de la salle", kind: "text" },
    ],
  },
  {
    key: "life", label: "Vie de tous les jours", icon: UserRound, fields: [
      { key: "date_of_birth", label: "Date de naissance", kind: "date" },
      { key: "gender", label: "Sexe", kind: "choice", options: [["Femme", "Femme"], ["Homme", "Homme"], ["Autre", "Autre"]] },
      { key: "height_cm", label: "Taille", kind: "num", unit: "cm" },
      { key: "occupation", label: "Métier ou études", kind: "text" },
      { key: "work_hours", label: "Horaires", kind: "text" },
      { key: "schedule_type", label: "Emploi du temps", kind: "choice", options: [["fixe", "Toujours pareil"], ["variable", "Ça change"]] },
    ],
  },
  { key: "notes", label: "Notes", icon: NotebookPen, fields: [{ key: "additional_notes", label: "Notes", kind: "long" }] },
];

const ARRAYS: Key[] = ["allergens", "gym_photo_paths", "physique_photo_paths"];

/** Tous les champs de la fiche, même quand elle n'existe pas encore ou qu'une liste est vide en base. */
function startForm(intake: ClientIntake | null): ClientIntakeInput {
  const base: Record<string, unknown> = {
    resting_heart_rate: null, cycle_length_days: null, hormonal_contraceptive: null, known_nutrition_text: null,
  };
  for (const g of GROUPS) for (const f of g.fields) base[f.key] = null;
  const form = { ...base, ...(intake ?? {}) } as Record<string, unknown>;
  for (const k of ARRAYS) form[k] = (form[k] as string[] | null | undefined) ?? [];
  return form as unknown as ClientIntakeInput;
}

export default function ClientIntakeForm({ clientId, existingIntake, saveClientIntake, stepGoal, updateClientStepGoal, isSelf = false }: {
  clientId: string;
  existingIntake: ClientIntake | null;
  saveClientIntake: (clientId: string, data: ClientIntakeInput) => Promise<{ error?: string }>;
  stepGoal?: number;
  updateClientStepGoal?: (clientId: string, dailyGoal: number) => Promise<{ error?: string }>;
  /** Le coach remplit la sienne : on parle de lui, pas d'une cliente. */
  isSelf?: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const [form, setForm] = useState<ClientIntakeInput>(() => startForm(existingIntake));
  const [draft, setDraft] = useState<ClientIntakeInput>(form);
  const [open, setOpen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [steps, setSteps] = useState(stepGoal ?? HABIT_RULES.stepsTarget);
  const [stepsDraft, setStepsDraft] = useState(String(stepGoal ?? HABIT_RULES.stepsTarget));

  const group = GROUPS.find((g) => g.key === open);

  function show(value: ClientIntakeInput, f: FieldDef): string {
    const v = value[f.key];
    if (v == null || v === "" || (Array.isArray(v) && v.length === 0)) return "";
    if (f.kind === "choice") return t(f.options.find(([k]) => k === v)?.[1] ?? String(v));
    if (f.kind === "multi") return (v as string[]).map((x) => t(f.options.find(([k]) => k === x)?.[1] ?? x)).join(", ");
    if (f.kind === "date") return formatIsoFr(String(v), { day: "numeric", month: "long", year: "numeric" });
    if (f.kind === "num") return f.unit ? `${v} ${f.unit}` : f.max ? `${v}/${f.max}` : "";
    return String(v);
  }
  const summary = (g: (typeof GROUPS)[number]) => {
    if (g.key === "training" && form.sessions_desired) {
      return [`${form.sessions_desired} ${t(form.sessions_desired > 1 ? "séances par semaine" : "séance par semaine")}`, form.availability].filter(Boolean).join(", ");
    }
    return g.fields.map((f) => show(form, f)).filter(Boolean).slice(0, 3).join(" · ");
  };

  function openGroup(key: string) {
    setDraft(form);
    setStepsDraft(String(steps));
    setOpen(key);
  }
  const set = (key: Key, value: unknown) => setDraft((d) => ({ ...d, [key]: value }) as ClientIntakeInput);

  async function save() {
    setSaving(true);
    try {
      if (open === "steps") {
        const goal = parseInt(stepsDraft, 10);
        if (!goal || goal <= 0) { toast(t("Écris un nombre de pas."), { error: true }); return; }
        const res = await updateClientStepGoal?.(clientId, goal);
        if (res?.error) { toast(t(res.error), { error: true }); return; }
        setSteps(goal);
      } else {
        const res = await saveClientIntake(clientId, draft);
        if (res.error) { toast(t(res.error), { error: true }); return; }
        setForm(draft);
      }
      setOpen(null);
      toast(t("Enregistré"));
    } catch {
      toast(t("Ça n'a pas marché. Réessaie."), { error: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="ep-group">
        {GROUPS.map((g) => {
          const line = summary(g);
          return (
            <button key={g.key} type="button" className="ep-group-row" onClick={() => openGroup(g.key)}>
              <g.icon size={20} className="ep-group-icon" aria-hidden />
              <span className="ep-group-text">
                <strong>{t(g.label)}</strong>
                <small className="ep-clamp-2">{line || t(isSelf ? "Pas encore rempli" : "Rien pour l'instant")}</small>
              </span>
              <ChevronRight size={18} className="ep-group-side" aria-hidden />
            </button>
          );
        })}
        {updateClientStepGoal && (
          <button type="button" className="ep-group-row" onClick={() => openGroup("steps")}>
            <Footprints size={20} className="ep-group-icon" aria-hidden />
            <span className="ep-group-text"><strong>{t("Pas par jour")}</strong></span>
            <span className="ep-group-side">{frNumber(steps)}</span>
          </button>
        )}
      </div>

      {open && (
        <Sheet
          label={t(group?.label ?? "Pas par jour")}
          onClose={() => setOpen(null)}
          footer={<button type="button" className="ep-btn-primary" disabled={saving} onClick={save}>{t(saving ? "Un instant" : "Enregistrer")}</button>}
        >
          <h2 className="ep-sheet-title">{t(group?.label ?? "Pas par jour")}</h2>
          {group ? (
            <div className="ep-stack">
              {group.fields
                .filter((f) => !(f.key === "gym_name" || f.key === "gym_link") || draft.training_access === "salle")
                .map((f) => <Field key={f.key} field={f} value={draft[f.key]} onChange={(v) => set(f.key, v)} />)}
            </div>
          ) : (
            <label className="ep-field">
              <span>{t("L'objectif affiché dans son appli. Toi seul peux le changer.")}</span>
              <span className="ep-unit">
                <input type="number" inputMode="numeric" min={1} className="ep-input" value={stepsDraft} onChange={(e) => setStepsDraft(e.target.value)} />
                <i>{t("pas")}</i>
              </span>
            </label>
          )}
        </Sheet>
      )}
    </>
  );
}

function Field({ field: f, value, onChange }: { field: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  const t = useT();
  const label = t(f.label);
  if (f.kind === "choice" || f.kind === "multi") {
    const list = f.kind === "multi" ? (value as string[]) : [];
    if (f.kind === "choice" && f.options.length > 4) {
      return (
        <div className="ep-field">
          <span>{label}</span>
          <Select value={(value as string | null) ?? ""} onChange={(e) => onChange(e.target.value || null)} className="ep-input" aria-label={label}>
            <option value="">{t("Pas précisé")}</option>
            {f.options.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
          </Select>
        </div>
      );
    }
    return (
      <fieldset className="ep-field">
        <legend>{label}</legend>
        <div className="ep-chips" data-wrap="">
          {f.options.map(([k, l]) => {
            const on = f.kind === "multi" ? list.includes(k) : value === k;
            return (
              <button
                key={k}
                type="button"
                className="ep-chip ep-chip-field"
                aria-pressed={on}
                onClick={() => onChange(f.kind === "multi" ? (on ? list.filter((x) => x !== k) : [...list, k]) : on ? null : k)}
              >
                {t(l)}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }
  if (f.kind === "date") {
    return (
      <div className="ep-field">
        <span>{label}</span>
        <DateField value={(value as string | null) ?? ""} onChange={(iso) => onChange(iso || null)} label={label} />
      </div>
    );
  }
  if (f.kind === "long") {
    return (
      <label className="ep-field">
        <span>{label}</span>
        <textarea rows={2} className="ep-input ep-autogrow" value={(value as string | null) ?? ""} onChange={(e) => onChange(e.target.value || null)} />
      </label>
    );
  }
  if (f.kind === "num") {
    return (
      <label className="ep-field">
        <span>{label}</span>
        <span className="ep-unit">
          <input
            type="number" inputMode="decimal" min={0} max={f.max} step={f.step ?? "1"} className="ep-input"
            value={value == null ? "" : String(value)}
            onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
          />
          {f.unit && <i>{f.unit}</i>}
        </span>
      </label>
    );
  }
  return (
    <label className="ep-field">
      <span>{label}</span>
      <input className="ep-input" value={(value as string | null) ?? ""} onChange={(e) => onChange(e.target.value || null)} />
    </label>
  );
}
