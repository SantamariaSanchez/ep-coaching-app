"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2, Lock, Loader2, Trophy, ChevronDown, ChevronUp } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import type { PersonalPhoto } from "@/utils/personal-photos";
import type { Measurement } from "@/utils/measurements";
import PhotoCompareLauncher from "@/components/photos/PhotoCompareLauncher";
import { setsFromPersonalPhotos, mergePhotoSets } from "@/lib/photo-sets";
import MeasurementsSection, { type LogMeasurementInput } from "@/components/ui/MeasurementsSection";
import { useConfirm } from "@/components/ui/ConfirmDialogProvider";
import { POSING_CATEGORIES } from "@/lib/posing-data";

function formatDate(dateStr: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(dateStr + "T12:00:00"));
}

function daysUntil(dateStr: string): number {
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86_400_000);
}

// Idée "onglet Moi, section Photos" (2026-09-09) : au-delà de quelques
// semaines, un décompte en jours ("J-460") n'a plus rien de motivant, un
// repère en mois est plus lisible — le même repère qu'on utiliserait
// naturellement en en parlant.
function formatCountdown(days: number): string {
  if (days <= 0) return "Jour J";
  if (days === 1) return "Demain";
  if (days < 60) return `J-${days}`;
  const months = Math.round(days / 30.44);
  return `dans ${months} mois`;
}

interface Props {
  photos: PersonalPhoto[];
  uploadPersonalPhoto: (formData: FormData) => Promise<{ error?: string }>;
  deletePersonalPhoto: (id: string, storagePath: string) => Promise<{ error?: string }>;
  /** Nouveau : déjà rempli via Ma Road Map, jamais exploité côté suivi photo perso jusqu'ici. */
  competitionCategory?: string | null;
  competitionDate?: string | null;
  /** Nouveau : measurements avait toute une infra de lecture (BeforeAfterComparator)
      mais aucun chemin d'écriture nulle part dans l'appli, voir MeasurementsSection. */
  measurements?: Measurement[];
  logMeasurement?: (input: LogMeasurementInput) => Promise<{ error?: string }>;
  /** Personnalisation "Mon appli". */
  showCircumferences?: boolean;
  showBodyFat?: boolean;
  /** Comparateur photo, masqué si le suivi photo est coupé dans « Mon appli ». */
  showComparator?: boolean;
}

export default function PersonalPhotosView({
  photos: initialPhotos,
  uploadPersonalPhoto,
  deletePersonalPhoto,
  competitionCategory = null,
  competitionDate = null,
  measurements = [],
  logMeasurement,
  showCircumferences = true,
  showBodyFat = false,
  showComparator = true,
}: Props) {
  const t = useT();
  const router = useRouter();
  const confirm = useConfirm();
  const [photos, setPhotos] = useState(initialPhotos);
  const [notes, setNotes] = useState("");
  // MASTERCLASS.md Axe E : resynchronise depuis le serveur quand initialPhotos
  // change (même piège que todayLogs dans ClientNutritionView — useState ne
  // reprend jamais un nouveau prop après le premier rendu). Déjà en place
  // avant cet axe pour couvrir le router.refresh() après upload ; gardé tel
  // quel, un seul effet suffit.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- resync legitime avec le prop serveur, voir le commentaire ci-dessus.
  useEffect(() => setPhotos(initialPhotos), [initialPhotos]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showPosing, setShowPosing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const posingData = competitionCategory ? POSING_CATEGORIES[competitionCategory] ?? null : null;
  const daysLeft = competitionDate ? daysUntil(competitionDate) : null;

  // Comparaison avant/après : demande explicite du 2026-08-15 ("les photos
  // ça sert à rien, y'aura pas de retour") pour qui n'a personne à qui les
  // envoyer. La vraie valeur d'un suivi photo solo, c'est de comparer sa
  // propre progression : depuis le 2026-10-14, le comparateur complet
  // (angles, semaines, dessin, post) plutôt qu'un simple curseur.
  // Plusieurs photos le même jour = une séance (face, profil, dos).
  const compareSets = mergePhotoSets(setsFromPersonalPhotos(photos));

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    const fd = new FormData();
    fd.set("photo", file);
    fd.set("notes", notes.trim());
    const result = await uploadPersonalPhoto(fd);
    setUploading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setNotes("");
    // Optimistic update isn't practical without the signed URL, donc on
    // rafraîchit les données serveur pour récupérer la nouvelle photo avec
    // son URL signée, sans le flash blanc d'un rechargement complet.
    router.refresh();
  }

  async function handleDelete(photo: PersonalPhoto) {
    if (!(await confirm("Supprimer cette photo ?"))) return;
    setDeletingId(photo.id);
    const result = await deletePersonalPhoto(photo.id, photo.storage_path);
    setDeletingId(null);
    if (!result.error) {
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    }
  }

  const [hold, holdMenu] = useHoldMenu<PersonalPhoto>((p) => ({
    title: formatDate(p.taken_at),
    actions: [{ label: "Supprimer", icon: Trash2, danger: true, run: () => void handleDelete(p) }],
  }));

  return (
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      {holdMenu}
      {/* Header */}
      <h1 className="sr-only">{t("Photos")}</h1>

      {/* Nouveau : competition_category/competition_date sont déjà remplis
          (via Ma Road Map) mais n'étaient exploités que côté client, jamais
          ici — le compte à rebours et le guide de posing correspondants
          n'apparaissaient donc jamais sur le suivi photo perso. */}
      {competitionCategory && (
        <div className="bg-gradient-to-br from-(--ep-accent)/10 to-(--ep-s1) border border-(--ep-accent)/25 rounded-xl p-4 mb-6">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <Trophy size={16} className="text-(--ep-accent) flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-(--ep-strong)">{competitionCategory}</p>
                <p className="text-[11px] text-(--ep-muted) mt-0.5">
                  {competitionDate ? formatDate(competitionDate) : t("Date à définir")}
                </p>
              </div>
            </div>
            {daysLeft != null && (
              <span className="text-xs font-semibold uppercase tracking-widest text-(--ep-accent) bg-(--ep-accent)/10 border border-(--ep-accent)/30 rounded-full px-3 py-1.5 flex-shrink-0">
                {formatCountdown(daysLeft)}
              </span>
            )}
          </div>

          {posingData && (
            <>
              <button
                type="button"
                onClick={() => setShowPosing((v) => !v)}
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-strong) transition-colors mt-3.5 pt-3.5 border-t border-(--ep-line)/15 w-full"
              >
                {showPosing ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                {t("Guide de posing")}{" "}{competitionCategory}
              </button>
              {showPosing && (
                <div className="mt-3 space-y-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">
                      {t("Poses obligatoires")}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {posingData.mandatory_poses.map((pose) => (
                        <span key={pose} className="text-[11px] font-semibold text-(--ep-ink)/65 bg-(--ep-shade)/25 border border-(--ep-line)/20 rounded-full px-2.5 py-1">
                          {pose}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">
                      {t("Routine posing ·")}{" "}{posingData.posing_routine.duration}
                    </p>
                    <p className="text-xs text-(--ep-muted) leading-relaxed">{posingData.posing_routine.instructions}</p>
                  </div>
                  {posingData.tips.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">
                        {t("Astuces")}
                      </p>
                      <ul className="space-y-1">
                        {posingData.tips.map((tip, i) => (
                          <li key={i} className="text-xs text-(--ep-muted) leading-relaxed flex gap-1.5">
                            <span className="text-(--ep-accent) flex-shrink-0">·</span> {tip}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {posingData.notes && (
                    <p className="text-[11px] text-(--ep-muted) italic leading-relaxed">{posingData.notes}</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="flex items-start gap-2.5 bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl px-4 py-3 mb-6">
        <Lock size={14} className="text-(--ep-muted) flex-shrink-0 mt-0.5" />
        <p className="text-xs text-(--ep-muted) leading-relaxed">
          {t("Photos privées. Visibles par toi seul.")}
        </p>
      </div>

      {/* Upload */}
      <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5 mb-8 space-y-3">
        <p className="text-sm font-semibold uppercase tracking-tight">
          {t("Ajouter une photo")}
        </p>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t("Note (facultatif) : poids du jour, ressenti...")} aria-label={t("Note (facultatif) : poids du jour, ressenti...")}
          rows={2}
          className="w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/50 resize-none"
        />
        {error && <p className="text-xs text-red-400">{t(error)}</p>}
        <button
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="w-full flex items-center justify-center gap-2 py-3 text-xs font-semibold uppercase tracking-widest bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) rounded-xl transition-colors"
        >
          {uploading ? (
            <>
              <Loader2 size={14} className="animate-spin" />{" "}{t("Envoi...")}
            </>
          ) : (
            <>
              <Camera size={14} />{" "}{t("Prendre ou choisir une photo")}
            </>
          )}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          aria-label={t("Prendre ou choisir une photo")}
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />
      </div>

      {/* Mensurations */}
      {logMeasurement && (
        <MeasurementsSection measurements={measurements} logMeasurement={logMeasurement} showCircumferences={showCircumferences} showBodyFat={showBodyFat} />
      )}

      {/* Comparateur photo */}
      {showComparator && compareSets.length >= 2 && (
        <PhotoCompareLauncher sets={compareSets} audience="self" className="mb-8" />
      )}

      {/* Gallery */}
      {photos.length > 0 ? (
        <section>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
            {t("Historique")}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {photos.map((photo) => (
              <div
                key={photo.id}
                {...hold(photo)}
                className="relative bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl overflow-hidden group"
              >
                {photo.url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo.url}
                    alt={formatDate(photo.taken_at)}
                    className="w-full aspect-[3/4] object-cover"
                  />
                )}
                <div className="p-2">
                  <p className="text-[11px] font-semibold text-(--ep-muted)">
                    {formatDate(photo.taken_at)}
                  </p>
                  {photo.notes && (
                    <p className="text-[11px] text-(--ep-muted) truncate mt-0.5">{photo.notes}</p>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(photo)}
                  disabled={deletingId === photo.id}
                  className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-(--ep-shade)/60 text-(--ep-strong)/70 hover:text-red-400 transition-colors"
                  title={t("Supprimer")} aria-label={t("Supprimer")}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <p className="text-xs text-(--ep-muted) italic text-center py-10">
          {t("Aucune photo pour le moment. Ajoute la première ci-dessus.")}
        </p>
      )}
    </div>
  );
}
