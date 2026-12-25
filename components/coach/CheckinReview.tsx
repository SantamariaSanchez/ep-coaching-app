"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import BackButton from "@/components/ui/BackButton";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Mic, PenLine, Video, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import type { CheckIn } from "@/utils/checkins";
import { replyToCheckin, attachCoachVideo, attachCoachVideoLink, attachCoachAudio } from "@/app/dashboard/coach/clients/[id]/checkins/actions";
import { createClientSupabase } from "@/lib/supabase-client";
import VoiceNoteRecorder from "@/components/coach/VoiceNoteRecorder";
import CoachVideoRecorder from "@/components/coach/CoachVideoRecorder";
import { CheckinAnswers } from "@/components/checkin/CheckinAnswers";
import { joinReply, splitReply } from "@/lib/checkin-reply";
import { useDictation } from "@/hooks/useDictation";
import { resolveVideoEmbed } from "@/lib/video-embed-utils";
import { CHECKIN_RETURN_KEY } from "@/components/coach/CheckinReturnBar";
import PhotoCompareLauncher from "@/components/photos/PhotoCompareLauncher";
import { checkinSetId, type PhotoSet } from "@/lib/photo-sets";
import { safeExternalUrl } from "@/lib/sanitize";
import { safeAction } from "@/lib/safe-action";
import { MEAL_SLOT_NAMES } from "@/lib/agenda-engine";

export interface ReviewProgram {
  name: string;
  objective: string | null;
  days: { label: string; exercises: { name: string; sets: number | null; reps: string | null; rir: number | null; technique: string | null }[] }[];
}
export interface ReviewDiet {
  name: string;
  totals: { kcal: number; p: number; c: number; f: number } | null;
  meals: { slot: string; foods: { name: string; grams: number }[] }[];
}

type Tool = "vocal" | "loom" | "screenpal" | "camera" | "ecrit";
const TOOL_KEY = "ep-checkin-tool";
const TOOLS: { id: Tool; label: string; hint: string; icon: typeof Mic; url?: string }[] = [
  { id: "vocal", label: "Message vocal", hint: "Tu parles à la fin", icon: Mic },
  { id: "loom", label: "Loom", hint: "Ton écran, puis le lien à la fin", icon: Video, url: "https://www.loom.com/looms/videos" },
  { id: "screenpal", label: "ScreenPal", hint: "Ton écran, puis le lien à la fin", icon: Video, url: "https://screenpal.com/" },
  { id: "camera", label: "Vidéo dans l'appli", hint: "Ta caméra, à la fin", icon: Video },
  { id: "ecrit", label: "Écrit", hint: "Sans enregistrement", icon: PenLine },
];

// L'ordre compte : le numéro d'étape est dans l'adresse (?etape=), utilisée
// pour revenir ici après avoir modifié le programme ou la diète.
const STEPS = [
  { key: "start", label: "Ton retour" },
  { key: "videos", label: "Ses vidéos" },
  { key: "photos", label: "Ses photos" },
  { key: "answers", label: "Ses réponses" },
  { key: "program", label: "Son programme" },
  { key: "diet", label: "Sa diète" },
  { key: "send", label: "Ton retour" },
] as const;
const SEND = STEPS.length - 1;

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(new Date(iso));
}

export default function CheckinReview({
  clientId, clientName, checkin, previous, program, diet, initialStep, compareSets = [],
}: {
  clientId: string;
  clientName: string;
  checkin: CheckIn;
  previous: CheckIn | null;
  program: ReviewProgram | null;
  diet: ReviewDiet | null;
  initialStep: number;
  /** Séances photo des bilans, pour le comparateur plein écran. */
  compareSets?: PhotoSet[];
}) {
  const t = useT();
  const router = useRouter();
  const firstName = clientName.split(" ")[0] || clientName;
  const draftKey = `ep-checkin-draft:${checkin.id}`;
  const selfUrl = `/dashboard/coach/clients/${clientId}/checkins/${checkin.id}`;

  const videos = checkin.video_items ?? [];
  // Une étape vide ne s'affiche pas : pas de vidéo cette semaine, on passe.
  const has: Record<(typeof STEPS)[number]["key"], boolean> = {
    start: true,
    videos: videos.length > 0 || !!checkin.video_drive_link,
    photos: checkin.photo_urls.length > 0,
    answers: true, program: !!program, diet: !!diet, send: true,
  };
  const shown = STEPS.flatMap((s, i) => (has[s.key] ? [i] : []));

  const [step, setStep] = useState(() => shown.find((i) => i >= initialStep) ?? SEND);
  const [tool, setTool] = useState<Tool | null>(null);
  // Check-in déjà traité : on repart du retour envoyé. Sinon, corriger un
  // retour (ajouter un lien Loom après coup) remplacerait le texte déjà lu.
  const sent = splitReply(checkin.coach_notes);
  const [seen, setSeen] = useState(sent.seen);
  const [gesture, setGesture] = useState(sent.gesture);
  const [link, setLink] = useState(checkin.coach_video_link ?? "");
  const [audioPath, setAudioPath] = useState<string | null>(checkin.coach_audio_path ?? null);
  const [videoPath, setVideoPath] = useState<string | null>(checkin.coach_video_path ?? null);
  const [error, setError] = useState<string | null>(null);
  const dictation = useDictation((text) => setSeen((s) => (s ? `${s.trimEnd()} ${text}` : text)));
  const sendRef = useRef<HTMLDivElement>(null);
  const [pending, startTransition] = useTransition();
  const [zoom, setZoom] = useState<string | null>(null);

  // Outil préféré et brouillon gardés : le coach peut partir modifier le
  // programme ou la diète et revenir sans rien perdre.
  /* eslint-disable react-hooks/set-state-in-effect -- hydratation depuis le stockage du navigateur, impossible dans un initialiseur useState (rendu serveur). */
  useEffect(() => {
    try {
      const saved = localStorage.getItem(TOOL_KEY) as Tool | null;
      if (saved && TOOLS.some((x) => x.id === saved)) setTool(saved);
      const draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "null") as { seen?: string; gesture?: string; link?: string } | null;
      if (draft?.seen) setSeen(draft.seen);
      if (draft?.gesture) setGesture(draft.gesture);
      if (draft?.link) setLink(draft.link);
      sessionStorage.removeItem(CHECKIN_RETURN_KEY);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    try { sessionStorage.setItem(draftKey, JSON.stringify({ seen, gesture, link })); } catch {}
  }, [draftKey, seen, gesture, link]);

  useEffect(() => {
    const url = `${selfUrl}?etape=${step}`;
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0 });
  }, [step, selfUrl]);

  function chooseTool(next: Tool) {
    setTool(next);
    try { localStorage.setItem(TOOL_KEY, next); } catch {}
    const target = TOOLS.find((x) => x.id === next);
    if (target?.url) window.open(target.url, "_blank", "noopener,noreferrer");
    setStep(shown[1]);
  }

  function goEdit(href: string, nextStep: number) {
    try {
      sessionStorage.setItem(CHECKIN_RETURN_KEY, JSON.stringify({ url: `${selfUrl}?etape=${nextStep}`, name: firstName }));
    } catch {}
    router.push(href);
  }

  async function handleAudio(blob: Blob) {
    const supabase = createClientSupabase();
    const ext = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
    const path = `${clientId}/${checkin.id}-vocal-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("coach-videos").upload(path, blob, { contentType: blob.type || "audio/webm", upsert: false });
    if (upErr) throw upErr;
    const res = await attachCoachAudio(checkin.id, clientId, path);
    if (res.error) throw new Error(res.error);
    setAudioPath(path);
  }

  async function handleVideo(blob: Blob) {
    const supabase = createClientSupabase();
    // Rangé sous l'id de la cliente : la règle d'accès ne laisse lire ce
    // dossier qu'à elle et à son coach.
    const path = `${clientId}/${checkin.id}-${Date.now()}.webm`;
    const { error: upErr } = await supabase.storage.from("coach-videos").upload(path, blob, { contentType: blob.type || "video/webm", upsert: false });
    if (upErr) throw upErr;
    const res = await attachCoachVideo(checkin.id, clientId, path);
    if (res.error) throw new Error(res.error);
    setVideoPath(path);
  }

  function send() {
    setError(null);
    const cleanLink = link.trim();
    if (cleanLink && !resolveVideoEmbed(cleanLink)) {
      setError(t("Ce lien ne ressemble pas à un lien vidéo."));
      return;
    }
    const message = joinReply(seen, gesture);
    if (!message && !cleanLink && !audioPath && !videoPath) {
      setError(t("Il manque ton retour : un mot, un vocal ou une vidéo."));
      return;
    }
    startTransition(async () => {
      if (cleanLink && cleanLink !== checkin.coach_video_link) {
        const res = await safeAction(() => attachCoachVideoLink(checkin.id, clientId, cleanLink));
        if (res.error) {
          setError(res.error);
          return;
        }
      }
      const fd = new FormData();
      fd.set("checkin_id", checkin.id);
      fd.set("client_id", clientId);
      fd.set("coach_notes", message);
      const res = await safeAction(() => replyToCheckin(null, fd));
      if (res && "error" in res) {
        setError(res.error);
        return;
      }
      try { sessionStorage.removeItem(draftKey); } catch {}
      router.push(`/dashboard/coach/clients/${clientId}/checkins?envoye=1`);
    });
  }

  const at = shown.indexOf(step);
  const recording = tool === "loom" || tool === "screenpal";
  const go = (to: number) => { setStep(to); };

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 180px" }}>
      <BackButton fallbackHref={`/dashboard/coach/clients/${clientId}/checkins`} label={firstName} />

      <nav aria-label={t("Étapes du retour")} className="ep-story" style={{ marginTop: 12 }}>
        {shown.map((i) => (
          <button key={STEPS[i].key} type="button" onClick={() => go(i)} aria-label={t(STEPS[i].label)} aria-current={i === step ? "step" : undefined} data-done={i <= step ? "" : undefined}><i /></button>
        ))}
      </nav>

      <header style={{ margin: "18px 0 20px" }}>
        <h1 className="ep-page-title">{t(STEPS[step].label)}</h1>
        <p className="ep-home-date">
          {recording && step > 0 && step < SEND ? t("Tu enregistres. Dis-lui ce que tu vois.") : `${t("Semaine du")} ${formatDate(checkin.week_start)}`}
        </p>
      </header>

      <div className="ep-stack" key={step}>
        {step === 0 && (
          <div className="ep-group">
            {TOOLS.map((x) => {
              const Icon = x.icon;
              return (
                <button key={x.id} type="button" onClick={() => chooseTool(x.id)} className="ep-group-row">
                  <span className="ep-tile-icon"><Icon size={20} aria-hidden /></span>
                  <span className="ep-group-text"><strong>{t(x.label)}</strong><small>{t(x.hint)}</small></span>
                  {tool === x.id && <span className="ep-group-side">{t("Comme d'habitude")}</span>}
                </button>
              );
            })}
          </div>
        )}

        {step === 1 && (
          <>
            {videos.map((v, i) => (
              <figure key={i} className="ep-clip">
                <video src={v.url} controls playsInline preload="metadata" />
                {v.label && <figcaption>{v.label}</figcaption>}
              </figure>
            ))}
            {checkin.video_drive_link && (
              <a href={safeExternalUrl(checkin.video_drive_link) ?? "#"} target="_blank" rel="noopener noreferrer" className="ep-btn-secondary">{t("Ouvrir sa vidéo")}</a>
            )}
          </>
        )}

        {step === 2 && (
          <>
            {checkin.photo_urls.map((url, i) => {
              const before = previous?.photo_urls[i] ?? null;
              return (
                <div key={i} className="ep-duo-photos" data-one={before ? undefined : ""}>
                  {before && previous && (
                    <button type="button" onClick={() => setZoom(before)} aria-label={t("Agrandir la photo d'avant")}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={before} alt="" />
                      <span>{formatDate(previous.week_start)}</span>
                    </button>
                  )}
                  <button type="button" onClick={() => setZoom(url)} aria-label={t("Agrandir la photo de cette semaine")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" />
                    <span>{t("Cette semaine")}</span>
                  </button>
                </div>
              );
            })}
            <PhotoCompareLauncher sets={compareSets} audience="coach" subjectName={firstName} variant="button" initialAfterId={checkinSetId(checkin.id)} />
          </>
        )}

        {step === 3 && (
          <div className="ep-tile" style={{ gap: 22 }}>
            <CheckinAnswers checkin={checkin} previousWeight={previous?.weight_avg} media={false} />
          </div>
        )}

        {step === 4 && program && (
          <>
            {program.days.map((d) => (
              <section key={d.label} className="ep-sec">
                <div className="ep-sec-head"><h2>{d.label}</h2></div>
                <ul className="ep-group" data-plain>
                  {d.exercises.map((e, i) => (
                    <li key={i} className="ep-group-row">
                      <span className="ep-group-text"><strong>{e.name}</strong>{e.technique && <small>{e.technique}</small>}</span>
                      <span className="ep-group-side">{e.sets ?? "?"} × {e.reps ?? "?"}{e.rir != null ? `, RIR ${e.rir}` : ""}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <button type="button" onClick={() => goEdit(`/dashboard/coach/clients/${clientId}/program/edit`, 5)} className="ep-btn-secondary">{t("Modifier le programme")}</button>
          </>
        )}

        {step === 5 && diet && (
          <>
            {diet.totals && (
              <div className="ep-tile">
                <div className="ep-figures ep-figures-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
                  <div><strong>{diet.totals.kcal}</strong><span>kcal</span></div>
                  <div><strong>{diet.totals.p}</strong><span>{t("protéines")}</span></div>
                  <div><strong>{diet.totals.c}</strong><span>{t("glucides")}</span></div>
                  <div><strong>{diet.totals.f}</strong><span>{t("lipides")}</span></div>
                </div>
              </div>
            )}
            {diet.meals.map((m) => (
              <section key={m.slot} className="ep-sec">
                <div className="ep-sec-head"><h2>{t(MEAL_SLOT_NAMES[m.slot] ?? m.slot)}</h2></div>
                <ul className="ep-group" data-plain>
                  {m.foods.map((f, i) => <li key={i} className="ep-group-row"><span className="ep-group-text"><strong>{f.name}</strong></span><span className="ep-group-side">{f.grams} g</span></li>)}
                </ul>
              </section>
            ))}
            <button type="button" onClick={() => goEdit(`/dashboard/coach/clients/${clientId}/nutrition`, SEND)} className="ep-btn-secondary">{t("Modifier la diète")}</button>
          </>
        )}

        {step === SEND && (
          <div className="ep-form" ref={sendRef}>
            {(recording || link) && (
              <label className="ep-field">
                <span>{t("Le lien de ta vidéo")}</span>
                <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" className="ep-input" placeholder={tool === "screenpal" ? "https://go.screenpal.com/watch/..." : "https://www.loom.com/share/..."} />
              </label>
            )}
            {(tool === "vocal" || audioPath) && (
              audioPath ? (
                <div className="ep-row-line">
                  <span>{t("Ton vocal est joint")}</span>
                  <button type="button" className="ep-pill-btn" style={{ border: 0 }} onClick={async () => { const r = await attachCoachAudio(checkin.id, clientId, null); if (!r.error) setAudioPath(null); }}>{t("Refaire")}</button>
                </div>
              ) : <VoiceNoteRecorder onSend={handleAudio} />
            )}
            {(tool === "camera" || videoPath) && (
              <div className="ep-row-line">
                <span>{videoPath ? t("Ta vidéo est jointe") : t("Ta vidéo")}</span>
                <CoachVideoRecorder onSend={handleVideo} triggerLabel={videoPath ? t("Refaire") : t("Filmer")} triggerClassName="ep-pill-btn" />
              </div>
            )}
            <div className="ep-field">
              <span className="ep-row-line" style={{ minHeight: 0 }}>
                <label htmlFor="ck-seen">{t("Ce que tu as vu cette semaine")}</label>
                {!dictation.unsupported && (
                  <button type="button" onClick={dictation.toggle} aria-label={dictation.listening ? t("Arrêter la dictée") : t("Dicter")} aria-pressed={dictation.listening} className="ep-mic"><Mic size={18} aria-hidden /></button>
                )}
              </span>
              <textarea id="ck-seen" value={seen} onChange={(e) => setSeen(e.target.value)} rows={4} className="ep-input ep-autogrow" placeholder={t("Une chose précise, tirée de ses réponses ou de ses séances")} />
            </div>
            <label className="ep-field">
              <span>{t("Son geste de la semaine")}</span>
              <input value={gesture} onChange={(e) => setGesture(e.target.value)} maxLength={140} className="ep-input" placeholder={t("Un seul, facile à faire")} />
            </label>
            {error && <p role="alert" style={{ margin: 0, fontSize: 15, color: "var(--ep-pink)" }}>{error}</p>}
          </div>
        )}
      </div>

      {step > 0 && (
        <div className="ep-review-foot">
          <button type="button" onClick={() => go(shown[at - 1])} aria-label={t("Étape précédente")} className="ep-btn-secondary"><ArrowLeft size={20} aria-hidden /></button>
          {step === SEND ? (
            <button type="button" onClick={send} disabled={pending} className="ep-btn-primary">
              {pending ? <Loader2 size={18} className="animate-spin" aria-label={t("Envoi…")} /> : t("Envoyer")}
            </button>
          ) : (
            <button type="button" onClick={() => go(shown[at + 1])} className="ep-btn-primary">{t("Suivant")}</button>
          )}
        </div>
      )}

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={t("Photo")} onClick={() => setZoom(null)} style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(0,0,0,0.92)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 8 }} />
          <button type="button" onClick={() => setZoom(null)} aria-label={t("Fermer")} className="ep-sheet-close" style={{ color: "#fff" }}><X size={20} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
