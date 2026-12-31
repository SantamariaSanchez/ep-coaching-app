"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { startTransition, useActionState, useRef, useState } from "react";
import { submitCheckin } from "@/app/dashboard/client/checkin/actions";
import { createClientSupabase } from "@/lib/supabase-client";
import { Camera, Check, Loader2, Video, X } from "lucide-react";

const MAX_PHOTOS = 4;
const MAX_VIDEOS = 6;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // limite du stockage checkin-media
// Seuils qui déclenchent la question "pourquoi" sur l'attitude — une note
// dans la moyenne n'a pas besoin d'explication, une note très basse ou très
// haute si.
const ATTITUDE_LOW = 3;
const ATTITUDE_HIGH = 8;

function Q({ name, question, placeholder }: { name: string; question: string; placeholder?: string }) {
  return (
    <label className="ep-field">
      <span>{question}</span>
      <textarea name={name} rows={2} placeholder={placeholder} className="ep-input ep-autogrow" />
    </label>
  );
}

interface MediaItem {
  localId: string;
  previewUrl: string;
  path: string | null;
  uploading: boolean;
  error: boolean;
}

const FEEDBACK_FORMATS: { value: "ecrit" | "vocal" | "video"; label: string }[] = [
  { value: "ecrit", label: "Écrit" },
  { value: "vocal", label: "Vocal" },
  { value: "video", label: "Vidéo" },
];

export default function CheckinForm({
  weightAvgFromLogs,
  trainingHint,
  depth = "standard",
}: {
  /** Résumé factuel des séances de la semaine, en exemple dans le champ. */
  trainingHint?: string;
  weightAvgFromLogs?: number | null;
  /** « short » (niveau Simple) : l'essentiel d'abord, le reste en un tap. */
  depth?: "short" | "standard" | "full";
}) {
  const t = useT();
  const quiet = useQuietFood();
  const [showAll, setShowAll] = useState(false);
  // Sans friction (audit 2026-11-13 : « 0 check-in fait ») : version courte
  // par défaut, sauf si le coach a choisi le bilan complet.
  const compact = depth !== "full" && !showAll;
  const [state, formAction, isPending] = useActionState(submitCheckin, null);
  const [photos, setPhotos] = useState<MediaItem[]>([]);
  const [videos, setVideos] = useState<(MediaItem & { label: string; tooBig?: boolean })[]>([]);
  const [videoLink, setVideoLink] = useState("");
  const [attitudeRating, setAttitudeRating] = useState<number | "">("");
  const [feedbackFormat, setFeedbackFormat] = useState<"ecrit" | "vocal" | "video">("ecrit");
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const attitudeNum = attitudeRating === "" ? null : attitudeRating;
  const isLowAttitude = attitudeNum != null && attitudeNum <= ATTITUDE_LOW;
  const needsAttitudeExplanation =
    attitudeNum != null && (attitudeNum <= ATTITUDE_LOW || attitudeNum >= ATTITUDE_HIGH);

  // Upload immédiat vers Supabase Storage dès la sélection — le formulaire
  // n'envoie ensuite que les chemins déjà uploadés (petites chaînes), jamais
  // les fichiers eux-mêmes : une action serveur Next.js plafonne le poids du
  // payload bien en dessous de ce que pèsent des photos/vidéos de check-in.
  async function uploadFile(file: File): Promise<string | null> {
    try {
      const supabase = createClientSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const ext = file.name.split(".").pop() || (file.type.startsWith("video") ? "mp4" : "jpg");
      // Préfixé par l'id du client : la policy RLS du bucket restreint la
      // lecture à ce dossier (client + son coach), jamais à tout le monde.
      const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage
        .from("checkin-media")
        .upload(path, file, { contentType: file.type || undefined, upsert: false });
      if (error) return null;
      return path;
    } catch {
      return null;
    }
  }

  async function handlePhotosSelected(files: FileList) {
    const room = MAX_PHOTOS - photos.length;
    const toAdd = Array.from(files).slice(0, Math.max(room, 0));
    const items: MediaItem[] = toAdd.map((file) => ({
      localId: Math.random().toString(36).slice(2),
      previewUrl: URL.createObjectURL(file),
      path: null,
      uploading: true,
      error: false,
    }));
    setPhotos((prev) => [...prev, ...items]);

    toAdd.forEach(async (file, i) => {
      const path = await uploadFile(file);
      setPhotos((prev) =>
        prev.map((p) =>
          p.localId === items[i].localId ? { ...p, path, uploading: false, error: !path } : p
        )
      );
    });
  }

  // Vidéos d'exécution : plusieurs d'un coup depuis la galerie, chacune avec
  // son exercice. Envoi immédiat, une par une, avec l'état visible.
  async function handleVideosSelected(files: FileList) {
    const room = MAX_VIDEOS - videos.length;
    const toAdd = Array.from(files).slice(0, Math.max(room, 0));
    const items = toAdd.map((file) => ({
      localId: Math.random().toString(36).slice(2),
      previewUrl: URL.createObjectURL(file),
      path: null,
      uploading: file.size <= MAX_VIDEO_BYTES,
      error: file.size > MAX_VIDEO_BYTES,
      tooBig: file.size > MAX_VIDEO_BYTES,
      label: "",
    }));
    setVideos((prev) => [...prev, ...items]);
    toAdd.forEach(async (file, i) => {
      if (file.size > MAX_VIDEO_BYTES) return;
      const path = await uploadFile(file);
      setVideos((prev) => prev.map((v) => (v.localId === items[i].localId ? { ...v, path, uploading: false, error: !path } : v)));
    });
  }

  const mediaUploading = photos.some((p) => p.uploading) || videos.some((v) => v.uploading);

  if (state && "success" in state) {
    return (
      <div className="ep-tile" style={{ alignItems: "center", textAlign: "center", padding: "48px 24px" }} role="status">
        <span className="ep-tile-icon animate-badge-pop" data-ok="true" style={{ width: 64, height: 64 }}><Check size={30} strokeWidth={3} aria-hidden /></span>
        <p style={{ margin: "18px 0 0", fontSize: 24, fontWeight: 600, letterSpacing: "-0.03em", color: "var(--ep-strong)" }}>{t("Check-in envoyé")}</p>
        <p style={{ margin: "6px 0 0", fontSize: 15, color: "var(--ep-muted)" }}>{t("Ton coach te répond ici.")}</p>
      </div>
    );
  }

  return (
    // Envoi par onSubmit plutôt que <form action> : React 19 vide les champs
    // non contrôlés après chaque form action, même quand le serveur renvoie
    // une erreur. Un check-in refusé (déjà envoyé depuis un autre onglet,
    // échec d'enregistrement) effaçait toutes les réponses écrites.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className="ep-stack"
    >
      <section className="ep-tile ep-form">
        <h2>{t("Ta semaine")}</h2>

        <fieldset className="ep-field">
          <legend>{t("Ton attitude, de 1 à 10")}</legend>
          <div className="ep-scale">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" aria-pressed={attitudeRating === n} onClick={() => setAttitudeRating(attitudeRating === n ? "" : n)}>{n}</button>
            ))}
          </div>
          <input type="hidden" name="attitude_rating" value={attitudeRating} />
        </fieldset>
        {needsAttitudeExplanation && (
          <Q
            name="attitude_explanation"
            question={isLowAttitude ? t("Qu'est-ce qui a pesé cette semaine ?") : t("Qu'est-ce qui t'a mis dans cet état d'esprit ?")}
          />
        )}

        <div className="ep-field">
          <span>{compact ? t("Ta plus grosse victoire") : t("Tes 3 plus grosses victoires")}</span>
          <input name="biggest_win" placeholder={t("Même une petite")} aria-label={t("Victoire n°1")} className="ep-input" />
          {!compact && <input name="biggest_win_2" placeholder={t("Une deuxième")} aria-label={t("Victoire n°2")} className="ep-input" />}
          {!compact && <input name="biggest_win_3" placeholder={t("Une troisième")} aria-label={t("Victoire n°3")} className="ep-input" />}
        </div>

        <Q name="training_review" question={t("Comment se sont passées tes séances ?")} placeholder={trainingHint ?? t("Charges, sensations, séances manquées")} />
        {!compact && <Q name="work_impact" question={t("Quelque chose a bousculé ta semaine ?")} placeholder={t("Travail, imprévus, fatigue")} />}
        {!compact && <Q name="improvement_reflection" question={t("Qu'est-ce que tu veux mieux faire la semaine prochaine ?")} />}
        {!compact && <Q name="entourage_support" question={t("Ton entourage t'aide ou complique les choses ?")} />}
        <Q name="upcoming_obstacles" question={t("Quelque chose de prévu la semaine prochaine ?")} placeholder={t("Déplacement, week-end, repas de famille")} />
        <Q name="plan_adherence_feedback" question={t("Ton ressenti sur le plan et le suivi")} />
        {depth !== "full" && (
          <button type="button" onClick={() => setShowAll((v) => !v)} className="ep-tile-link" style={{ border: 0, background: "none", textAlign: "left", cursor: "pointer", padding: 0 }}>
            {showAll ? t("Version courte") : t("Ajouter des détails")}
          </button>
        )}
      </section>

      {!quiet && <section className="ep-tile ep-form">
        <h2>{t("Ton poids")}</h2>
        <div className="ep-field-pair">
          <label className="ep-field">
            <span>{t("Fin de semaine")}</span>
            <span className="ep-unit"><input name="weight" type="number" inputMode="decimal" step="0.1" min="30" max="300" className="ep-input" /><i>kg</i></span>
          </label>
          <label className="ep-field">
            <span>{t("Moyenne")}</span>
            <span className="ep-unit"><input name="weight_avg" type="number" inputMode="decimal" step="0.1" min="30" max="300" defaultValue={weightAvgFromLogs ?? ""} className="ep-input" /><i>kg</i></span>
          </label>
        </div>
      </section>}

      <section className="ep-tile ep-form">
        <div>
          <h2>{t("Tes photos")}</h2>
          {/* Comparateur photo : c'est l'ordre d'envoi qui donne l'angle. */}
          <p className="ep-form-hint">{t("Dans l'ordre : face, profil, dos.")}</p>
        </div>
        <div className="ep-photo-grid">
          {photos.map((p) => (
            <div key={p.localId} className="ep-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.previewUrl} alt="" />
              {(p.uploading || p.error) && (
                <span className="ep-photo-state">{p.uploading ? <Loader2 size={20} className="animate-spin" aria-label={t("Envoi…")} /> : t("Échec")}</span>
              )}
              <button type="button" onClick={() => setPhotos((prev) => prev.filter((x) => x.localId !== p.localId))} aria-label={t("Retirer cette photo")}>
                <X size={14} strokeWidth={2.6} aria-hidden />
              </button>
              <input type="hidden" name="photo_paths" value={p.path ?? ""} />
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <button type="button" onClick={() => photoInputRef.current?.click()} className="ep-photo ep-photo-add" aria-label={t("Ajouter des photos")}>
              <Camera size={24} strokeWidth={1.7} aria-hidden />
            </button>
          )}
        </div>
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          multiple
          aria-label={t("Ajouter des photos")}
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) handlePhotosSelected(e.target.files);
            e.target.value = "";
          }}
        />
      </section>

      <section className="ep-tile ep-form">
        <h2>{t("Tes vidéos d'exécution")}</h2>
        {videos.map((v, i) => (
          <div key={v.localId} className="ep-video-row">
            <video src={v.previewUrl} muted playsInline preload="metadata" />
            <div>
              <input
                value={v.label}
                onChange={(e) => setVideos((prev) => prev.map((x) => (x.localId === v.localId ? { ...x, label: e.target.value } : x)))}
                placeholder={t("Exercice (ex. squat)")}
                aria-label={`${t("Exercice de la vidéo")} ${i + 1}`}
                maxLength={80}
                className="ep-input"
              />
              <small data-error={v.error || undefined}>
                {v.uploading && <Loader2 size={13} className="animate-spin" aria-hidden />}
                {v.tooBig ? t("Trop lourde (100 Mo max). Coupe-la ou colle un lien.") : v.uploading ? t("Envoi en cours…") : v.error ? t("Échec de l'envoi, retire-la et réessaie.") : t("Vidéo prête")}
              </small>
            </div>
            <button type="button" onClick={() => setVideos((prev) => prev.filter((x) => x.localId !== v.localId))} aria-label={t("Retirer la vidéo")}>
              <X size={18} aria-hidden />
            </button>
            {v.path && !v.error && (
              <>
                <input type="hidden" name="video_paths" value={v.path} />
                <input type="hidden" name="video_labels" value={v.label} />
              </>
            )}
          </div>
        ))}
        {videos.length < MAX_VIDEOS && (
          <button type="button" onClick={() => videoInputRef.current?.click()} className="ep-btn-secondary w-full">
            <Video size={19} strokeWidth={1.8} aria-hidden />{videos.length ? t("Ajouter une autre vidéo") : t("Ajouter mes vidéos")}
          </button>
        )}
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          multiple
          aria-label={t("Ajouter mes vidéos d'exécution")}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) handleVideosSelected(e.target.files);
            e.target.value = "";
          }}
        />
        <input name="video_drive_link" value={videoLink} onChange={(e) => setVideoLink(e.target.value)} type="url" inputMode="url" placeholder={t("Ou colle un lien")} aria-label={t("Lien vers tes vidéos")} className="ep-input" />
      </section>

      <section className="ep-tile ep-form">
        <h2>{t("Tu préfères quelle réponse ?")}</h2>
        <div className="ep-seg" role="group" aria-label={t("Tu préfères quelle réponse ?")}>
          {FEEDBACK_FORMATS.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={feedbackFormat === value} onClick={() => setFeedbackFormat(value)}>{t(label)}</button>
          ))}
        </div>
        <input type="hidden" name="preferred_feedback_format" value={feedbackFormat} />
      </section>

      {state && "error" in state && <p role="alert" style={{ margin: 0, textAlign: "center", fontSize: 15, color: "var(--ep-pink)" }}>{state.error}</p>}

      <button type="submit" disabled={isPending || mediaUploading} className="ep-btn-primary w-full" style={{ minHeight: 56 }}>
        {isPending ? t("Envoi…") : mediaUploading ? t("Envoi des médias…") : t("Envoyer mon check-in")}
      </button>
    </form>
  );
}
