"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useState, useMemo, useEffect } from "react";
import {
  Search,
  Plus,
  X,
  Pencil,
  Trash2,
  PlayCircle,
  Video,
  Dumbbell,
  Lock,
  AlertTriangle,
  Image as ImageLucide,
} from "lucide-react";
import type { MissingVideoExercise } from "@/utils/exercise-library";
import { hasUnlocked, FEATURE_UNLOCK_POINTS } from "@/lib/gamification-types";
import {
  LIBRARY_MUSCLE_GROUPS,
  EQUIPMENT_OPTIONS,
  MACHINE_BRANDS,
  CATEGORY_LABELS,
  DIFFICULTY_LABELS,
  EQUIPMENT_TYPES,
  EQUIPMENT_TYPE_LABELS,
  QUALITATIVE_SCALE,
  POSITION_OPTIONS,
  getEquipmentType,
  getSubgroupsFor,
  type EquipmentType,
} from "@/lib/exercise-library-content";
import { createClientSupabase } from "@/lib/supabase-client";
import type { LibraryExercise, ExerciseCategory, ExerciseDifficulty } from "@/utils/exercise-library";
import type { CreateExerciseInput } from "@/app/dashboard/client/exercises/actions";
import EmbeddedVideo from "@/components/ui/EmbeddedVideo";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { equipmentFilterFor, exerciseFeasible } from "@/lib/gym-equipment";
import type { TrainingGym } from "@/utils/training-gyms";

async function uploadExerciseVideo(file: File): Promise<string | null> {
  try {
    const supabase = createClientSupabase();
    const ext = file.name.split(".").pop() || "mp4";
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage
      .from("exercise-videos")
      .upload(path, file, { contentType: file.type || "video/mp4", upsert: false });
    if (error) return null;
    const { data } = supabase.storage.from("exercise-videos").getPublicUrl(path);
    return data.publicUrl;
  } catch {
    return null;
  }
}

async function uploadExerciseImage(file: File): Promise<string | null> {
  try {
    const supabase = createClientSupabase();
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage
      .from("exercise-images")
      .upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
    if (error) return null;
    return supabase.storage.from("exercise-images").getPublicUrl(path).data.publicUrl;
  } catch {
    return null;
  }
}

// Ouvre une recherche YouTube pré-remplie pour cet exercice — sur 642
// exercices sans une seule vidéo, "vidéo à venir" est un mur mort pour le
// client et une tâche vague pour le coach. Un lien direct raccourcit le
// chemin "je cherche une démo → je colle l'URL dans la fiche".
function youtubeSearchUrl(exerciseName: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exerciseName} exécution technique musculation`)}`;
}

const inputCls =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60 transition-colors";
const labelCls = "block text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5";

// ── Exercise form (create / edit) ───────────────────────────────────────────

function ExerciseForm({
  initial,
  showVideoField,
  onSave,
  onCancel,
}: {
  initial?: LibraryExercise;
  showVideoField?: boolean;
  // MASTERCLASS.md Axe B : Promise<void> rendait impossible d'afficher une
  // erreur serveur ici (le formulaire d'exercice a pourtant déjà un état
  // `error`, jamais alimenté faute de retour).
  onSave: (input: CreateExerciseInput) => Promise<{ error?: string }>;
  onCancel: () => void;
}) {
  const tr = useT();
  const [name, setName] = useState(initial?.name ?? "");
  const [muscleGroup, setMuscleGroup] = useState(initial?.muscle_group ?? LIBRARY_MUSCLE_GROUPS[0]);
  const [muscleSubgroup, setMuscleSubgroup] = useState(initial?.muscle_subgroup ?? "");
  const [equipment, setEquipment] = useState(initial?.equipment ?? "");
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [category, setCategory] = useState<ExerciseCategory | "">(initial?.category ?? "");
  const [difficulty, setDifficulty] = useState<ExerciseDifficulty | "">(initial?.difficulty ?? "");
  const [instructions, setInstructions] = useState(initial?.instructions ?? "");
  const [videoUrl, setVideoUrl] = useState(initial?.video_url ?? "");
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? "");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Attributs de classification — coach only (construction de programme),
  // jamais montrés/demandés côté client.
  const [position, setPosition] = useState(initial?.position ?? "");
  const [freedomOfMovement, setFreedomOfMovement] = useState(initial?.freedom_of_movement ?? "");
  const [isUnilateral, setIsUnilateral] = useState<"" | "uni" | "bi">(
    initial?.is_unilateral == null ? "" : initial.is_unilateral ? "uni" : "bi"
  );
  const [microloadable, setMicroloadable] = useState<"" | "oui" | "non">(
    initial?.microloadable == null ? "" : initial.microloadable ? "oui" : "non"
  );
  const [easyToReplicate, setEasyToReplicate] = useState(initial?.easy_to_replicate ?? "");
  const [learningDifficulty, setLearningDifficulty] = useState(initial?.learning_difficulty ?? "");
  const [stabilityDemand, setStabilityDemand] = useState(initial?.stability_demand ?? "");
  const [accessibility, setAccessibility] = useState(initial?.accessibility ?? "");

  async function handleVideoUpload(file: File) {
    // MASTERCLASS.md Axe O : le bucket exercise-videos rejette déjà les
    // fichiers trop lourds ou au mauvais type côté serveur, mais sans ce
    // contrôle l'utilisateur attend l'échec de l'upload réseau d'une vidéo
    // de plusieurs centaines de Mo avant de voir l'erreur.
    if (file.size > 150 * 1024 * 1024) {
      setError("Vidéo trop lourde (150 Mo maximum).");
      return;
    }
    setUploadingVideo(true);
    setError(null);
    const url = await uploadExerciseVideo(file);
    setUploadingVideo(false);
    if (!url) { setError("Échec de l'envoi de la vidéo, réessaie."); return; }
    setVideoUrl(url);
  }

  async function handleImageUpload(file: File) {
    if (!file.type.startsWith("image/")) { setError("Choisis une image (JPG, PNG ou WebP)."); return; }
    if (file.size > 8 * 1024 * 1024) { setError("Photo trop lourde (8 Mo maximum)."); return; }
    setUploadingImage(true);
    setError(null);
    const url = await uploadExerciseImage(file);
    setUploadingImage(false);
    if (!url) { setError("Échec de l'envoi de la photo, réessaie."); return; }
    setImageUrl(url);
  }

  const subgroups = getSubgroupsFor(muscleGroup);

  async function handleSubmit() {
    if (!name.trim()) { setError("Le nom est requis."); return; }
    setSaving(true);
    setError(null);
    const result = await onSave({
      name: name.trim(),
      muscle_group: muscleGroup,
      muscle_subgroup: muscleSubgroup || null,
      equipment: equipment || null,
      brand: brand || null,
      category: category || null,
      difficulty: difficulty || null,
      instructions: instructions.trim() || null,
      ...(showVideoField
        ? {
            video_url: videoUrl.trim() || undefined,
            image_url: imageUrl.trim() || null,
            position: position || null,
            freedom_of_movement: freedomOfMovement || null,
            is_unilateral: isUnilateral === "" ? null : isUnilateral === "uni",
            microloadable: microloadable === "" ? null : microloadable === "oui",
            easy_to_replicate: easyToReplicate || null,
            learning_difficulty: learningDifficulty || null,
            stability_demand: stabilityDemand || null,
            accessibility: accessibility || null,
          }
        : {}),
    });
    setSaving(false);
    if (result.error) setError(result.error);
  }

  return (
    <div className="bg-(--ep-s2) border border-(--ep-line)/30 rounded-xl p-4 space-y-3">
      <div>
        <label className={labelCls}>{tr("Nom de l'exercice")}</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("Ex. Développé incliné haltères")} aria-label={tr("Nom de l'exercice")} className={inputCls} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>{tr("Groupe musculaire")}</label>
          <Select aria-label={tr("Groupe musculaire")}
            value={muscleGroup}
            onChange={(e) => { setMuscleGroup(e.target.value); setMuscleSubgroup(""); }}
            className={inputCls}
          >
            {LIBRARY_MUSCLE_GROUPS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </Select>
        </div>
        <div>
          <label className={labelCls}>{tr("Sous-groupe (optionnel)")}</label>
          <Select aria-label={tr("Sous-groupe (optionnel)")} value={muscleSubgroup} onChange={(e) => setMuscleSubgroup(e.target.value)} className={inputCls} disabled={subgroups.length === 0}>
            <option value="">-</option>
            {subgroups.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className={labelCls}>{tr("Matériel")}</label>
          <Select aria-label={tr("Matériel")} value={equipment} onChange={(e) => setEquipment(e.target.value)} className={inputCls}>
            <option value="">-</option>
            {EQUIPMENT_OPTIONS.map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </Select>
        </div>
        <div>
          <label className={labelCls}>{tr("Marque de machine (optionnel)")}</label>
          <Select aria-label={tr("Marque de machine (optionnel)")} value={brand} onChange={(e) => setBrand(e.target.value)} className={inputCls}>
            <option value="">-</option>
            {MACHINE_BRANDS.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </Select>
        </div>
        <div>
          <label className={labelCls}>{tr("Type")}</label>
          <Select aria-label={tr("Type")} value={category} onChange={(e) => setCategory(e.target.value as ExerciseCategory)} className={inputCls}>
            <option value="">-</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        </div>
        <div>
          <label className={labelCls}>{tr("Difficulté")}</label>
          <Select aria-label={tr("Difficulté")} value={difficulty} onChange={(e) => setDifficulty(e.target.value as ExerciseDifficulty)} className={inputCls}>
            <option value="">-</option>
            {Object.entries(DIFFICULTY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        </div>
      </div>

      <div>
        <label className={labelCls}>{tr("Consignes d'exécution (optionnel)")}</label>
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={3}
          placeholder={tr("Points clés de la technique…")} aria-label={tr("Points clés de la technique…")}
          className={`${inputCls} resize-none`}
        />
      </div>

      {showVideoField && (
        <div className="border-t border-(--ep-line)/15 pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2">
            {tr("Précisions pour la construction de programme (pas montré au client)")}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>{tr("Position")}</label>
              <Select aria-label={tr("Position")} value={position} onChange={(e) => setPosition(e.target.value)} className={inputCls}>
                <option value="">-</option>
                {POSITION_OPTIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className={labelCls}>{tr("Liberté mvt")}</label>
              <Select aria-label={tr("Liberté mvt")} value={freedomOfMovement} onChange={(e) => setFreedomOfMovement(e.target.value)} className={inputCls}>
                <option value="">-</option>
                {QUALITATIVE_SCALE.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className={labelCls}>{tr("Uni / Bi")}</label>
              <Select aria-label={tr("Uni / Bi")} value={isUnilateral} onChange={(e) => setIsUnilateral(e.target.value as typeof isUnilateral)} className={inputCls}>
                <option value="">-</option>
                <option value="uni">{tr("Uni")}</option>
                <option value="bi">{tr("Bi")}</option>
              </Select>
            </div>
            <div>
              <label className={labelCls}>{tr("Microchargeable")}</label>
              <Select aria-label={tr("Microchargeable")} value={microloadable} onChange={(e) => setMicroloadable(e.target.value as typeof microloadable)} className={inputCls}>
                <option value="">-</option>
                <option value="oui">{tr("Oui")}</option>
                <option value="non">{tr("Non")}</option>
              </Select>
            </div>
            <div>
              <label className={labelCls}>{tr("Facile à répliquer")}</label>
              <Select aria-label={tr("Facile à répliquer")} value={easyToReplicate} onChange={(e) => setEasyToReplicate(e.target.value)} className={inputCls}>
                <option value="">-</option>
                {QUALITATIVE_SCALE.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className={labelCls}>{tr("Difficulté d'apprentissage")}</label>
              <Select aria-label={tr("Difficulté d'apprentissage")} value={learningDifficulty} onChange={(e) => setLearningDifficulty(e.target.value)} className={inputCls}>
                <option value="">-</option>
                {QUALITATIVE_SCALE.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className={labelCls}>{tr("Stabilité")}</label>
              <Select aria-label={tr("Stabilité")} value={stabilityDemand} onChange={(e) => setStabilityDemand(e.target.value)} className={inputCls}>
                <option value="">-</option>
                {QUALITATIVE_SCALE.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className={labelCls}>{tr("Accessibilité")}</label>
              <Select aria-label={tr("Accessibilité")} value={accessibility} onChange={(e) => setAccessibility(e.target.value)} className={inputCls}>
                <option value="">-</option>
                {QUALITATIVE_SCALE.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      )}

      {showVideoField && (
        <div>
          <label className={labelCls}>{tr("Photo")}</label>
          <div className="flex items-center gap-3 mb-3">
            {imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="" className="h-16 w-16 rounded-lg object-cover border border-(--ep-line)/30" />
            )}
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-(--ep-line)/40 bg-(--ep-shade)/20 text-xs text-(--ep-muted) hover:border-(--ep-line)/60 hover:text-(--ep-ink)/75 cursor-pointer transition-colors">
              <ImageLucide size={13} />
              {uploadingImage ? tr("Envoi…") : imageUrl ? tr("Changer la photo") : tr("Ajouter une photo")}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingImage}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageUpload(file);
                  e.target.value = "";
                }}
              />
            </label>
            {imageUrl && (
              <button type="button" onClick={() => setImageUrl("")} className="min-h-11 px-2 text-[11px] font-semibold text-(--ep-muted)">
                {tr("Retirer")}
              </button>
            )}
          </div>
          <label className={labelCls}>{tr("Vidéo d'exemple")}</label>
          <div className="flex items-center gap-2 mb-2">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-(--ep-line)/40 bg-(--ep-shade)/20 text-xs text-(--ep-muted) hover:border-(--ep-line)/60 hover:text-(--ep-ink)/75 cursor-pointer transition-colors">
              <Video size={13} />
              {uploadingVideo ? tr("Envoi…") : tr("Uploader une vidéo")}
              <input
                type="file"
                accept="video/*"
                className="hidden"
                disabled={uploadingVideo}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleVideoUpload(file);
                  e.target.value = "";
                }}
              />
            </label>
            {videoUrl && (
              <span className="text-[11px] text-green-400 flex items-center gap-1">
                <PlayCircle size={12} />{" "}{tr("Vidéo prête")}
              </span>
            )}
          </div>
          <input
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder={tr("…ou colle un lien YouTube / Vimeo / direct")} aria-label={tr("…ou colle un lien YouTube / Vimeo / direct")}
            className={inputCls}
          />
        </div>
      )}

      {error && <p className="text-xs text-red-400">{tr(error)}</p>}

      <div className="flex gap-2">
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="flex-1 py-2.5 text-xs font-semibold uppercase tracking-widest bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) rounded-lg transition-colors"
        >
          {saving ? tr("Enregistrement…") : initial ? tr("Mettre à jour") : tr("Ajouter à la bibliothèque")}
        </button>
        <button onClick={onCancel} aria-label={tr("Annuler")} className="px-4 py-2.5 text-xs font-semibold uppercase tracking-widest border border-(--ep-line)/40 text-(--ep-muted) hover:text-(--ep-ink)/80 rounded-lg transition-colors">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

// ── Exercise card ────────────────────────────────────────────────────────────

function ExerciseCard({
  exercise,
  isCoach,
  videosUnlocked,
  isMine,
  onUpdate,
  onDelete,
}: {
  exercise: LibraryExercise;
  isCoach: boolean;
  isMine: boolean;
  videosUnlocked: boolean;
  onUpdate: (input: CreateExerciseInput) => Promise<{ error?: string }>;
  onDelete: () => Promise<void>;
}) {
  const tr = useT();
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (editing) {
    return (
      <ExerciseForm
        initial={exercise}
        showVideoField
        onSave={async (input) => {
          const result = await onUpdate(input);
          if (!result.error) setEditing(false);
          return result;
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  const hasLockedVideo = !!exercise.video_url && !videosUnlocked && !isCoach;
  const hasDemo = !!(exercise.video_url || exercise.image_url);

  // Bandeau d'accent selon le statut vidéo — signal le plus utile de la
  // fiche (voir le bandeau amber "0 vidéo" au-dessus), rendu visible dès le
  // survol de la grille plutôt que seulement en dépliant la carte.
  const statusAccent = hasLockedVideo
    ? "#f59e0b"
    : exercise.video_url
    ? "var(--ep-accent)"
    : "rgba(var(--ep-ink-rgb),0.12)";

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl overflow-hidden flex flex-col h-full">
      <div style={{ height: 3, background: statusAccent, opacity: 0.7 }} />
      <button onClick={() => setExpanded((v) => !v)} className="w-full flex items-start gap-3 px-4 pt-3.5 pb-3 text-left flex-1">
        <div className="w-9 h-9 rounded-lg bg-(--ep-s2) border border-(--ep-line)/25 flex items-center justify-center flex-shrink-0">
          {hasLockedVideo ? (
            <Lock size={14} className="text-amber-400" />
          ) : exercise.video_url ? (
            <PlayCircle size={16} className="text-(--ep-accent)" />
          ) : (
            <Dumbbell size={15} className="text-(--ep-muted)" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-(--ep-strong) leading-snug">{exercise.name}</p>
          <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
            {exercise.muscle_subgroup && (
              <span className="text-[11px] font-semibold text-(--ep-muted)">{exercise.muscle_subgroup}</span>
            )}
            {exercise.equipment && (
              <span className="text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-(--ep-s2) border border-(--ep-line)/20 text-(--ep-muted)">
                {exercise.equipment}
              </span>
            )}
            {exercise.brand && (
              <span className="text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300">
                {exercise.brand}
              </span>
            )}
            {!exercise.is_official && (
              <span className="text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-300">
                {isMine ? tr("Créé par toi") : tr("Communauté")}
              </span>
            )}
            {isCoach && !hasDemo && (
              <span className="text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-(--ep-warn)/10 border border-(--ep-warn)/30 text-(--ep-warn)">
                {tr("Sans démo")}
              </span>
            )}
          </div>
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-(--ep-line)/15 pt-3 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            {exercise.category && (
              <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-(--ep-s2) border border-(--ep-line)/20 text-(--ep-muted)">
                {CATEGORY_LABELS[exercise.category]}
              </span>
            )}
            {exercise.difficulty && (
              <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-(--ep-s2) border border-(--ep-line)/20 text-(--ep-muted)">
                {DIFFICULTY_LABELS[exercise.difficulty]}
              </span>
            )}
          </div>

          {exercise.instructions && (
            <p className="text-sm text-(--ep-ink)/60 leading-relaxed">{exercise.instructions}</p>
          )}

          {isCoach && (
            (exercise.position || exercise.freedom_of_movement || exercise.is_unilateral != null ||
              exercise.microloadable != null || exercise.easy_to_replicate || exercise.learning_difficulty ||
              exercise.stability_demand || exercise.accessibility) && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 bg-(--ep-s2) border border-(--ep-line)/15 rounded-lg px-3 py-2.5">
                {exercise.position && <p className="text-[11px] text-(--ep-muted)">{tr("Position")}{" "}<strong className="text-(--ep-ink)/70">{exercise.position}</strong></p>}
                {exercise.freedom_of_movement && <p className="text-[11px] text-(--ep-muted)">{tr("Liberté mvt")}{" "}<strong className="text-(--ep-ink)/70">{exercise.freedom_of_movement}</strong></p>}
                {exercise.is_unilateral != null && <p className="text-[11px] text-(--ep-muted)">{tr("Uni/Bi")}{" "}<strong className="text-(--ep-ink)/70">{exercise.is_unilateral ? tr("Uni") : tr("Bi")}</strong></p>}
                {exercise.microloadable != null && <p className="text-[11px] text-(--ep-muted)">{tr("Microcharg.")}{" "}<strong className="text-(--ep-ink)/70">{exercise.microloadable ? tr("Oui") : tr("Non")}</strong></p>}
                {exercise.easy_to_replicate && <p className="text-[11px] text-(--ep-muted)">{tr("Réplicable")}{" "}<strong className="text-(--ep-ink)/70">{exercise.easy_to_replicate}</strong></p>}
                {exercise.learning_difficulty && <p className="text-[11px] text-(--ep-muted)">{tr("Apprentissage")}{" "}<strong className="text-(--ep-ink)/70">{exercise.learning_difficulty}</strong></p>}
                {exercise.stability_demand && <p className="text-[11px] text-(--ep-muted)">{tr("Stabilité")}{" "}<strong className="text-(--ep-ink)/70">{exercise.stability_demand}</strong></p>}
                {exercise.accessibility && <p className="text-[11px] text-(--ep-muted)">{tr("Accessibilité")}{" "}<strong className="text-(--ep-ink)/70">{exercise.accessibility}</strong></p>}
              </div>
            )
          )}

          {exercise.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={exercise.image_url} alt={exercise.name} loading="lazy" className="mt-2 w-full max-w-[480px] rounded-lg border border-(--ep-line)/25 object-cover" />
          )}

          {exercise.video_url ? (
            hasLockedVideo ? (
              <div className="flex items-center gap-2.5 bg-amber-500/5 border border-amber-500/20 rounded-lg px-3 py-2.5 mt-2">
                <Lock size={14} className="text-amber-400 flex-shrink-0" strokeWidth={1.8} />
                <p className="text-[11px] text-amber-300">
                  {tr("Vidéo de démonstration débloquée à")}{" "}{FEATURE_UNLOCK_POINTS.exercise_videos}{" "}{tr("pts ou avec l'abonnement.")}
                </p>
              </div>
            ) : (
              <EmbeddedVideo url={exercise.video_url} maxWidth={480} />
            )
          ) : exercise.image_url ? null : (
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
                <Video size={11} />{" "}{tr("Vidéo d'exécution à venir")}
              </p>
              <a
                href={youtubeSearchUrl(exercise.name)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-(--ep-muted) hover:text-(--ep-accent) transition-colors"
              >
                <PlayCircle size={12} />{" "}{tr("Chercher une démo")}
              </a>
            </div>
          )}

          {isCoach && (
            <div className="flex gap-2 pt-2 border-t border-(--ep-line)/10">
              <button
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors"
              >
                <Pencil size={11} />{" "}{tr("Modifier / ajouter la vidéo")}
              </button>
              {confirmDelete ? (
                <button onClick={onDelete} className="text-[11px] font-semibold uppercase tracking-widest text-red-400">
                  {tr("Confirmer la suppression")}
                </button>
              ) : (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-red-400 transition-colors ml-auto"
                >
                  <Trash2 size={11} />{" "}{tr("Supprimer")}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main view ────────────────────────────────────────────────────────────────

interface Props {
  exercises: LibraryExercise[];
  isCoach: boolean;
  points?: number;
  isSubscribed?: boolean;
  createExercise: (input: CreateExerciseInput) => Promise<{ error?: string; id?: string }>;
  updateExercise: (id: string, fields: Partial<CreateExerciseInput>) => Promise<{ error?: string }>;
  deleteExercise: (id: string) => Promise<{ error?: string }>;
  /** Coach uniquement — top des exercices réellement prescrits sans vidéo (voir getTopExercisesMissingVideo). */
  missingVideoTop?: MissingVideoExercise[];
  /** Utilisateur connecté : distingue « Mes exercices » (créés par lui) de la bibliothèque. */
  currentUserId?: string;
  /** Salles d'entraînement de l'utilisateur : filtre « Ma salle » (seuls les exercices faisables avec son matériel). */
  trainingGyms?: TrainingGym[];
}

export default function ExerciseLibraryView({
  exercises: initialExercises,
  isCoach,
  points = 0,
  isSubscribed = false,
  createExercise,
  updateExercise,
  deleteExercise,
  missingVideoTop = [],
  currentUserId,
  trainingGyms = [],
}: Props) {
  const tr = useT();
  const videosUnlocked = hasUnlocked("exercise_videos", points, isSubscribed);
  const [exercises, setExercises] = useState(initialExercises);

  // MASTERCLASS.md Axe E : resynchronise depuis le serveur quand
  // initialExercises change (même piège que todayLogs dans ClientNutritionView —
  // useState ne reprend jamais un nouveau prop après le premier rendu).
  useEffect(() => {
    setExercises(initialExercises);
  }, [initialExercises]);
  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [activeBrand, setActiveBrand] = useState<string | null>(null);
  const [activeEquipmentType, setActiveEquipmentType] = useState<EquipmentType | null>(null);
  const [gymId, setGymId] = useState<string | null>(null);
  const gymEquipment = useMemo(() => equipmentFilterFor(trainingGyms.find((g) => g.id === gymId)), [trainingGyms, gymId]);
  const [showCreate, setShowCreate] = useState(false);
  const [showMissingVideo, setShowMissingVideo] = useState(false);
  const [scope, setScope] = useState<"all" | "library" | "mine">("all");
  const [noDemoOnly, setNoDemoOnly] = useState(false);
  const withVideoCount = useMemo(() => exercises.filter((e) => e.video_url || e.image_url).length, [exercises]);
  const isMine = (e: LibraryExercise) => !!currentUserId && !e.is_official && e.created_by === currentUserId;
  const mineCount = useMemo(() => exercises.filter(isMine).length, [exercises, currentUserId]); // eslint-disable-line react-hooks/exhaustive-deps
  const libraryCount = exercises.length - mineCount;
  // Exos fournis par l'app (is_official) sans vidéo ni photo : à compléter côté coach.
  const noDemoCount = useMemo(() => exercises.filter((e) => e.is_official && !e.video_url && !e.image_url).length, [exercises]);

  const groupCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of exercises) map[e.muscle_group] = (map[e.muscle_group] ?? 0) + 1;
    return map;
  }, [exercises]);

  const brandCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of exercises) if (e.brand) map[e.brand] = (map[e.brand] ?? 0) + 1;
    return map;
  }, [exercises]);

  const equipmentTypeCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of exercises) {
      const t = getEquipmentType(e.equipment);
      map[t] = (map[t] ?? 0) + 1;
    }
    return map;
  }, [exercises]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return exercises.filter((e) => {
      if (scope === "mine" && !isMine(e)) return false;
      if (scope === "library" && isMine(e)) return false;
      if (noDemoOnly && (e.video_url || e.image_url)) return false;
      if (activeGroup && e.muscle_group !== activeGroup) return false;
      if (activeBrand && e.brand !== activeBrand) return false;
      if (activeEquipmentType && getEquipmentType(e.equipment) !== activeEquipmentType) return false;
      if (gymEquipment && !exerciseFeasible(e, gymEquipment)) return false;
      if (!q) return true;
      return (
        fuzzyMatchAny([e.name, e.muscle_subgroup, e.equipment, e.brand], q)
      );
    });
  }, [exercises, search, activeGroup, activeBrand, activeEquipmentType, scope, noDemoOnly, gymEquipment]); // eslint-disable-line react-hooks/exhaustive-deps

  const byGroup = useMemo(() => {
    const map: Record<string, LibraryExercise[]> = {};
    for (const e of filtered) {
      if (!map[e.muscle_group]) map[e.muscle_group] = [];
      map[e.muscle_group].push(e);
    }
    return map;
  }, [filtered]);

  return (
    <div className="space-y-5">
      {isCoach && withVideoCount === 0 && exercises.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl px-4 py-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="flex items-center gap-2 text-[11.5px] text-amber-300 leading-snug">
              <AlertTriangle size={14} className="flex-shrink-0" />
              0/{exercises.length}{" "}{tr("exercices ont une vidéo ou une photo de démonstration, le système de déblocage par points n'a encore rien à débloquer.")}
            </p>
            {missingVideoTop.length > 0 && (
              <button
                onClick={() => setShowMissingVideo((v) => !v)}
                className="flex-shrink-0 text-[11px] font-semibold uppercase tracking-widest text-amber-400 hover:text-amber-300 transition-colors"
              >
                {showMissingVideo ? tr("Masquer") : `Voir les ${missingVideoTop.length} plus prescrits`}
              </button>
            )}
          </div>
          {showMissingVideo && (
            <div className="mt-3 pt-3 border-t border-amber-500/15 grid sm:grid-cols-2 gap-x-6 gap-y-1.5">
              {missingVideoTop.map((ex) => (
                <div key={ex.name} className="flex items-center justify-between gap-2">
                  <span className="text-xs text-(--ep-ink)/70 truncate">{ex.name}</span>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[11px] font-semibold text-amber-300">×{ex.timesPrescribed}</span>
                    <a
                      href={youtubeSearchUrl(ex.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-(--ep-muted) hover:text-(--ep-accent) transition-colors"
                      title={tr("Chercher une démo")}
                    >
                      <PlayCircle size={12} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(isCoach || mineCount > 0) && currentUserId && (
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={tr("Source des exercices")}>
          {(
            [
              ["all", tr("Tout"), exercises.length],
              ["library", tr("Bibliothèque"), libraryCount],
              ["mine", tr("Mes exercices"), mineCount],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={scope === key}
              onClick={() => setScope(key)}
              className={`min-h-11 px-3.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                scope === key ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)" : "border-(--ep-line)/25 text-(--ep-muted)"
              }`}
            >
              {label} ({count})
            </button>
          ))}
          {isCoach && noDemoCount > 0 && (
            <button
              type="button"
              aria-pressed={noDemoOnly}
              onClick={() => setNoDemoOnly((v) => !v)}
              className={`min-h-11 px-3.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                noDemoOnly ? "bg-(--ep-warn)/20 border-(--ep-warn)/50 text-(--ep-warn)" : "border-(--ep-line)/25 text-(--ep-muted)"
              }`}
            >
              {tr("Sans démo")} ({noDemoCount})
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-muted)" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr("Rechercher un exercice…")} aria-label={tr("Rechercher un exercice…")}
            className={`${inputCls} pl-9`}
          />
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold uppercase tracking-widest bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) rounded-lg transition-colors flex-shrink-0"
        >
          <Plus size={13} /> {showCreate ? tr("Fermer") : tr("Créer un exercice")}
        </button>
      </div>

      <p className="text-[11px] text-(--ep-muted)">
        {exercises.length}{" "}{tr("exercice")}{exercises.length !== 1 ? "s" : ""}{" "}{tr("dans la bibliothèque, enrichis-la en ajoutant les tiens.")}
      </p>

      {showCreate && (
        <ExerciseForm
          showVideoField={isCoach}
          onSave={async (input) => {
            const result = await createExercise(input);
            if (!result.error) {
              setExercises((prev) => [
                ...prev,
                { ...input, id: result.id ?? `optimistic-${Date.now()}`, video_url: input.video_url ?? null, image_url: input.image_url ?? null, created_by: currentUserId ?? null, is_official: false, created_at: new Date().toISOString() } as LibraryExercise,
              ]);
              setShowCreate(false);
            }
            return result;
          }}
          onCancel={() => setShowCreate(false)}
        />
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveGroup(null)}
          className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
            activeGroup === null ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)" : "border-(--ep-line)/25 text-(--ep-muted)"
          }`}
        >
          {tr("Tout (")}{exercises.length})
        </button>
        {LIBRARY_MUSCLE_GROUPS.filter((g) => groupCounts[g]).map((g) => (
          <button
            key={g}
            onClick={() => setActiveGroup(g)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
              activeGroup === g ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)" : "border-(--ep-line)/25 text-(--ep-muted)"
            }`}
          >
            {g} ({groupCounts[g]})
          </button>
        ))}
      </div>

      {trainingGyms.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <span className="flex-shrink-0 self-center text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mr-1">
            {tr("Ma salle :")}
          </span>
          {[{ id: null as string | null, name: tr("Toutes") }, ...trainingGyms.map((g) => ({ id: g.id as string | null, name: g.name }))].map((g) => (
            <button
              key={g.id ?? "all"}
              onClick={() => setGymId(g.id)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                gymId === g.id ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)" : "border-(--ep-line)/25 text-(--ep-muted)"
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <span className="flex-shrink-0 self-center text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mr-1">
          {tr("Matériel :")}
        </span>
        <button
          onClick={() => setActiveEquipmentType(null)}
          className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
            activeEquipmentType === null ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)" : "border-(--ep-line)/25 text-(--ep-muted)"
          }`}
        >
          {tr("Tout")}
        </button>
        {EQUIPMENT_TYPES.filter((t) => equipmentTypeCounts[t]).map((t) => (
          <button
            key={t}
            onClick={() => setActiveEquipmentType(t)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
              activeEquipmentType === t ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)" : "border-(--ep-line)/25 text-(--ep-muted)"
            }`}
          >
            {EQUIPMENT_TYPE_LABELS[t]} ({equipmentTypeCounts[t]})
          </button>
        ))}
      </div>

      {Object.keys(brandCounts).length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <span className="flex-shrink-0 self-center text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mr-1">
            {tr("Marque :")}
          </span>
          <button
            onClick={() => setActiveBrand(null)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
              activeBrand === null ? "bg-amber-500/20 border-amber-500/50 text-amber-300" : "border-(--ep-line)/25 text-(--ep-muted)"
            }`}
          >
            {tr("Toutes")}
          </button>
          {MACHINE_BRANDS.filter((b) => brandCounts[b]).map((b) => (
            <button
              key={b}
              onClick={() => setActiveBrand(b)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                activeBrand === b ? "bg-amber-500/20 border-amber-500/50 text-amber-300" : "border-(--ep-line)/25 text-(--ep-muted)"
              }`}
            >
              {b} ({brandCounts[b]})
            </button>
          ))}
        </div>
      )}

      <div className="space-y-6">
        {Object.entries(byGroup).map(([group, list]) => (
          <div key={group}>
            {!activeGroup && (
              <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2">{group}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" style={{ alignItems: "start" }}>
              {list.map((ex) => (
                <ExerciseCard
                  key={ex.id}
                  exercise={ex}
                  isCoach={isCoach}
                  videosUnlocked={videosUnlocked}
                  isMine={isMine(ex)}
                  onUpdate={async (input) => {
                    const result = await updateExercise(ex.id, input);
                    if (!result.error) {
                      setExercises((prev) => prev.map((e) => (e.id === ex.id ? { ...e, ...input, muscle_subgroup: input.muscle_subgroup ?? null, video_url: input.video_url ?? e.video_url } : e)));
                    }
                    return result;
                  }}
                  onDelete={async () => {
                    await deleteExercise(ex.id);
                    setExercises((prev) => prev.filter((e) => e.id !== ex.id));
                  }}
                />
              ))}
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="text-xs text-(--ep-muted) italic text-center py-10">{tr("Aucun exercice ne correspond à ta recherche.")}</p>
        )}
      </div>
    </div>
  );
}
