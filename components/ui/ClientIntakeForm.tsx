"use client";

import Glyph from "@/components/ui/Glyph";
import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useState, isValidElement, cloneElement } from "react";
import { Save, Check, Target } from "lucide-react";
import type { ClientIntake, ClientIntakeInput } from "@/utils/client-intake";
import { ALLERGEN_LABELS, DIET_LABELS, type Allergen, type Diet } from "@/lib/recipes-data";

const inputClass =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 focus:border-(--ep-accent)/60 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) placeholder-(--ep-ink)/20 outline-none transition-colors";
const labelClass = "block text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5";

function Section({ title }: { title: string }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) mt-8 mb-4 first:mt-0 border-b border-(--ep-line)/15 pb-2">
      {title}
    </p>
  );
}

// Le <label> est un frère du champ, pas son parent (pas de htmlFor) — sans
// lien programmatique, un lecteur d'écran n'annonce que "champ de texte"
// sur les ~44 champs de cette fiche. On clone le champ pour lui injecter
// le texte du label en aria-label plutôt que de l'englober dans le
// <label> (englober aurait cassé le mb-1.5 qui espace visuellement le
// label du champ, puisque cette marge ne s'appliquerait plus qu'après le
// bloc label+champ réuni, pas entre les deux).
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const field =
    isValidElement(children) && !(children.props as { "aria-label"?: string })["aria-label"]
      ? cloneElement(children as React.ReactElement<{ "aria-label"?: string }>, { "aria-label": label })
      : children;
  return (
    <div>
      <label className={labelClass}>{label}</label>
      {field}
    </div>
  );
}

function emptyIntake(): ClientIntakeInput {
  return {
    date_of_birth: null,
    gender: null,
    height_cm: null,
    occupation: null,
    work_hours: null,
    schedule_type: null,
    goal_3_months: null,
    goal_12_months: null,
    how_coach_can_help: null,
    avg_daily_steps: null,
    wearable_device: null,
    stress_level: null,
    sleep_quality: null,
    sleep_hours: null,
    health_issues: null,
    injuries: null,
    meals_current: null,
    meals_ideal: null,
    typical_day: null,
    known_calories: null,
    known_protein: null,
    known_carbs: null,
    known_fat: null,
    cheat_meals_per_week: null,
    cheat_meal_impact: null,
    supplement_budget: null,
    disliked_foods: null,
    liked_foods: null,
    dietary_restrictions: null,
    diet_type: null,
    allergens: [],
    plan_preference: null,
    calorie_preference: null,
    sessions_current: null,
    sessions_desired: null,
    session_duration: null,
    availability: null,
    cardio_preference: null,
    current_routine: null,
    exercises_that_work: null,
    exercises_problematic: null,
    preferred_split: null,
    disliked_equipment: null,
    training_access: null,
    gym_name: null,
    gym_link: null,
    additional_notes: null,
    resting_heart_rate: null,
    cycle_length_days: null,
    hormonal_contraceptive: null,
    known_nutrition_text: null,
    gym_photo_paths: [],
    physique_photo_paths: [],
  };
}

export default function ClientIntakeForm({
  clientId,
  existingIntake,
  saveClientIntake,
  stepGoal,
  updateClientStepGoal,
  isSelf = false,
}: {
  clientId: string;
  existingIntake: ClientIntake | null;
  saveClientIntake: (clientId: string, data: ClientIntakeInput) => Promise<{ error?: string }>;
  stepGoal?: number;
  updateClientStepGoal?: (clientId: string, dailyGoal: number) => Promise<{ error?: string }>;
  // Un coach remplit aussi cette fiche pour lui-même (son propre suivi
  // perso) — les textes qui parlent de "la fiche client"/"le client"
  // n'ont alors aucun sens, ce prop bascule sur un phrasé à la 1re personne.
  isSelf?: boolean;
}) {
  const t = useT();
  const [form, setForm] = useState<ClientIntakeInput>(existingIntake ?? emptyIntake());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [goalInput, setGoalInput] = useState(String(stepGoal ?? 8000));
  const [goalSaving, setGoalSaving] = useState(false);
  const [goalSaved, setGoalSaved] = useState(false);

  async function handleSaveGoal() {
    if (!updateClientStepGoal) return;
    const goal = parseInt(goalInput, 10);
    if (!goal || goal <= 0) return;
    setGoalSaving(true);
    setGoalSaved(false);
    const res = await updateClientStepGoal(clientId, goal);
    setGoalSaving(false);
    if (!res.error) {
      setGoalSaved(true);
      setTimeout(() => setGoalSaved(false), 2000);
    }
  }

  function set<K extends keyof ClientIntakeInput>(key: K, value: ClientIntakeInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setSaved(false);
  }

  function toggleAllergen(a: Allergen) {
    setForm((f) => {
      const has = f.allergens.includes(a);
      return { ...f, allergens: has ? f.allergens.filter((x) => x !== a) : [...f.allergens, a] };
    });
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const res = await saveClientIntake(clientId, form);
    setSaving(false);
    if (res.error) {
      // La table client_intake vient d'une migration récente — si elle n'a
      // pas encore été exécutée dans Supabase, l'erreur Postgres brute
      // ("relation ... does not exist") ne dit rien d'actionnable au coach.
      const looksLikeMissingTable = /relation .* does not exist|schema cache/i.test(res.error);
      setError(
        looksLikeMissingTable
          ? `${isSelf ? "Ta fiche n'est" : "La fiche client n'est"} pas encore activée côté base de données. La migration SQL doit être exécutée dans Supabase avant de pouvoir enregistrer. Rien n'a été perdu, réessaie une fois que c'est fait.`
          : res.error
      );
    } else {
      setSaved(true);
    }
  }

  const txt = (key: keyof ClientIntakeInput) => (form[key] as string | null) ?? "";
  const num = (key: keyof ClientIntakeInput) => (form[key] == null ? "" : String(form[key]));

  return (
    <div className="space-y-1">
      <p className="text-xs text-(--ep-muted) leading-relaxed mb-2">
        {t("Les infos de ton questionnaire, à remplir une seule fois. Elles servent ensuite partout dans l'appli.")}
      </p>

      <Section title={t("Informations générales")} />
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Date de naissance")}>
          <input type="date" value={txt("date_of_birth")} onChange={(e) => set("date_of_birth", e.target.value || null)} className={inputClass} />
        </Field>
        <Field label={t("Sexe biologique")}>
          <Select value={txt("gender")} onChange={(e) => set("gender", (e.target.value || null) as ClientIntakeInput["gender"])} className={inputClass}>
            <option value="">{t("Non renseigné")}</option>
            <option value="Homme">{t("Homme")}</option>
            <option value="Femme">{t("Femme")}</option>
            <option value="Autre">{t("Autre")}</option>
          </Select>
        </Field>
        <Field label={t("Taille (cm)")}>
          <input type="number" value={num("height_cm")} onChange={(e) => set("height_cm", e.target.value ? parseFloat(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Métier")}>
          <input value={txt("occupation")} onChange={(e) => set("occupation", e.target.value || null)} className={inputClass} />
        </Field>
        <Field label={t("Horaires de travail type")}>
          <input value={txt("work_hours")} onChange={(e) => set("work_hours", e.target.value || null)} className={inputClass} />
        </Field>
        <Field label={t("Emploi du temps")}>
          <Select value={txt("schedule_type")} onChange={(e) => set("schedule_type", (e.target.value || null) as ClientIntakeInput["schedule_type"])} className={inputClass}>
            <option value="">{t("Non renseigné")}</option>
            <option value="fixe">{t("Fixe")}</option>
            <option value="variable">{t("Variable")}</option>
          </Select>
        </Field>
      </div>

      <Section title={t("Objectifs")} />
      <div className="space-y-3">
        <Field label={t("Objectif à 3 mois")}>
          <textarea rows={2} value={txt("goal_3_months")} onChange={(e) => set("goal_3_months", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
        <Field label={t("Objectif à 12 mois")}>
          <textarea rows={2} value={txt("goal_12_months")} onChange={(e) => set("goal_12_months", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
        <Field label={t("Comment le coach peut aider")}>
          <textarea rows={2} value={txt("how_coach_can_help")} onChange={(e) => set("how_coach_can_help", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
      </div>

      <Section title={t("Santé et récupération")} />

      {updateClientStepGoal && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-4 mb-4">
          <div className="flex items-center gap-2 mb-2">
            <Target size={13} className="text-(--ep-accent)" />
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-strong)">
              {t("Objectif de pas imposé au client")}
            </p>
          </div>
          <p className="text-[11px] text-(--ep-muted) mb-3 leading-relaxed">
            {t("Ce chiffre est celui affiché dans l'app du client, dans \"Steps\". Le client ne peut plus le modifier lui-même. C'est toi, le coach, qui le règles ici.")}
          </p>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              aria-label={t("Objectif de pas quotidien")}
              className={`${inputClass} w-32`}
            />
            <span className="text-[11px] text-(--ep-muted)">{t("pas / jour")}</span>
            <button
              type="button"
              onClick={handleSaveGoal}
              disabled={goalSaving}
              className="ml-auto bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest px-3 py-2 rounded-lg transition-colors"
            >
              {goalSaving ? "…" : goalSaved ? t("✓ Enregistré") : t("Enregistrer")}
            </button>
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Nombre de pas moyen/jour (info onboarding, historique)")}>
          <input type="number" value={num("avg_daily_steps")} onChange={(e) => set("avg_daily_steps", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Montre / bague connectée")}>
          <input value={txt("wearable_device")} onChange={(e) => set("wearable_device", e.target.value || null)} className={inputClass} />
        </Field>
        <Field label={t("Niveau de stress (1-10)")}>
          <input type="number" min={1} max={10} value={num("stress_level")} onChange={(e) => set("stress_level", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Qualité du sommeil (1-10)")}>
          <input type="number" min={1} max={10} value={num("sleep_quality")} onChange={(e) => set("sleep_quality", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Heures de sommeil/nuit")}>
          <input type="number" step="0.5" value={num("sleep_hours")} onChange={(e) => set("sleep_hours", e.target.value ? parseFloat(e.target.value) : null)} className={inputClass} />
        </Field>
        <div />
        <Field label={t("Problèmes de santé")}>
          <textarea rows={2} value={txt("health_issues")} onChange={(e) => set("health_issues", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
        <Field label={t("Blessures / douleurs")}>
          <textarea rows={2} value={txt("injuries")} onChange={(e) => set("injuries", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
      </div>

      <Section title={t("Nutrition")} />
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Repas actuels/jour")}>
          <input type="number" value={num("meals_current")} onChange={(e) => set("meals_current", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Repas idéaux/jour")}>
          <input type="number" value={num("meals_ideal")} onChange={(e) => set("meals_ideal", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
      </div>
      <div className="mt-3">
        <Field label={t("Journée alimentaire type")}>
          <textarea rows={3} value={txt("typical_day")} onChange={(e) => set("typical_day", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-3 mt-3">
        <Field label={t("Kcal connues")}>
          <input type="number" value={num("known_calories")} onChange={(e) => set("known_calories", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Prot. (g)")}>
          <input type="number" value={num("known_protein")} onChange={(e) => set("known_protein", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Gluc./Lip. (g)")}>
          <div className="flex gap-1.5">
            <input type="number" placeholder="G" aria-label="Gluc./Lip. (g)" value={num("known_carbs")} onChange={(e) => set("known_carbs", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
            <input type="number" placeholder="L" aria-label="Gluc./Lip. (g)" value={num("known_fat")} onChange={(e) => set("known_fat", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
          </div>
        </Field>
      </div>
      <div className="grid sm:grid-cols-2 gap-3 mt-3">
        <Field label={t("Cheat meals/semaine")}>
          <input type="number" value={num("cheat_meals_per_week")} onChange={(e) => set("cheat_meals_per_week", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Budget compléments (€/mois)")}>
          <input type="number" value={num("supplement_budget")} onChange={(e) => set("supplement_budget", e.target.value ? parseFloat(e.target.value) : null)} className={inputClass} />
        </Field>
      </div>
      <div className="mt-3">
        <Field label={t("Impact des cheat meals (digestion, perf...)")}>
          <textarea rows={2} value={txt("cheat_meal_impact")} onChange={(e) => set("cheat_meal_impact", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
      </div>
      <div className="grid sm:grid-cols-2 gap-3 mt-3">
        <Field label={t("Aliments détestés")}>
          <textarea rows={2} value={txt("disliked_foods")} onChange={(e) => set("disliked_foods", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
        <Field label={t("Aliments adorés")}>
          <textarea rows={2} value={txt("liked_foods")} onChange={(e) => set("liked_foods", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
      </div>
      <div className="mt-3">
        <Field label={t("Restrictions alimentaires (détails libres)")}>
          <textarea rows={2} value={txt("dietary_restrictions")} onChange={(e) => set("dietary_restrictions", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
      </div>

      <div className="mt-3">
        <label className={labelClass}>{t("Régime alimentaire (utilisé partout dans l'appli : recettes, plans...)")}</label>
        <div className="flex flex-wrap gap-2 mt-1">
          {(Object.keys(DIET_LABELS) as Diet[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => set("diet_type", form.diet_type === d ? null : d)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                form.diet_type === d
                  ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)"
                  : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
              }`}
            >
              {DIET_LABELS[d]}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3">
        <label className={labelClass}>{t("Allergies (utilisées partout dans l'appli)")}</label>
        <div className="flex flex-wrap gap-2 mt-1">
          {(Object.keys(ALLERGEN_LABELS) as Allergen[]).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => toggleAllergen(a)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                form.allergens.includes(a)
                  ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)"
                  : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
              }`}
            >
              {ALLERGEN_LABELS[a]}
            </button>
          ))}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-3 mt-3">
        <Field label={t("Préférence de plan")}>
          <Select value={txt("plan_preference")} onChange={(e) => set("plan_preference", (e.target.value || null) as ClientIntakeInput["plan_preference"])} className={inputClass}>
            <option value="">{t("Non renseigné")}</option>
            <option value="fixe">{t("Plan fixe")}</option>
            <option value="flexible">{t("Macros flexibles")}</option>
          </Select>
        </Field>
        <Field label={t("Apport calorique")}>
          <Select value={txt("calorie_preference")} onChange={(e) => set("calorie_preference", (e.target.value || null) as ClientIntakeInput["calorie_preference"])} className={inputClass}>
            <option value="">{t("Non renseigné")}</option>
            <option value="lineaire">{t("Linéaire chaque jour")}</option>
            <option value="variable">{t("Varie selon les jours")}</option>
          </Select>
        </Field>
      </div>

      <Section title={t("Entraînement")} />
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={t("Séances actuelles/semaine")}>
          <input type="number" value={num("sessions_current")} onChange={(e) => set("sessions_current", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Séances voulues/semaine")}>
          <input type="number" value={num("sessions_desired")} onChange={(e) => set("sessions_desired", e.target.value ? parseInt(e.target.value) : null)} className={inputClass} />
        </Field>
        <Field label={t("Durée moyenne souhaitée")}>
          <input value={txt("session_duration")} onChange={(e) => set("session_duration", e.target.value || null)} className={inputClass} />
        </Field>
        <Field label={t("Disponibilités (jours/horaires)")}>
          <input value={txt("availability")} onChange={(e) => set("availability", e.target.value || null)} className={inputClass} />
        </Field>
        <Field label={t("Cardio préféré")}>
          <input value={txt("cardio_preference")} onChange={(e) => set("cardio_preference", e.target.value || null)} className={inputClass} />
        </Field>
        <Field label={t("Split préféré")}>
          <input value={txt("preferred_split")} onChange={(e) => set("preferred_split", e.target.value || null)} className={inputClass} />
        </Field>
      </div>
      <div className="space-y-3 mt-3">
        <Field label={t("Routine actuelle")}>
          <textarea rows={2} value={txt("current_routine")} onChange={(e) => set("current_routine", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
        <Field label={t("Mouvements qui marchent bien")}>
          <textarea rows={2} value={txt("exercises_that_work")} onChange={(e) => set("exercises_that_work", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
        <Field label={t("Mouvements qui posent problème / à éviter")}>
          <textarea rows={2} value={txt("exercises_problematic")} onChange={(e) => set("exercises_problematic", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
        <Field label={t("Machines/exercices détestés")}>
          <textarea rows={2} value={txt("disliked_equipment")} onChange={(e) => set("disliked_equipment", e.target.value || null)} className={`${inputClass} resize-none`} />
        </Field>
      </div>

      <Section title={t("Lieu d'entraînement")} />
      <Field label={t("Où s'entraîne-t-il/elle vraiment ? (conditionne le matériel proposable dans les suggestions et le constructeur de programme)")}>
        <Select
          value={txt("training_access")}
          onChange={(e) => set("training_access", (e.target.value || null) as ClientIntakeInput["training_access"])}
          className={inputClass}
        >
          <option value="">{t("Non renseigné")}</option>
          <option value="salle">{t("En salle de sport")}</option>
          <option value="domicile_equipe">{t("À la maison, avec du matériel")}</option>
          <option value="domicile_minimal">{t("À la maison, sans matériel")}</option>
        </Select>
      </Field>
      {form.training_access === "salle" && (
        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          <Field label={t("Nom de la salle")}>
            <input value={txt("gym_name")} onChange={(e) => set("gym_name", e.target.value || null)} className={inputClass} />
          </Field>
          <Field label={t("Lien de la salle")}>
            <input value={txt("gym_link")} onChange={(e) => set("gym_link", e.target.value || null)} className={inputClass} />
          </Field>
        </div>
      )}

      <Section title={t("Autre")} />
      <Field label={t("Notes libres")}>
        <textarea rows={3} value={txt("additional_notes")} onChange={(e) => set("additional_notes", e.target.value || null)} className={`${inputClass} resize-none`} />
      </Field>

      <div className="sticky bottom-0 mt-8 pt-4 pb-1 bg-gradient-to-t from-(--ep-bg) via-(--ep-bg)/95 to-transparent">
        {error && (
          <div className="bg-red-950/80 border border-red-500/40 rounded-xl px-4 py-3 mb-3">
            <p className="text-xs text-red-300 font-semibold leading-relaxed"><Glyph value="⚠" /> {t(error)}</p>
          </div>
        )}
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest py-3.5 rounded-xl transition-colors"
        >
          {saving ? t("Enregistrement…") : saved ? <><Check size={14} />{" "}{t("Enregistré")}</> : <><Save size={14} /> {isSelf ? t("Enregistrer ma fiche") : t("Enregistrer la fiche client")}</>}
        </button>
      </div>
    </div>
  );
}
