"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Search, Plus, X, Dumbbell } from "lucide-react";
import {
  LIBRARY_MUSCLE_GROUPS,
  EQUIPMENT_OPTIONS,
} from "@/lib/exercise-library-content";
import type { LibraryExercise } from "@/utils/exercise-library";
import { createExercise } from "@/app/dashboard/client/exercises/actions";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";

interface Props {
  onAdd: (input: { name: string; muscleGroup: string | null }) => void;
}

function CreateExerciseForm({
  initialName,
  onCreated,
  onCancel,
}: {
  initialName: string;
  onCreated: (input: { name: string; muscleGroup: string | null }) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [name, setName] = useState(initialName);
  const [muscleGroup, setMuscleGroup] = useState<string>(LIBRARY_MUSCLE_GROUPS[0]);
  const [equipment, setEquipment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!name.trim()) {
      setError("Le nom est requis.");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await createExercise({
      name: name.trim(),
      muscle_group: muscleGroup,
      muscle_subgroup: null,
      equipment: equipment || null,
      brand: null,
      category: null,
      difficulty: null,
      instructions: null,
    });
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onCreated({ name: name.trim(), muscleGroup });
  }

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/30 rounded-xl p-4 space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
        {t("Créer un nouvel exercice")}
      </p>
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t("Nom de l'exercice")} aria-label={t("Nom de l'exercice")}
        className="w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/50"
      />
      <div className="grid grid-cols-2 gap-2">
        <Select
          value={muscleGroup}
          onChange={(e) => setMuscleGroup(e.target.value)}
          aria-label={t("Groupe musculaire")}
          className="w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) focus:outline-none focus:border-(--ep-accent)/50"
        >
          {LIBRARY_MUSCLE_GROUPS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </Select>
        <Select
          value={equipment}
          onChange={(e) => setEquipment(e.target.value)}
          aria-label={t("Matériel")}
          className="w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) focus:outline-none focus:border-(--ep-accent)/50"
        >
          <option value="">{t("Matériel (optionnel)")}</option>
          {EQUIPMENT_OPTIONS.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </Select>
      </div>
      {error && <p className="text-xs text-red-400">{t(error)}</p>}
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={saving || !name.trim()}
          className="flex-1 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-40 text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-2.5 rounded-lg transition-colors"
        >
          {saving ? t("Création…") : t("Créer et ajouter à la séance")}
        </button>
        <button
          onClick={onCancel}
          className="text-xs text-(--ep-muted) hover:text-(--ep-ink)/70 px-4 transition-colors"
        >
          {t("Annuler")}
        </button>
      </div>
    </div>
  );
}

interface RecentExercise {
  name: string;
  muscleGroup: string;
}

export default function ExercisePicker({ onAdd }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [library, setLibrary] = useState<LibraryExercise[]>([]);
  const [fetched, setFetched] = useState(false);
  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Récents + plus loggués par ce client — même logique que
  // recentFoods/mostUsedFoods dans ClientNutritionView.tsx, pour ne pas
  // avoir à rechercher un nom à chaque fois qu'on ajoute un exercice
  // hors-programme en séance.
  const [recentExercises, setRecentExercises] = useState<RecentExercise[]>([]);
  const [mostUsedExercises, setMostUsedExercises] = useState<RecentExercise[]>([]);

  useEffect(() => {
    if (!open || fetched) return;
    setLoading(true);
    Promise.all([
      fetch("/api/exercise-library").then((r) => r.json()),
      fetch("/api/exercise-library/recent").then((r) => r.json()).catch(() => ({})),
    ])
      .then(([libData, recentData]: [
        { exercises?: LibraryExercise[] },
        { recent?: RecentExercise[]; mostUsed?: RecentExercise[] },
      ]) => {
        setLibrary(libData.exercises ?? []);
        setRecentExercises(recentData.recent ?? []);
        setMostUsedExercises(recentData.mostUsed ?? []);
        setFetched(true);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open, fetched]);

  const groupCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of library) map[e.muscle_group] = (map[e.muscle_group] ?? 0) + 1;
    return map;
  }, [library]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return library.filter((e) => {
      if (activeGroup && e.muscle_group !== activeGroup) return false;
      if (!q) return true;
      return (
        fuzzyMatchAny([e.name, e.muscle_subgroup, e.equipment], q)
      );
    });
  }, [library, search, activeGroup]);

  function close() {
    setOpen(false);
    setSearch("");
    setActiveGroup(null);
    setCreating(false);
  }

  // MASTERCLASS.md Axe C (suite) : le fond de la modale se fermait déjà au
  // clic, mais rien au clavier — Échap est le raccourci attendu pour
  // fermer une modale, le bouton × restait le seul moyen clavier avant ça.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function select(ex: LibraryExercise) {
    onAdd({ name: ex.name, muscleGroup: ex.muscle_group });
    close();
  }

  function selectRecent(ex: RecentExercise) {
    onAdd({ name: ex.name, muscleGroup: ex.muscleGroup });
    close();
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-center gap-2 border border-dashed border-(--ep-line)/30 hover:border-(--ep-line)/60 rounded-xl px-4 py-3.5 text-sm text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors"
      >
        <Plus size={15} strokeWidth={2} />
        {t("Ajouter un exercice")}
      </button>
    );
  }

  // Portail vers <body> : la nav du bas vit hors du stacking context de
  // <main> (position relative + z-index) qui englobe ce composant, donc son
  // z-index passait devant celui de cette modale peu importe sa valeur ici.
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="ep-modal-overlay absolute inset-0 bg-(--ep-shade)/60 backdrop-blur-sm" onClick={close} />
      <div
        className="ep-modal-panel relative w-full max-w-md bg-(--ep-s2) border-t border-(--ep-line)/40 rounded-t-2xl p-5 space-y-3 overflow-y-auto flex flex-col"
        style={{ maxHeight: "88dvh", paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)" }}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold uppercase tracking-widest text-(--ep-strong)">
            {t("Ajouter un exercice")}
          </p>
          <button onClick={close} aria-label={t("Fermer")} className="p-1 text-(--ep-muted) hover:text-(--ep-strong) transition-colors">
            <X size={18} />
          </button>
        </div>

        {creating ? (
          <CreateExerciseForm
            initialName={search}
            onCreated={(input) => {
              onAdd(input);
              close();
            }}
            onCancel={() => setCreating(false)}
          />
        ) : (
          <>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-muted)" />
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Rechercher un exercice…")} aria-label={t("Rechercher un exercice…")}
                className="w-full bg-(--ep-s1) border border-(--ep-line)/30 rounded-lg pl-9 pr-3 py-2.5 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/50"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
              <button
                onClick={() => setActiveGroup(null)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                  activeGroup === null
                    ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                    : "border-(--ep-line)/25 text-(--ep-muted)"
                }`}
              >
                {t("Tout")}
              </button>
              {LIBRARY_MUSCLE_GROUPS.filter((g) => groupCounts[g]).map((g) => (
                <button
                  key={g}
                  onClick={() => setActiveGroup(g)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                    activeGroup === g
                      ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                      : "border-(--ep-line)/25 text-(--ep-muted)"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 min-h-[120px]">
              {loading && (
                <div className="flex justify-center py-8">
                  <div className="w-5 h-5 border-2 border-(--ep-accent) border-t-transparent rounded-full animate-spin" />
                </div>
              )}

              {!loading && !search && !activeGroup && recentExercises.length > 0 && (
                <>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) pt-0.5">
                    {t("Récents")}
                  </p>
                  {recentExercises.map((ex) => (
                    <button
                      key={`recent-${ex.name}`}
                      onClick={() => selectRecent(ex)}
                      className="w-full flex items-center gap-3 bg-(--ep-s1) border border-(--ep-line)/20 hover:border-(--ep-accent)/40 rounded-lg px-3 py-2.5 text-left transition-colors"
                    >
                      <div className="w-8 h-8 rounded-lg bg-(--ep-s2) border border-(--ep-line)/25 flex items-center justify-center flex-shrink-0">
                        <Dumbbell size={14} className="text-(--ep-muted)" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-(--ep-strong) truncate">{ex.name}</p>
                        <p className="text-[11px] text-(--ep-muted) truncate">{ex.muscleGroup}</p>
                      </div>
                    </button>
                  ))}
                </>
              )}

              {!loading && !search && !activeGroup && mostUsedExercises.length > 0 && (
                <>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) pt-1.5">
                    {t("Plus loggués")}
                  </p>
                  {mostUsedExercises.map((ex) => (
                    <button
                      key={`mostused-${ex.name}`}
                      onClick={() => selectRecent(ex)}
                      className="w-full flex items-center gap-3 bg-(--ep-s1) border border-(--ep-line)/20 hover:border-(--ep-accent)/40 rounded-lg px-3 py-2.5 text-left transition-colors"
                    >
                      <div className="w-8 h-8 rounded-lg bg-(--ep-s2) border border-(--ep-line)/25 flex items-center justify-center flex-shrink-0">
                        <Dumbbell size={14} className="text-(--ep-muted)" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-(--ep-strong) truncate">{ex.name}</p>
                        <p className="text-[11px] text-(--ep-muted) truncate">{ex.muscleGroup}</p>
                      </div>
                    </button>
                  ))}
                </>
              )}

              {!loading && !search && !activeGroup && (recentExercises.length > 0 || mostUsedExercises.length > 0) && (
                <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) pt-1.5">
                  {t("Toute la bibliothèque")}
                </p>
              )}

              {!loading &&
                filtered.map((ex) => (
                  <button
                    key={ex.id}
                    onClick={() => select(ex)}
                    className="w-full flex items-center gap-3 bg-(--ep-s1) border border-(--ep-line)/20 hover:border-(--ep-accent)/40 rounded-lg px-3 py-2.5 text-left transition-colors"
                  >
                    <div className="w-8 h-8 rounded-lg bg-(--ep-s2) border border-(--ep-line)/25 flex items-center justify-center flex-shrink-0">
                      <Dumbbell size={14} className="text-(--ep-muted)" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-(--ep-strong) truncate">{ex.name}</p>
                      <p className="text-[11px] text-(--ep-muted) truncate">
                        {ex.muscle_group}
                        {ex.equipment && ` · ${ex.equipment}`}
                      </p>
                    </div>
                  </button>
                ))}

              {!loading && !fetched && (
                <p className="text-xs text-(--ep-muted) italic text-center py-8">
                  {t("Chargement de la bibliothèque…")}
                </p>
              )}

              {!loading && fetched && filtered.length === 0 && (
                <p className="text-xs text-(--ep-muted) italic text-center py-6">
                  {t("Aucun exercice trouvé.")}
                </p>
              )}
            </div>

            <button
              onClick={() => setCreating(true)}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 border border-dashed border-(--ep-line)/25 hover:border-(--ep-line)/50 rounded-lg transition-colors"
            >
              <Plus size={12} />
              {search.trim()
                ? `Créer "${search.trim()}" comme nouvel exercice`
                : t("Créer un nouvel exercice")}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
