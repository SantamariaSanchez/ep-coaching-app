"use client";

import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitCorrection } from "@/app/dashboard/client/program/actions";
import { createClientSupabase } from "@/lib/supabase-client";
import type { ExerciseCorrectionResolved } from "@/utils/corrections";
import { Video, CheckCircle2, Clock, Loader2, X, ChevronDown } from "lucide-react";
import Pic from "@/components/ui/Pic";
import EmbeddedVideo from "@/components/ui/EmbeddedVideo";

function StatusBadge({ status }: { status: "pending" | "answered" }) {
  const t = useT();
  return status === "answered" ? (
    <span className="inline-flex items-center gap-1 text-[13px] font-semibold px-3 py-1 rounded-full bg-(--ep-ok)/15 text-(--ep-ok)">
      <CheckCircle2 size={10} />
      {t("Réponse reçue")}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[13px] font-semibold px-3 py-1 rounded-full bg-(--ep-warn)/15 text-(--ep-warn)">
      <Clock size={10} />
      {t("En attente")}
    </span>
  );
}

function CorrectionCard({ c }: { c: ExerciseCorrectionResolved }) {
  const t = useT();
  const lang = intlLocale(useLocale());
  const date = new Intl.DateTimeFormat(lang, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(c.created_at));

  return (
    <div className="bg-(--ep-s1) rounded-[24px] p-[18px] space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[16px] font-semibold text-(--ep-strong)">
            {c.exercise_name}
          </p>
          <p className="text-[14px] text-(--ep-muted) mt-0.5">{date}</p>
        </div>
        <StatusBadge status={c.status} />
      </div>

      <div className="space-y-1.5 text-[15px] text-(--ep-ink)">
        <p>
          <span className="text-(--ep-muted)">
            {t("Objectif :")}{" "}
          </span>
          {c.objective}
        </p>
        {c.client_question && (
          <p>
            <span className="text-(--ep-muted)">
              {t("Question :")}{" "}
            </span>
            {c.client_question}
          </p>
        )}
        {c.video_url ? (
          <video src={c.video_url} controls playsInline style={{ width: "100%", maxWidth: 320, borderRadius: 10, marginTop: 4 }} />
        ) : c.video_link ? (
          <EmbeddedVideo url={c.video_link} />
        ) : null}
      </div>

      {c.status === "answered" && (
        <div className="pt-3 border-t border-(--ep-line)/15 space-y-2">
          <p className="text-[15px] font-semibold text-(--ep-strong)">
            {t("Retour de ton coach")}
          </p>
          <p className="text-[15px] text-(--ep-ink) leading-relaxed">
            {c.coach_feedback}
          </p>
          {c.coach_video_url ? (
            <video src={c.coach_video_url} controls playsInline style={{ width: "100%", maxWidth: 320, borderRadius: 10 }} />
          ) : c.coach_video_link ? (
            <EmbeddedVideo url={c.coach_video_link} />
          ) : null}
        </div>
      )}
    </div>
  );
}

const INITIAL_STATE = null as { error?: string; success?: boolean } | null;

export default function ClientCorrectionsSection({
  corrections,
}: {
  corrections: ExerciseCorrectionResolved[];
}) {
  const t = useT();
  const [state, formAction, isPending] = useActionState(
    submitCorrection,
    INITIAL_STATE
  );
  const formRef = useRef<HTMLFormElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [videoPath, setVideoPath] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // Formulaire replié par défaut (refonte de la page Programme du
  // 2026-10-20 : « optimise l'espace ») ; ouvert d'office s'il reste une
  // erreur à corriger.
  const [formOpen, setFormOpen] = useState(false);

  // Après un envoi réussi : l'état React se remet à zéro pendant le rendu
  // (motif « ajuster l'état quand une valeur change », sans effet en
  // cascade) ; le formulaire DOM, lui, dans un effet, jamais pendant le
  // render (la mutation impérative doit rester hors du corps du composant).
  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state?.success) {
      setVideoPath(null);
      setVideoName(null);
      setUploadError(null);
    }
  }
  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  async function handleVideoSelected(file: File) {
    // MASTERCLASS.md Axe O : le bucket correction-videos rejette déjà les
    // fichiers trop lourds ou au mauvais type côté serveur, mais sans ce
    // contrôle l'utilisateur attend l'échec de l'upload réseau d'une vidéo
    // de plusieurs centaines de Mo avant de voir l'erreur.
    if (file.size > 150 * 1024 * 1024) {
      setVideoName(file.name);
      setUploadError("Vidéo trop lourde (150 Mo maximum).");
      return;
    }
    setUploading(true);
    setUploadError(null);
    setVideoName(file.name);
    try {
      const supabase = createClientSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error();
      const ext = file.name.split(".").pop() || "mp4";
      const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage
        .from("correction-videos")
        .upload(path, file, { contentType: file.type || undefined, upsert: false });
      if (error) throw error;
      setVideoPath(path);
    } catch {
      setUploadError("Échec de l'envoi, réessaie.");
      setVideoPath(null);
    } finally {
      setUploading(false);
    }
  }

  const inputClass =
    "ep-input w-full";
  const labelClass =
    "block text-[15px] font-medium text-(--ep-ink) mb-2";

  return (
    <section className="mt-6 max-w-2xl mx-auto">
      <div className="bg-(--ep-s1) rounded-[24px] mb-4">
        <button
          type="button"
          onClick={() => setFormOpen(!formOpen)}
          aria-expanded={formOpen || !!state?.error}
          className="w-full min-h-14 flex items-center gap-3 px-4 py-3 text-left"
        >
          <Pic name="video" size={52} />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold tracking-tight text-(--ep-strong)">{t("Un doute sur un exercice ?")}</span>
            <span className="block mt-0.5 text-[14px] leading-snug text-(--ep-muted)">
              {t("Envoie ta vidéo, ton coach te répond.")}
            </span>
          </span>
          <ChevronDown
            size={18}
            className="shrink-0 text-(--ep-muted) transition-transform"
            style={{ transform: formOpen || state?.error ? "rotate(180deg)" : undefined }}
          />
        </button>
      {(formOpen || !!state?.error) && (
      <div className="px-4 pb-4">
        <form ref={formRef} action={formAction} className="ep-form pt-2">
          <div className="contents">
            <div>
              <label className={labelClass}>
                {t("Quel exercice ?")}
              </label>
              <input
                name="exercise_name"
                type="text"
                required
                placeholder={t("Ex : Squat barre")} aria-label={t("Ex : Squat barre")}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>
                {t("Ce que tu veux améliorer")}
              </label>
              <input
                name="objective"
                type="text"
                required
                placeholder={t("Ex : améliorer la profondeur")} aria-label={t("Ex : améliorer la profondeur")}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>
              {t("Ta vidéo")}
            </label>
            <input type="hidden" name="video_path" value={videoPath ?? ""} required />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              aria-label={t("Ta vidéo")}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleVideoSelected(file);
              }}
            />
            {videoPath ? (
              <div className="flex items-center gap-2 bg-(--ep-field) rounded-2xl pl-4 pr-1.5 min-h-[52px]">
                <CheckCircle2 size={14} className="text-(--ep-ok) flex-shrink-0" />
                <span className="text-sm text-(--ep-strong) truncate flex-1">{videoName}</span>
                <button
                  type="button"
                  onClick={() => { setVideoPath(null); setVideoName(null); if (videoInputRef.current) videoInputRef.current.value = ""; }}
                  aria-label={t("Retirer la vidéo")}
                  className="w-11 h-11 grid place-items-center text-(--ep-muted)"
                >
                  <X size={18} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                disabled={uploading}
                className="ep-btn-secondary w-full flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {uploading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />{" "}{t("Envoi de la vidéo…")}
                  </>
                ) : (
                  <>
                    <Video size={18} />{" "}{t("Choisir une vidéo")}
                  </>
                )}
              </button>
            )}
            {uploadError && (
              <p className="text-(--ep-pink) text-[14px] mt-1.5">{uploadError}</p>
            )}
          </div>

          <div>
            <label className={labelClass}>{t("Ta question (facultatif)")}</label>
            <textarea
              name="client_question"
              rows={3}
              placeholder={t("Ex : Je sens que mes genoux rentrent vers l'intérieur...")} aria-label={t("Ex : Je sens que mes genoux rentrent vers l'intérieur...")}
              className={`${inputClass} resize-none`}
            />
          </div>

          {state?.error && (
            <p className="text-(--ep-pink) text-[14px]">{state.error}</p>
          )}
          {state?.success && (
            <p className="text-(--ep-ok) text-[14px]">
              {t("Envoyé. Ton coach te répond ici.")}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending || uploading || !videoPath}
            className="ep-btn-primary w-full"
          >
            {isPending ? t("Envoi…") : t("Envoyer")}
          </button>
        </form>
      </div>
      )}
      </div>

      {/* Past submissions */}
      {corrections.length > 0 && (
        <div className="space-y-3">
          <div className="ep-sec-head"><h2>{t("Mes vidéos")}</h2></div>
          {corrections.map((c) => (
            <CorrectionCard key={c.id} c={c} />
          ))}
        </div>
      )}
    </section>
  );
}
