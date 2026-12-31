"use client";

import { useState } from "react";
import { ImagePlus, Loader2, Video, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import type { CreateExerciseInput } from "@/app/dashboard/client/exercises/actions";
import { EQUIPMENT_OPTIONS, LIBRARY_MUSCLE_GROUPS } from "@/lib/exercise-library-content";
import { movementOf } from "@/lib/exercise-catalogue";
import { CARDIO_GROUP } from "@/lib/exercise-view";
import { uploadExerciseMedia } from "@/lib/exercise-media";
import { safeAction } from "@/lib/safe-action";
import type { LibraryExercise } from "@/utils/exercise-library";

/** Créer ou corriger un exercice. Photo et vidéo : le coach seulement. */
export default function ExerciseEditor({ initial, name: typed, isCoach, known, onKnown, save, onClose }: {
  initial?: LibraryExercise;
  /** Ce qu'elle cherchait quand elle a appuyé sur « Créer ». */
  name?: string;
  isCoach: boolean;
  /** Les exercices déjà là : « Lat pulldown » est « Tirage vertical ». */
  known: LibraryExercise[];
  onKnown: (ex: LibraryExercise) => void;
  save: (input: CreateExerciseInput) => Promise<{ error?: string }>;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [name, setName] = useState(initial?.name ?? typed ?? "");
  const [muscle, setMuscle] = useState<string | null>(initial?.muscle_group ?? null);
  const [equipment, setEquipment] = useState(initial?.equipment ?? "Machine");
  const [how, setHow] = useState(initial?.instructions ?? "");
  const [image, setImage] = useState(initial?.image_url ?? "");
  const [video, setVideo] = useState(initial?.video_url ?? "");
  const [busy, setBusy] = useState<"image" | "video" | "save" | null>(null);

  const move = initial || name.trim().length < 3 ? null : movementOf(name);
  const same = move ? known.find((e) => e.name === move.name) : undefined;
  const group = muscle ?? move?.group ?? null;

  async function send(file: File | undefined, kind: "image" | "video") {
    if (!file) return;
    setBusy(kind);
    const res = await uploadExerciseMedia(file, kind);
    setBusy(null);
    if (!res.url) { toast(t(res.error ?? "L'envoi n'a pas marché. Réessaie."), { error: true }); return; }
    (kind === "image" ? setImage : setVideo)(res.url);
  }

  async function submit() {
    if (!name.trim() || !group) return;
    setBusy("save");
    const res = await safeAction(() => save({
      name: name.trim(),
      muscle_group: group,
      muscle_subgroup: group === initial?.muscle_group ? initial.muscle_subgroup : (move?.group === group ? move.zone : null),
      equipment: equipment || null,
      brand: initial?.brand ?? null,
      category: initial?.category ?? move?.category ?? null,
      difficulty: initial?.difficulty ?? null,
      instructions: how.trim() || null,
      ...(isCoach ? { image_url: image || null, video_url: video.trim() || null } : {}),
    }));
    setBusy(null);
    if (res.error) toast(t(res.error), { error: true });
  }

  return (
    <Sheet
      label={t(initial ? "Modifier l'exercice" : "Nouvel exercice")}
      onClose={onClose}
      footer={<button type="button" className="ep-btn-primary w-full" disabled={!name.trim() || !group || !!busy} onClick={() => void submit()}>{busy === "save" ? <Loader2 size={20} className="animate-spin" aria-label={t("Enregistrement…")} /> : t(initial ? "Enregistrer" : "Créer")}</button>}
    >
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t(initial ? "Modifier l'exercice" : "Nouvel exercice")}</h2>
      <div className="ep-form" style={{ marginTop: 18 }}>
        <label className="ep-field"><span>{t("Nom")}</span><input className="ep-input" value={name} onChange={(e) => setName(e.target.value)} autoFocus={!initial} maxLength={80} autoComplete="off" /></label>
        {same && (
          <button type="button" className="ep-said" style={{ margin: "-8px 0 0", border: 0, textAlign: "left", font: "inherit", cursor: "pointer" }} onClick={() => onKnown(same)}>
            <b>{t("Il est déjà là")}</b>{t(same.name)}
          </button>
        )}
        <div className="ep-field">
          <span>{t("Muscle")}</span>
          <div className="ep-chips" data-flush>
            {LIBRARY_MUSCLE_GROUPS.map((g) => <button key={g} type="button" className="ep-chip ep-chip-field" aria-pressed={group === g} onClick={() => setMuscle(g)}>{t(g === CARDIO_GROUP ? "Cardio" : g)}</button>)}
          </div>
        </div>
        <label className="ep-field"><span>{t("Matériel")}</span>
          <Select className="ep-input" value={equipment} onChange={(e) => setEquipment(e.target.value)} aria-label={t("Matériel")}>
            {EQUIPMENT_OPTIONS.map((e) => <option key={e} value={e}>{t(e)}</option>)}
          </Select>
        </label>
        <label className="ep-field"><span>{t("Comment bien le faire")}</span><textarea className="ep-input" rows={3} value={how} onChange={(e) => setHow(e.target.value)} maxLength={400} /></label>
        {isCoach && (
          <>
            <div className="ep-field">
              <span>{t("Photo")}</span>
              {image ? (
                <div className="ep-photo" style={{ width: 132 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt="" />
                  <button type="button" onClick={() => setImage("")} aria-label={t("Retirer la photo")}><X size={18} aria-hidden /></button>
                </div>
              ) : <Pick icon={busy === "image" ? Loader2 : ImagePlus} spin={busy === "image"} label={t("Ajouter une photo")} accept="image/*" onFile={(f) => void send(f, "image")} />}
            </div>
            <div className="ep-field">
              <span>{t("Vidéo")}</span>
              <input className="ep-input" type="url" value={video} onChange={(e) => setVideo(e.target.value)} placeholder={t("Lien YouTube")} aria-label={t("Lien de la vidéo")} />
              {!video && <Pick icon={busy === "video" ? Loader2 : Video} spin={busy === "video"} label={t("Envoyer un fichier")} accept="video/*" onFile={(f) => void send(f, "video")} />}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}

function Pick({ icon: Icon, spin, label, accept, onFile }: { icon: typeof Video; spin: boolean; label: string; accept: string; onFile: (f: File | undefined) => void }) {
  return (
    <label className="ep-chip ep-chip-field" style={{ alignSelf: "flex-start" }}>
      <Icon size={18} aria-hidden className={spin ? "animate-spin" : undefined} />{label}
      <input type="file" accept={accept} hidden disabled={spin} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );
}
