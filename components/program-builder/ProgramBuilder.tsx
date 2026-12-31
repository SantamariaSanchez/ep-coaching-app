"use client";

import Select from "@/components/ui/Select";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Check,
  ClipboardList,
  BookmarkPlus,
  X,
  Loader2,
  ChevronDown,
} from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import type { ProgramWithDays, ProgramInput } from "@/utils/programs";
import type { ClientIntake } from "@/utils/client-intake";
import type { ScheduleBlock } from "@/utils/agenda";
import type { ProgramTemplateWithDays, ProgramTemplateInput } from "@/utils/program-templates";
import type { LibraryExercise } from "@/utils/exercise-library";
import type { TrainingGym } from "@/utils/training-gyms";
import { equipmentFilterFor } from "@/lib/gym-equipment";
import { movementOf } from "@/lib/exercise-catalogue";
import { MUSCLE_GROUPS, MUSCLE_SUBGROUPS, type MuscleGroup } from "@/lib/volume-data";
import { TENSION_FOCUS_LABELS, TENSION_FOCUS_OPTIONS } from "@/lib/exercise-library-content";
import { findSwapCandidate, generateProgramPlan, recoveryFromIntake } from "@/lib/plan-generator";
import type { RecoveryStatus, TrainingLevel } from "@/lib/coaching-knowledge";
import { spreadWeekdays } from "@/lib/lighter-program";
import Sheet from "@/components/nutrition/Sheet";
import ProgramSpace from "./ProgramSpace";
import QuickStart, { type QuickAnswers } from "./QuickStart";
import SessionSheet from "./SessionSheet";
import ClientContextPanel, { plannedVolume, volumeColor, SPORT_BLOCK, type ContextPhotos } from "./ClientContextPanel";
import {
  type SheetDay,
  type SheetRow,
  SPLITS,
  DEFAULT_ROWS,
  daysFromInput,
  daysFromProgram,
  daysFromTemplate,
  daysToInput,
  emptyDay,
  emptyRow,
  isGeneratedLabel,
  isRowFilled,
  splitLabels,
  timesPerWeek,
  uid,
  upgradeDays,
} from "./sheet-model";

interface BuilderState {
  name: string;
  objective: string;
  coach_notes: string;
  type: string;
  days: SheetDay[];
}

function initState(program: ProgramWithDays | null): BuilderState {
  return {
    // « Custom » : nom posé d'office par d'anciens enregistrements.
    name: program?.name && program.name !== "Custom" ? program.name : "",
    objective: program?.objective ?? "",
    coach_notes: program?.coach_notes ?? "",
    type: program?.type ?? "Custom",
    days: daysFromProgram(program),
  };
}

function parseMinutes(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const h = raw.match(/(\d+)\s*h\s*(\d+)?/i);
  if (h) return parseInt(h[1]) * 60 + (h[2] ? parseInt(h[2]) : 0);
  const nums = raw.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length === 0) return null;
  const n = Math.max(...nums);
  return n <= 4 ? n * 60 : n;
}

export type SaveProgramFn = (
  clientId: string,
  input: ProgramInput,
  opts?: { notify?: boolean; isUpdate?: boolean }
) => Promise<{ error?: string }>;

export default function ProgramBuilder({
  clientId,
  clientName,
  program,
  intake = null,
  recovery: recoveryProp = null,
  priorityMuscles = [],
  experienceLevel = "intermediaire",
  templates = [],
  scheduleBlocks = [],
  photos = { gym: [], physique: [] },
  gyms = [],
  saveProgram,
  saveAsTemplate,
  removeProgram,
  presets = [],
  rhythm = null,
  startDay = 0,
  mode = "client",
  simple = false,
  programHref,
  clientHref,
}: {
  clientId: string;
  clientName: string;
  program: ProgramWithDays | null;
  intake?: ClientIntake | null;
  /** Récupération calculée sur les bilans récents ; absente : on retombe sur la fiche d'onboarding. */
  recovery?: RecoveryStatus | null;
  /** Muscles choisis en priorité à l'arrivée. */
  priorityMuscles?: string[];
  /** Niveau d'entraînement du client (quiz d'onboarding), pour le volume de départ et le choix des exercices. */
  experienceLevel?: TrainingLevel;
  templates?: ProgramTemplateWithDays[];
  scheduleBlocks?: ScheduleBlock[];
  photos?: ContextPhotos;
  /** Salles d'entraînement du client (matériel et photos). */
  gyms?: TrainingGym[];
  saveProgram: SaveProgramFn;
  saveAsTemplate?: (input: ProgramTemplateInput) => Promise<{ id?: string; error?: string }>;
  /** Retire le programme actif (rendu possible par « Annuler »). */
  removeProgram?: (restore?: boolean) => Promise<{ error?: string }>;
  /** Programmes tout prêts, proposés comme modèles. */
  presets?: { id: string; name: string; input: ProgramInput }[];
  /** Ses séances des 4 dernières semaines, pour proposer un nombre qui rentre dans sa vraie semaine. */
  rhythm?: { done28d: number; since28d: boolean } | null;
  /** Séance ouverte à l'arrivée. */
  startDay?: number;
  /** "self" : le coach programme pour lui-même (pas de fiche client ni de notif). */
  mode?: "client" | "self";
  /** Toujours l'espace plein écran, même sur ordinateur. */
  simple?: boolean;
  programHref: string;
  clientHref?: string;
}) {
  const tr = useT();
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const firstName = clientName.split(" ")[0] || clientName;
  const draftKey = `ep-prog-draft:${clientId}`;

  const [state, setState] = useState<BuilderState>(() => initState(program));
  const [dirty, setDirty] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);
  const [draftOffer, setDraftOffer] = useState<{ savedAt: string; state: BuilderState } | null>(null);
  const [notify, setNotify] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [planNotes, setPlanNotes] = useState<string[]>([]);
  const [delivered, setDelivered] = useState(false);
  const [mobilePanel, setMobilePanel] = useState(false);
  const [templateMenu, setTemplateMenu] = useState(false);
  const [templateForm, setTemplateForm] = useState<{ name: string; busy: boolean; done: boolean; error: string | null } | null>(null);
  const [detailsFor, setDetailsFor] = useState<{ dayId: string; rowId: string } | null>(null);
  const [library, setLibrary] = useState<LibraryExercise[]>([]);

  const [currentId, setCurrentId] = useState<string | null>(() => {
    const d = program?.days[startDay];
    return d ? state.days.find((x) => x.label === d.day_label && (!d.weekday || x.weekdays.includes(d.weekday)))?.id ?? null : null;
  });
  const [picking, setPicking] = useState(false);
  // Téléphone : l'espace plein écran au lieu du tableau (même seuil que la nav).
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const set = () => setIsMobile(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  const space = simple || isMobile;

  useEffect(() => {
    fetch("/api/exercise-library")
      .then((r) => r.json())
      .then((d) => setLibrary(d.exercises ?? []))
      .catch(() => {});
  }, []);

  // ── Brouillon automatique (sur cet appareil) ─────────────────────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw) as { savedAt: string; basedOn: string | null; state: BuilderState };
      draft.state.days = upgradeDays(draft.state.days);
      // Brouillon périmé : le programme a été livré depuis (autre appareil).
      if (draft.basedOn !== (program?.id ?? null)) {
        localStorage.removeItem(draftKey);
        return;
      }
      if (simple || window.matchMedia("(max-width: 767px)").matches) {
        // Dans l'espace plein écran, on reprend là où on en était.
        setState(draft.state);
        setDirty(true);
        toast(tr("Brouillon repris."), { actionLabel: tr("Repartir du programme"), onAction: () => { localStorage.removeItem(draftKey); setState(initState(program)); setDirty(false); } });
        return;
      }
      setDraftOffer({ savedAt: draft.savedAt, state: draft.state });
    } catch {
      // stockage indisponible : pas de brouillon, rien de grave
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule reprise, à l'arrivée
  }, [draftKey, program?.id]);

  useEffect(() => {
    if (!dirty || delivered) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ savedAt: new Date().toISOString(), basedOn: program?.id ?? null, state }));
        setDraftSavedAt(new Date());
      } catch {
        // plein ou bloqué
      }
    }, 700);
    return () => clearTimeout(t);
  }, [state, dirty, delivered, draftKey, program?.id]);

  useEffect(() => {
    if (!dirty || delivered) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, delivered]);

  const update = useCallback((fn: (s: BuilderState) => BuilderState) => {
    setState(fn);
    setDirty(true);
    setDelivered(false);
  }, []);

  /** Remplace tout ou partie du programme, avec « Annuler » plutôt qu'une question avant. */
  function replaceWithUndo(message: string, fn: (s: BuilderState) => BuilderState) {
    const before = state;
    update(fn);
    if (before.days.some((d) => d.rows.some(isRowFilled))) toast(message, { onAction: () => update(() => before) });
  }

  const agendaDays = useMemo(() => {
    const set = new Set<number>();
    for (const b of scheduleBlocks) if (!b.specific_date && SPORT_BLOCK.test(b.label)) set.add(b.day_of_week);
    return set;
  }, [scheduleBlocks]);

  // ── Séances ──────────────────────────────────────────────────────────────
  const sessionCount = state.days.length;
  const suggestedCount = intake?.sessions_desired && intake.sessions_desired >= 1 && intake.sessions_desired <= 7 ? intake.sessions_desired : null;

  function setSplit(key: string) {
    update((s) => {
      // Aucune séance encore : choisir le split les crée directement (le
      // nombre voulu par le client s'il l'a donné, sinon le classique du
      // split), sans repasser par « Combien de séances ? ».
      if (s.days.length === 0 && key !== "Custom") {
        const n = suggestedCount ?? (key === "Upper/Lower" ? 4 : key === "PPL" ? 3 : 3);
        return { ...s, type: key, days: splitLabels(key, n).map((l) => emptyDay(l)) };
      }
      const labels = splitLabels(key, Math.max(s.days.length, 1));
      return {
        ...s,
        type: key,
        days: s.days.map((d, i) =>
          !d.label.trim() || isGeneratedLabel(d.label) || !d.rows.some(isRowFilled) ? { ...d, label: labels[i] } : d
        ),
      };
    });
  }

  function updateDay(day: SheetDay) {
    update((s) => ({ ...s, days: s.days.map((d) => (d.id === day.id ? day : d)) }));
  }

  function moveDay(idx: number, dir: -1 | 1) {
    update((s) => {
      const next = idx + dir;
      if (next < 0 || next >= s.days.length) return s;
      const days = [...s.days];
      [days[idx], days[next]] = [days[next], days[idx]];
      return { ...s, days };
    });
  }

  function duplicateDay(idx: number) {
    update((s) => {
      const src = s.days[idx];
      const copy: SheetDay = {
        ...src,
        id: uid(),
        label: `${src.label} 2`,
        weekdays: [],
        rows: src.rows.map((r) => ({ ...r, id: uid(), superset: r.superset ? `${r.superset}-c` : null })),
      };
      const days = [...s.days];
      days.splice(idx + 1, 0, copy);
      return { ...s, days };
    });
  }

  function removeDay(idx: number) {
    replaceWithUndo(tr("Séance « {label} » supprimée.", { label: state.days[idx].label }), (s) => ({ ...s, days: s.days.filter((_, i) => i !== idx) }));
  }

  function addDay() {
    update((s) => ({ ...s, days: [...s.days, emptyDay(splitLabels(s.type, s.days.length + 1)[s.days.length])] }));
    setTimeout(() => document.getElementById("builder-end")?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
  }

  function loadTemplate(t: ProgramTemplateWithDays) {
    setTemplateMenu(false);
    showSessions();
    replaceWithUndo(tr("Modèle « {name} » chargé.", { name: t.name }), (s) => ({
      ...s,
      name: s.name || t.name,
      type: t.type ?? s.type,
      objective: s.objective || t.objective || "",
      days: daysFromTemplate(t),
    }));
  }

  // Base automatique : toute la semaine pré-remplie d'après la fiche
  // (blessures, exercices qui font mal, matériel détesté, salle ou maison),
  // avec séries/reps/RIR/repos par défaut. Le coach n'a plus qu'à ajuster.
  // Ce que le client a demandé et ce que le programme contient : on le montre au coach, sans rien modifier.
  const reviewNotes: string[] = [];
  const filledDays = state.days.filter((d) => d.rows.some(isRowFilled)).length;
  if (suggestedCount && filledDays > 0 && filledDays !== suggestedCount) {
    reviewNotes.push(tr("{name} souhaite {n} séances par semaine, le programme en compte {m}. À revoir avec {name} : rien n'a été changé.", { name: firstName, n: suggestedCount, m: filledDays }));
  }
  if (intake?.preferred_split && filledDays > 0) {
    reviewNotes.push(tr("Split préféré par {name} : « {split} ». Compare avec le découpage actuel.", { name: firstName, split: intake.preferred_split }));
  }
  const quickInitial: QuickAnswers = {
    sessions: sessionCount || suggestedCount || 3,
    level: experienceLevel,
    access: intake?.training_access ?? "salle",
    muscles: priorityMuscles,
    minutes: [30, 45, 60, 75, 90].reduce((a, b) => (Math.abs(b - (parseMinutes(intake?.session_duration) ?? 60)) < Math.abs(a - (parseMinutes(intake?.session_duration) ?? 60)) ? b : a)),
  };
  // Salle par défaut pour la base automatique : celle de la première séance qui en a une, sinon la première salle.
  const defaultGym = gyms.find((g) => g.id === state.days.find((d) => d.gym_id)?.gym_id) ?? gyms[0] ?? null;
  function generateBase({ sessions: n, level, access, minutes, muscles }: QuickAnswers) {
    setTemplateMenu(false);
    if (library.length === 0) {
      setError(tr("La bibliothèque d'exercices charge encore, réessaie dans une seconde."));
      return;
    }
    const plan = generateProgramPlan(
      n,
      library,
      intake?.disliked_equipment ?? null,
      intake?.exercises_problematic ?? null,
      access,
      intake?.injuries ?? null,
      { level, recovery: recoveryProp ?? recoveryFromIntake(intake), sessionMinutes: minutes, priorityGroups: muscles, gymEquipment: access === "salle" ? equipmentFilterFor(defaultGym) : null, keepText: intake?.exercises_that_work ?? null }
    );
    const draft = plan.days;
    setPlanNotes(plan.notes);
    // Les créneaux de sport déjà dans l'agenda, sinon des jours bien espacés.
    const weekdays = spreadWeekdays(agendaDays.size >= n ? [...agendaDays] : [1, 2, 3, 4, 5, 6], n);
    showSessions();
    replaceWithUndo(tr("Nouvelles séances créées."), (s) => ({
      ...s,
      type: "Custom",
      days: draft.map((d, i) => {
        const rows = d.exercises.map((e) => ({
          ...emptyRow({ sets: e.sets, reps: e.reps, rir: e.rir, rest: `${Math.floor(Number(e.rest_seconds) / 60)}:${String(Number(e.rest_seconds) % 60).padStart(2, "0")}` }),
          name: e.name,
          muscle_group: e.muscle_group,
          muscle_subgroup: e.muscle_subgroup ?? "",
          is_direct: e.is_direct,
        }));
        while (rows.length < DEFAULT_ROWS) rows.push(emptyRow());
        return { ...emptyDay(d.dayLabel, 0), rows, weekdays: weekdays[i] ? [weekdays[i]!] : [], gym_id: access === "salle" ? defaultGym?.id ?? null : null };
      }),
    }));
  }

  /** Amène l'écran sur les séances qui viennent d'être créées. */
  function showSessions() {
    setTimeout(() => document.getElementById("builder-top")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }

  function loadCurrentProgram() {
    setTemplateMenu(false);
    if (program) replaceWithUndo(tr("Programme actuel rechargé."), () => initState(program));
  }

  // ── Détails et remplacement d'un exercice ───────────────────────────────
  function patchRow(dayId: string, rowId: string, patch: Partial<SheetRow>) {
    update((s) => ({
      ...s,
      days: s.days.map((d) => (d.id !== dayId ? d : { ...d, rows: d.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)) })),
    }));
  }

  function swapRow(dayId: string, rowId: string) {
    const day = state.days.find((d) => d.id === dayId);
    const row = day?.rows.find((r) => r.id === rowId);
    if (!day || !row) return;
    // Un nom écrit à la main garde le mouvement qui est derrière.
    const move = movementOf(row.name);
    const current = library.find((l) => l.name.toLowerCase() === row.name.trim().toLowerCase()) ?? (move && { muscle_group: move.group, category: move.category });
    if (!current?.category) return;
    const next = findSwapCandidate(
      { muscle_group: current.muscle_group, category: current.category },
      library,
      intake?.disliked_equipment ?? null,
      intake?.exercises_problematic ?? null,
      intake?.injuries ?? null,
      intake?.training_access ?? null,
      day.rows.flatMap((r) => [r.name, movementOf(r.name)?.name ?? r.name]),
      experienceLevel,
      equipmentFilterFor(gyms.find((g) => g.id === day.gym_id)),
      intake?.exercises_that_work ?? null
    );
    if (!next) return toast(tr("Pas d'autre exercice proche avec ce matériel."));
    patchRow(dayId, rowId, { name: next.name, muscle_group: next.muscle_group, muscle_subgroup: next.muscle_subgroup ?? "" });
    toast(tr("{a} remplacé par {b}.", { a: row.name, b: next.name }), { onAction: () => patchRow(dayId, rowId, { name: row.name, muscle_group: row.muscle_group, muscle_subgroup: row.muscle_subgroup }) });
  }

  // ── Volume en direct ─────────────────────────────────────────────────────
  const liveVolume = useMemo(() => {
    const v: Record<string, number> = {};
    for (const d of state.days)
      for (const r of d.rows) {
        if (!isRowFilled(r) || !r.is_direct || !r.muscle_group) continue;
        const sets = parseInt(r.sets, 10);
        if (sets > 0) v[r.muscle_group] = (v[r.muscle_group] ?? 0) + sets * timesPerWeek(d);
      }
    return v;
  }, [state.days]);
  const previousVolume = useMemo(() => plannedVolume(program), [program]);
  const volumeGroups = Object.keys({ ...previousVolume, ...liveVolume }).sort((a, b) => (liveVolume[b] ?? 0) - (liveVolume[a] ?? 0));
  const [showVolume, setShowVolume] = useState(false);

  const sessionMinutesTarget = parseMinutes(intake?.session_duration);

  const totalExercises = state.days.reduce((a, d) => a + d.rows.filter(isRowFilled).length, 0);
  const incomplete = state.days.reduce((a, d) => a + d.rows.filter((r) => isRowFilled(r) && (!r.sets || !r.reps)).length, 0);

  // ── Livraison ────────────────────────────────────────────────────────────
  async function deliver() {
    setError(null);
    if (totalExercises === 0) {
      setError(tr("Ajoute au moins un exercice avant de livrer."));
      return;
    }
    if (incomplete > 0) {
      const ok = await confirm(
        tr("{n} exercice(s) sans séries ou reps. Le client verra « à définir ». Livrer quand même ?", { n: incomplete })
      );
      if (!ok) return;
    }
    const input: ProgramInput = {
      name: state.name.trim() || (state.type !== "Custom" ? `${SPLITS.find((s) => s.key === state.type)?.label ?? "Programme"}` : tr("Programme")),
      type: state.type || null,
      frequency: state.days.reduce((a, d) => a + timesPerWeek(d), 0) || null,
      objective: state.objective.trim() || null,
      coach_notes: state.coach_notes.trim() || null,
      volume_targets: program?.volume_targets ?? null,
      days: daysToInput(state.days).filter((d) => d.exercises.length > 0 || state.days.length === 1),
    };
    setSaving(true);
    const res = await saveProgram(clientId, input, { notify: mode === "client" && notify, isUpdate: !!program });
    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    setDirty(false);
    setDelivered(true);
    setDraftOffer(null);
    if (space) {
      toast(mode === "client" ? (notify ? tr("Livré. {name} est au courant.", { name: firstName }) : tr("Programme enregistré.")) : tr("Programme enregistré."));
      router.push(programHref);
    }
    router.refresh();
  }

  async function deleteProgram() {
    if (!removeProgram) return;
    const res = await removeProgram().catch(() => ({ error: tr("Connexion perdue, réessaie.") }));
    if (res.error) { toast(res.error, { error: true }); return; }
    try { localStorage.removeItem(draftKey); } catch {}
    setDirty(false);
    toast(tr("Programme supprimé."), { onAction: async () => { await removeProgram(true); router.refresh(); } });
    router.push(programHref);
    router.refresh();
  }

  async function keepAsTemplate(name: string): Promise<boolean> {
    if (!saveAsTemplate) return false;
    const res = await saveAsTemplate({
      name,
      type: state.type || null,
      frequency: state.days.length || null,
      objective: state.objective.trim() || null,
      notes: state.coach_notes.trim() || null,
      days: daysToInput(state.days.map((d) => ({ ...d, weekdays: [] }))),
    }).catch(() => ({ error: tr("Connexion perdue, réessaie.") }));
    toast(res.error ?? tr("Modèle enregistré"), res.error ? { error: true } : undefined);
    return !res.error;
  }

  async function saveTemplate() {
    if (!saveAsTemplate || !templateForm) return;
    const name = templateForm.name.trim();
    if (!name) {
      setTemplateForm({ ...templateForm, error: tr("Donne un nom au modèle.") });
      return;
    }
    setTemplateForm({ ...templateForm, busy: true, error: null });
    const res = await saveAsTemplate({
      name,
      type: state.type || null,
      frequency: state.days.length || null,
      objective: state.objective.trim() || null,
      notes: state.coach_notes.trim() || null,
      days: daysToInput(state.days.map((d) => ({ ...d, weekdays: [] }))),
    });
    setTemplateForm(res.error ? { ...templateForm, busy: false, error: res.error } : { ...templateForm, busy: false, done: true });
    if (!res.error) setTimeout(() => setTemplateForm(null), 2000);
  }

  // Ctrl+S : livrer sans chercher le bouton.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!saving) deliver();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const detailsDay = detailsFor ? state.days.find((d) => d.id === detailsFor.dayId) : null;
  const detailsRow = detailsDay?.rows.find((r) => r.id === detailsFor?.rowId) ?? null;

  const panel =
    mode === "client" ? (
      <ClientContextPanel
        clientName={clientName}
        intake={intake}
        scheduleBlocks={scheduleBlocks}
        currentProgram={program}
        photos={photos}
        coachNotes={state.coach_notes}
        onCoachNotesChange={(v) => update((s) => ({ ...s, coach_notes: v }))}
        clientHref={clientHref}
      />
    ) : null;

  // Écran pas encore mesuré : rien, plutôt que le tableau qui clignote.
  if (!simple && isMobile === null) return null;
  if (space) {
    const idx = Math.max(0, state.days.findIndex((d) => d.id === currentId));
    const cur = state.days[idx] ?? null;
    const models = [...templates.map((t) => ({ id: t.id, name: t.name, sessions: t.days.length })), ...presets.map((p) => ({ id: p.id, name: p.name, sessions: p.input.days.length }))];
    const addSession = () => {
      const day = emptyDay(splitLabels(state.type, state.days.length + 1)[state.days.length]);
      update((s) => ({ ...s, days: [...s.days, day] }));
      setCurrentId(day.id);
    };
    const removeSession = (i: number) => {
      if (i === idx) setCurrentId((state.days[i + 1] ?? state.days[i - 1])?.id ?? null);
      removeDay(i);
    };
    return (
      <ProgramSpace
        name={state.name}
        onName={(name) => update((s) => ({ ...s, name }))}
        days={state.days}
        currentId={cur?.id ?? null}
        onCurrent={setCurrentId}
        onAddDay={addSession}
        onOrder={(days) => update((s) => ({ ...s, days }))}
        onDuplicateDay={duplicateDay}
        onRemoveDay={removeSession}
        self={mode === "self"}
        onAddExercise={() => setPicking(true)}
        canSave={dirty && totalExercises > 0}
        saving={saving}
        saveLabel={mode === "client" ? tr("Livrer") : tr("Enregistrer")}
        onSave={deliver}
        onClose={() => router.push(programHref)}
        error={error}
        volume={liveVolume}
        priority={priorityMuscles}
        volumeBefore={program ? previousVolume : {}}
        quick={{ initial: quickInitial, busy: library.length === 0, self: mode === "self", rhythm }}
        onCreate={generateBase}
        onBlank={addSession}
        templates={models}
        onTemplate={(id) => {
          const t = templates.find((x) => x.id === id);
          if (t) return loadTemplate(t);
          const p = presets.find((x) => x.id === id);
          if (p) replaceWithUndo(tr("Modèle « {name} » chargé.", { name: p.name }), (s) => ({ ...s, name: s.name || p.name, type: p.input.type ?? s.type, days: daysFromInput(p.input.days) }));
        }}
        onSaveTemplate={saveAsTemplate && totalExercises > 0 ? keepAsTemplate : undefined}
        onDeleteProgram={program && removeProgram ? deleteProgram : undefined}
        notify={notify}
        onNotify={mode === "client" ? setNotify : undefined}
        clientName={firstName}
        panel={panel}
      >
        {cur && (
          <SessionSheet
            key={cur.id}
            day={cur}
            index={idx}
            total={state.days.length}
            library={library}
            simple
            gyms={gyms}
            intake={intake}
            agendaDays={agendaDays}
            sessionMinutesTarget={sessionMinutesTarget}
            picking={picking}
            onPicking={setPicking}
            onChange={updateDay}
            volume={liveVolume}
            onMove={(dir) => moveDay(idx, dir)}
            onDuplicate={() => duplicateDay(idx)}
            onRemove={() => removeSession(idx)}
            onOpenDetails={() => {}}
            onSwap={(rowId) => swapRow(cur.id, rowId)}
          />
        )}
      </ProgramSpace>
    );
  }

  const templateList = templates.length > 0 && (
    <div className="ep-group mt-6">
      {templates.map((m) => <button key={m.id} type="button" className="ep-group-row" onClick={() => loadTemplate(m)}><span className="ep-group-text"><strong>{m.name}</strong></span><span className="ep-group-side">{m.days.length} ×</span></button>)}
    </div>
  );

  return (
    <div className={mode === "client" ? "lg:grid lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)] lg:gap-5" : ""}>
      {panel && (
        <aside className="hidden lg:block">
          <div className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto pr-1 pb-6 ep-scroll-thin">{panel}</div>
        </aside>
      )}

      <div className="min-w-0">
        {/* Brouillon retrouvé */}
        {draftOffer && !dirty && (
          <div className="mb-4 rounded-3xl bg-(--ep-s1) p-5">
            <p className="text-[17px] font-semibold text-(--ep-strong)">{tr("Tu avais commencé un programme")}</p>
            <p className="mt-1 text-[15px] text-(--ep-muted)">{new Date(draftOffer.savedAt).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" })}, {tr("pas encore enregistré")}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setState(draftOffer.state);
                  setDirty(true);
                  setDraftOffer(null);
                }}
                className="ep-btn-primary"
              >
                {tr("Reprendre")}
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem(draftKey);
                  } catch {}
                  setDraftOffer(null);
                }}
                className="ep-btn-secondary"
              >
                {tr("Ignorer")}
              </button>
            </div>
          </div>
        )}

        {panel && (
          <button type="button" onClick={() => setMobilePanel(true)} className="ep-btn-secondary lg:hidden w-full mb-4">
            <ClipboardList size={18} aria-hidden /> {tr("Fiche")} {firstName}
          </button>
        )}

        <div id="builder-top" className="scroll-mt-20" />
        {/* Nom, objectif, et repartir d'une nouvelle base */}
        {state.days.length > 0 && (
          <div className="mb-5 space-y-3">
            <input
              value={state.name}
              onChange={(e) => update((s) => ({ ...s, name: e.target.value }))}
              placeholder={tr("Nom du programme")}
              aria-label={tr("Nom du programme")}
              className="ep-build-input"
              style={{ fontSize: 19, fontWeight: 650 }}
            />
            <input
              value={state.objective}
              onChange={(e) => update((s) => ({ ...s, objective: e.target.value }))}
              placeholder={tr("L'objectif, en une phrase")}
              aria-label={tr("Objectif du bloc")}
              className="ep-build-input"
            />
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tr("Split")}>
              {SPLITS.map((sp) => (
                <button key={sp.key} type="button" onClick={() => setSplit(sp.key)} aria-pressed={state.type === sp.key} className="ep-chip">{tr(sp.label)}</button>
              ))}
            </div>
            <button type="button" onClick={() => setTemplateMenu(true)} className="ep-btn-secondary w-full md:w-auto">{tr("Refaire les séances")}</button>
          </div>
        )}
        {templateMenu && (
          <Sheet title={tr("Refaire les séances")} subtitle={tr("Tes séances actuelles seront remplacées")} onClose={() => setTemplateMenu(false)}>
            {program && program.days.length > 0 && dirty && (
              <button type="button" onClick={loadCurrentProgram} className="ep-btn-secondary w-full mb-6">{tr("Revenir au programme enregistré")}</button>
            )}
            <>
<QuickStart
              initial={quickInitial}
              self={mode === "self"}
              busy={library.length === 0}
              rhythm={rhythm}
              onCreate={(a) => { setTemplateMenu(false); generateBase(a); }}
            />
{templateList}
</>
          </Sheet>
        )}

        {/* Séances */}
        {state.days.length === 0 ? (
          <>
<QuickStart
            initial={quickInitial}
            self={mode === "self"}
            busy={library.length === 0}
            rhythm={rhythm}
            onCreate={generateBase}
          />
{templateList}
</>
        ) : (
          <div className="space-y-4">
            {state.days.map((d, i) => (
              <SessionSheet
                key={d.id}
                day={d}
                index={i}
                total={state.days.length}
                library={library}
                gyms={gyms}
                gymsHref={mode === "client" ? `/dashboard/coach/clients/${clientId}/salles` : programHref.includes("/coach/") ? "/dashboard/coach/exercises?tab=mine" : "/dashboard/client/exercises?tab=mine"}
                intake={intake}
                agendaDays={agendaDays}
                sessionMinutesTarget={sessionMinutesTarget}
                onChange={updateDay}
                onMove={(dir) => moveDay(i, dir)}
                onDuplicate={() => duplicateDay(i)}
                onRemove={() => removeDay(i)}
                onOpenDetails={(rowId) => setDetailsFor({ dayId: d.id, rowId })}
                onSwap={(rowId) => swapRow(d.id, rowId)}
              />
            ))}
            {state.days.length < 7 && (
              <button
                type="button"
                onClick={addDay}
                className="ep-btn-secondary w-full"
              >
                <Plus size={18} aria-hidden /> {tr("Ajouter une séance")}
              </button>
            )}
          </div>
        )}
        <div id="builder-end" />

        {volumeGroups.length > 0 && (
          <div className="ep-group mt-4">
            <button type="button" onClick={() => setShowVolume((v) => !v)} aria-expanded={showVolume} className="ep-food-pick">
              <span className="ep-group-text"><strong>{tr("Séries par muscle et par semaine")}</strong></span>
              <ChevronDown size={20} aria-hidden className={`text-(--ep-muted) transition-transform ${showVolume ? "rotate-180" : ""}`} />
            </button>
            {showVolume && (
              <ul className="px-[18px] pb-4">
                {volumeGroups.map((g) => {
                  const now = liveVolume[g] ?? 0;
                  const before = previousVolume[g];
                  return (
                    <li key={g} className="flex items-baseline justify-between py-2 text-[16px]">
                      <span className="text-(--ep-strong)">{tr(g)}</span>
                      <span className="tabular-nums">
                        {before != null && before !== now && program && <span className="mr-2 text-[14px] text-(--ep-muted)">{tr("avant")} {before}</span>}
                        <b style={{ color: volumeColor(g, now) }}>{now}</b>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Enregistrer comme modèle */}
        {saveAsTemplate && totalExercises > 0 && (
          <div className="mt-4">
            {templateForm ? (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-(--ep-line)/30 bg-(--ep-s5) p-2.5">
                {templateForm.done ? (
                  <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-green-400">
                    <Check size={13} /> {tr("Modèle enregistré")}
                  </p>
                ) : (
                  <>
                    <input
                      autoFocus
                      value={templateForm.name}
                      onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                      onKeyDown={(e) => e.key === "Enter" && saveTemplate()}
                      placeholder={tr("Nom du modèle")}
                      aria-label={tr("Nom du modèle")}
                      className="flex-1 min-w-[180px] bg-(--ep-shade)/30 border border-(--ep-line)/30 rounded-md px-2.5 py-1.5 text-[12.5px] text-(--ep-strong) outline-none focus:border-(--ep-accent)/50"
                    />
                    <button type="button" onClick={saveTemplate} disabled={templateForm.busy} className="rounded-md bg-(--ep-accent)/20 border border-(--ep-accent)/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-strong) disabled:opacity-50">
                      {templateForm.busy ? "…" : tr("Enregistrer")}
                    </button>
                    <button type="button" onClick={() => setTemplateForm(null)} aria-label={tr("Annuler")} className="p-1.5 text-(--ep-muted) hover:text-(--ep-strong)">
                      <X size={14} />
                    </button>
                    {templateForm.error && <p className="w-full text-[11.5px] text-red-400">{templateForm.error}</p>}
                  </>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setTemplateForm({ name: state.name, busy: false, done: false, error: null })}
                className="min-h-11 inline-flex items-center gap-2 text-[15px] font-medium text-(--ep-muted)"
              >
                <BookmarkPlus size={18} aria-hidden /> {tr("Enregistrer comme modèle réutilisable")}
              </button>
            )}
          </div>
        )}

        {(planNotes.length > 0 || reviewNotes.length > 0) && state.days.length > 0 && (
          <ul className="mt-4 space-y-2 text-[15px] leading-snug text-(--ep-muted)">
            {planNotes.map((n) => <li key={n}>{tr(n)}</li>)}
            {reviewNotes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        )}

        {/* Enregistrer : visible dès qu'il y a quelque chose à garder */}
        {state.days.length > 0 && (delivered || dirty || mode === "client") && (
          <div className="sticky z-30 mt-5 bottom-[calc(80px+env(safe-area-inset-bottom))] md:bottom-3 rounded-[28px] bg-(--ep-s1) p-3" style={{ boxShadow: "0 8px 30px rgba(0,0,0,0.35)" }}>
            {delivered ? (
              <div className="flex flex-wrap items-center gap-3 pl-3">
                <span className="flex-1 min-w-[150px] text-[16px] font-semibold text-(--ep-strong)" role="status">
                  {mode === "client"
                    ? notify
                      ? tr("Programme livré. {name} a reçu une notification.", { name: firstName })
                      : tr("Programme enregistré, sans notification.")
                    : tr("Programme enregistré.")}
                </span>
                <Link href={programHref} onClick={() => window.scrollTo({ top: 0 })} className="ep-btn-primary">{tr("Voir le programme")}</Link>
              </div>
            ) : (
              <>
                {error && <p role="alert" className="px-3 pb-3 text-[15px] text-(--ep-bad)">{error}</p>}
                {mode === "client" && (
                  <label className="flex min-h-11 items-center gap-3 px-3 text-[15px] text-(--ep-strong) cursor-pointer">
                    <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="accent-(--ep-accent) w-5 h-5" />
                    {tr("Prévenir")} {firstName}
                  </label>
                )}
                <button type="button" onClick={deliver} disabled={saving} title="Ctrl+S" className="ep-btn-primary w-full">
                  {saving && <Loader2 size={18} className="animate-spin" aria-hidden />}
                  {mode === "self" ? tr("Enregistrer") : program ? tr("Mettre à jour") : tr("Livrer à {name}", { name: firstName })}
                </button>
                {draftSavedAt && dirty && <p className="pt-2 text-center text-[13px] text-(--ep-muted)">{tr("Brouillon gardé sur ce téléphone")}</p>}
              </>
            )}
          </div>
        )}
        {state.days.length === 0 && error && <p role="alert" className="mt-3 text-[15px] text-(--ep-bad)">{error}</p>}
      </div>

      {/* Fiche client en plein écran sur téléphone */}
      {panel && mobilePanel && (
        <div className="lg:hidden fixed inset-0 z-[70] flex">
          <div className="absolute inset-0 bg-(--ep-shade)/70" onClick={() => setMobilePanel(false)} />
          <div className="relative ml-auto h-full w-[min(92vw,380px)] bg-(--ep-s5) border-l border-(--ep-line)/40 overflow-y-auto p-3 pt-[calc(env(safe-area-inset-top)+12px)]">
            <button type="button" onClick={() => setMobilePanel(false)} aria-label={tr("Fermer")} className="absolute top-[calc(env(safe-area-inset-top)+8px)] right-3 p-1.5 text-(--ep-muted) hover:text-(--ep-strong)">
              <X size={18} />
            </button>
            {panel}
          </div>
        </div>
      )}

      {detailsRow && detailsFor && (
        <RowDetailsDialog
          row={detailsRow}
          onChange={(patch) => patchRow(detailsFor.dayId, detailsFor.rowId, patch)}
          onClose={() => setDetailsFor(null)}
        />
      )}
    </div>
  );
}

// Détails facultatifs d'une ligne : muscle (pour le volume), direct ou non,
// zone de tension et décisions fines. Jamais imposé à l'ajout.
function RowDetailsDialog({ row, onChange, onClose }: { row: SheetRow; onChange: (p: Partial<SheetRow>) => void; onClose: () => void }) {
  const tr = useT();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  const subgroups = row.muscle_group ? MUSCLE_SUBGROUPS[row.muscle_group as MuscleGroup] ?? [] : [];
  const field = "w-full bg-(--ep-shade)/30 border border-(--ep-line)/30 focus:border-(--ep-accent)/50 rounded-md px-2.5 py-1.5 text-[12.5px] text-(--ep-strong) outline-none";
  return (
    <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center">
      <div className="ep-modal-overlay absolute inset-0 bg-(--ep-shade)/70" onClick={onClose} />
      <div className="ep-modal-panel relative w-full sm:max-w-md max-h-[88vh] overflow-y-auto bg-(--ep-s2) border border-(--ep-line)/40 rounded-t-2xl sm:rounded-2xl p-4">
        <div className="flex items-start justify-between gap-3 mb-3">
          <p className="text-[14px] font-semibold text-(--ep-strong)">{row.name || tr("Exercice")}</p>
          <button type="button" onClick={onClose} aria-label={tr("Fermer")} className="text-(--ep-muted) hover:text-(--ep-strong)">
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
            {tr("Muscle")}
            <Select value={row.muscle_group} onChange={(e) => onChange({ muscle_group: e.target.value, muscle_subgroup: "" })} className={`${field} mt-1`}>
              <option value="">-</option>
              {MUSCLE_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </Select>
          </label>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
            {tr("Partie")}
            <Select value={row.muscle_subgroup} onChange={(e) => onChange({ muscle_subgroup: e.target.value })} disabled={subgroups.length === 0} className={`${field} mt-1 disabled:opacity-40`}>
              <option value="">-</option>
              {subgroups.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </Select>
          </label>
        </div>
        <div className="mt-3 flex gap-2">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              type="button"
              onClick={() => onChange({ is_direct: v })}
              className={`flex-1 rounded-md border px-2 py-1.5 text-[11.5px] font-semibold ${row.is_direct === v ? "border-(--ep-accent) bg-(--ep-accent)/15 text-(--ep-strong)" : "border-(--ep-line)/30 text-(--ep-muted)"}`}
            >
              {v ? tr("Compte dans le volume") : tr("Travail indirect")}
            </button>
          ))}
        </div>
        <p className="mt-4 mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{tr("Zone de tension visée")}</p>
        <div className="flex flex-wrap gap-1.5">
          {TENSION_FOCUS_OPTIONS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onChange({ tension_focus: row.tension_focus === t ? "" : t })}
              className={`rounded-md border px-2 py-1 text-[11.5px] ${row.tension_focus === t ? "border-(--ep-accent) bg-(--ep-accent)/15 text-(--ep-strong)" : "border-(--ep-line)/30 text-(--ep-muted)"}`}
            >
              {TENSION_FOCUS_LABELS[t]}
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-2.5">
          {(
            [
              ["rom_notes", tr("Amplitude")],
              ["resistance_notes", tr("Résistance, accessoires")],
              ["availability_notes", tr("Matériel / disponibilité")],
              ["discomfort_notes", tr("Si gêne ou douleur")],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="block text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
              {label}
              <input value={row[k]} onChange={(e) => onChange({ [k]: e.target.value } as Partial<SheetRow>)} className={`${field} mt-1 normal-case tracking-normal font-normal`} />
            </label>
          ))}
        </div>
        <button type="button" onClick={onClose} className="mt-4 w-full rounded-lg bg-(--ep-accent) hover:bg-(--ep-accent-2) py-2.5 text-[12px] font-semibold uppercase tracking-widest text-(--ep-on-accent)">
          {tr("OK")}
        </button>
      </div>
    </div>
  );
}
