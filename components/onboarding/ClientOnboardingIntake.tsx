"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import QuestionSpace, { type Photos } from "./QuestionSpace";
import SlotPicker, { type Slot } from "./SlotPicker";
import { submitOnboardingIntake } from "@/app/onboarding/intake/actions";
import { bookAvailabilitySlot, requestFlashCall } from "@/app/dashboard/client/live/actions";
import { EATING_STOP_MESSAGE, EATING_STOP_TITLE, EATING_WATCH_MESSAGE, type EatingSafetyLevel } from "@/lib/eating-safety";
import { COACHING_QUESTIONS, type Answers } from "@/lib/onboarding-questions";
import { clearDraft, loadDraft, saveDraft } from "@/lib/onboarding-draft";
import { capitalize, formatLiveTime, formatParis } from "@/lib/live-time";

type Phase = "debut" | "questions" | "envoi" | "appel" | "fin";
const DRAFT = "ep-coaching-v2";

/**
 * Le questionnaire d'une personne coachée : long, mais chaque réponse sert à
 * son programme, sa diète ou son suivi. Il se termine par l'appel d'onboarding,
 * où on garde les questions qui se répondent à voix haute.
 */
export default function ClientOnboardingIntake({ done = false, known, coachId, coachName, slots }: {
  /** Réponses déjà envoyées : il ne reste que l'appel. */
  done?: boolean;
  known: Answers;
  coachId: string | null;
  coachName: string | null;
  slots: Slot[];
}) {
  const t = useT();
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>(known);
  const [photos, setPhotos] = useState<Photos>({});
  const [phase, setPhase] = useState<Phase>(done ? "appel" : "debut");
  const [at, setAt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safety, setSafety] = useState<EatingSafetyLevel>("clear");
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);
  const skip = useMemo(() => new Set(Object.keys(known)), [known]);

  /* eslint-disable react-hooks/set-state-in-effect -- le brouillon n'est lisible que dans le navigateur. */
  useEffect(() => {
    const d = done ? null : loadDraft(DRAFT);
    if (d) { setAnswers({ ...known, ...d.answers }); setAt(d.at); if (d.at > 0) setPhase("questions"); }
    setLoaded(true);
  }, [known, done]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => { if (loaded && (phase === "debut" || phase === "questions")) saveDraft(DRAFT, { answers, at }); }, [loaded, phase, answers, at]);

  async function send(a: Answers) {
    setPhase("envoi");
    setError(null);
    const fd = new FormData();
    fd.set("answers", JSON.stringify(a));
    for (const f of photos.gym ?? []) fd.append("gym_photos", f);
    for (const k of ["face", "profil", "dos"]) if (photos[k]?.[0]) fd.set(`photo_${k}`, photos[k][0]);
    const res = await submitOnboardingIntake(fd).catch(() => ({ error: "Pas de réseau. Tes réponses sont gardées, réessaie." } as Awaited<ReturnType<typeof submitOnboardingIntake>>));
    if (res.error) return setError(res.error);
    clearDraft(DRAFT);
    setSafety(res.safety ?? "clear");
    setPhase(coachId ? "appel" : "fin");
  }
  async function book() {
    if (!coachId || !slot) return;
    setBusy(true);
    setError(null);
    const res = await bookAvailabilitySlot({ coachId, startsAt: slot.startsAt, durationMinutes: slot.durationMinutes, onboarding: true }).catch(() => ({ error: "Pas de réseau, réessaie." }));
    setBusy(false);
    if (res.error) { setSlot(null); return setError(res.error); }
    setPhase("fin");
  }
  async function ask() {
    setBusy(true);
    setError(null);
    const res = await requestFlashCall("Appel d'onboarding : aucun créneau libre, propose-lui un moment.").catch(() => ({ error: "Pas de réseau, réessaie." }));
    setBusy(false);
    if (res.error) return setError(res.error);
    setAsked(true);
    setPhase("fin");
  }
  function open() {
    router.push("/dashboard/client");
    router.refresh();
  }

  if (phase === "questions") {
    return (
      <QuestionSpace
        questions={COACHING_QUESTIONS} answers={answers} onChange={setAnswers} known={skip} photos={photos} onPhotos={setPhotos}
        startAt={at} onStep={setAt} onBack={() => setPhase("debut")} onDone={send}
      />
    );
  }

  const coach = coachName ?? t("ton coach");
  const care = safety !== "clear" && (
    <div className="ep-q-care" role="note">
      {safety === "stop" && <strong>{t(EATING_STOP_TITLE)}</strong>}
      <p>{t(safety === "stop" ? EATING_STOP_MESSAGE : EATING_WATCH_MESSAGE)}</p>
    </div>
  );
  return (
    <div className="ep-space ep-q" role="dialog" aria-modal="true" aria-label={t("Ton coaching")}>
      <div className="ep-space-page">
        {phase === "debut" && (
          <div className="ep-q-body ep-q-hello">
            <Pic name="messages" size={92} />
            <h1>{t("On prépare ton coaching")}</h1>
            <p className="ep-q-note">{t("10 minutes environ. {coach} construit ton programme et ta diète avec tes réponses. Tu peux t'arrêter et reprendre plus tard.").replace("{coach}", coach)}</p>
          </div>
        )}
        {phase === "envoi" && (
          <div className="ep-q-body ep-q-hello">
            {!error && <span className="ep-q-spin" aria-hidden />}
            <h1>{error ? t("Ça n'est pas parti") : t("J'envoie tes réponses…")}</h1>
            {error && <p className="ep-q-note" role="alert">{t(error)}</p>}
          </div>
        )}
        {phase === "appel" && (
          <div className="ep-q-body">
            <h1>{t("On s'appelle quand ?")}</h1>
            <p className="ep-q-note">{t("{coach} t'écoute raconter ton histoire, puis écrit ton programme.").replace("{coach}", coach)}</p>
            {care}
            {slots.length > 0
              ? <SlotPicker slots={slots} value={slot} onChange={setSlot} />
              : <p className="ep-q-note">{t("Aucun créneau libre pour l'instant. Demande l'appel, {coach} te propose un moment.").replace("{coach}", coach)}</p>}
            {error && <p className="ep-q-note" role="alert">{t(error)}</p>}
          </div>
        )}
        {phase === "fin" && (
          <div className="ep-q-body ep-q-hello">
            <Pic name={slot ? "agenda" : "fete"} size={92} />
            <h1>{slot ? t("C'est noté") : t("C'est envoyé")}</h1>
            <p className="ep-q-note">
              {slot
                ? `${capitalize(formatParis(slot.startsAt, { weekday: "long", day: "numeric", month: "long" }))}, ${formatLiveTime(slot.startsAt)}. ${t("L'appel se passe ici, dans l'appli.")}`
                : asked ? t("{coach} te propose un moment dans tes messages.").replace("{coach}", coach) : t("{coach} lit tes réponses et prépare ton programme.").replace("{coach}", coach)}
            </p>
            {!coachId && care}
          </div>
        )}
      </div>
      <div className="ep-q-foot">
        {phase === "debut" && <button type="button" className="ep-btn-primary" onClick={() => setPhase("questions")}>{t("Commencer")}</button>}
        {phase === "envoi" && error && <button type="button" className="ep-btn-primary" onClick={() => send(answers)}>{t("Réessayer")}</button>}
        {phase === "appel" && (
          <>
            {slots.length > 0
              ? <button type="button" className="ep-btn-primary" disabled={!slot || busy} onClick={book}>{slot ? `${t("Réserver")} ${formatParis(slot.startsAt, { weekday: "long" })} ${formatLiveTime(slot.startsAt)}` : t("Choisis un moment")}</button>
              : <button type="button" className="ep-btn-primary" disabled={busy} onClick={ask}>{t("Demander l'appel")}</button>}
            <button type="button" className="ep-q-later" onClick={() => setPhase("fin")}>{t("Plus tard")}</button>
          </>
        )}
        {phase === "fin" && <button type="button" className="ep-btn-primary" onClick={open}>{t("Ouvrir mon appli")}</button>}
      </div>
    </div>
  );
}
