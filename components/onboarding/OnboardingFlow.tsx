"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import QuestionSpace from "./QuestionSpace";
import { completeOnboarding, finishAppOnboarding, previewFirstSession } from "@/app/onboarding/actions";
import { SessionList } from "@/components/auth/FirstSession";
import type { SessionLine } from "@/lib/first-session";
import { deficitAllowed, eatingSafetyLevel } from "@/lib/eating-safety";
import { FIRST_DIET_MEALS } from "@/lib/first-plans";
import { APP_QUESTIONS, many, one, PRIORITY_QUESTIONS, saysMaternity, type Answers } from "@/lib/onboarding-questions";
import { targetsFrom } from "@/lib/onboarding-map";
import { clearDraft, loadDraft, saveDraft } from "@/lib/onboarding-draft";
import { mealPic, type PicName } from "@/lib/pics";
import { frNumber } from "@/lib/fr-number";

type Phase = "app" | "pret" | "priorite";
const DRAFT = "ep-arrivee-v2";

// Coachée : le corps, le rythme et l'assiette sont dans le questionnaire de
// coaching juste après. Ici, seulement ce qu'il ne demande pas.
const ASKED_LATER = new Set(["seances", "duree", "lieu", "nourriture", "sexe", "age", "taille", "poids", "relation", "douleurs", "souci"]);

export default function OnboardingFlow({ coached = false }: { coached?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>({});
  const [phase, setPhase] = useState<Phase>("app");
  const [at, setAt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect -- le brouillon n'est lisible que dans le navigateur. */
  useEffect(() => {
    const d = loadDraft(DRAFT);
    if (d) { setAnswers(d.answers); setPhase((d.phase as Phase) ?? "app"); setAt(d.at); }
    setLoaded(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => { if (loaded) saveDraft(DRAFT, { answers, phase, at }); }, [loaded, answers, phase, at]);

  // Sa vraie première séance, relue quand elle précise ses muscles.
  const [first, setFirst] = useState<SessionLine[]>([]);
  useEffect(() => {
    if (!loaded || coached || phase !== "pret") return;
    let live = true;
    previewFirstSession(answers).then((l) => { if (live) setFirst(l); }).catch(() => {});
    return () => { live = false; };
  }, [loaded, coached, phase, answers]);

  function leave() {
    clearDraft(DRAFT);
    try { localStorage.setItem("ep-tour-done-v1-client", "1"); } catch {}
    router.push(coached ? "/onboarding/intake" : "/dashboard/client?onboarded=1");
    router.refresh();
  }
  async function finish(a: Answers) {
    setSaving(true);
    setError(null);
    const res = await finishAppOnboarding(a).catch(() => ({ error: "Erreur inattendue." }));
    if (!res.error) return leave();
    setSaving(false);
    setError(res.error);
  }
  function skip() {
    completeOnboarding().catch(() => {});
    leave();
  }

  if (phase === "app" || (coached && phase === "pret" && !saving && !error)) {
    return (
      <QuestionSpace
        key={`app-${loaded}`} questions={APP_QUESTIONS} answers={answers} onChange={setAnswers} known={coached ? ASKED_LATER : undefined}
        startAt={at} onStep={setAt}
        onDone={(a) => { setAnswers(a); setPhase("pret"); if (coached) finish(a); }}
      />
    );
  }
  if (phase === "priorite") {
    return (
      <QuestionSpace
        key="priorite" questions={PRIORITY_QUESTIONS} answers={answers} onChange={setAnswers}
        startAt={at} onStep={setAt} onBack={() => setPhase("pret")} onDone={() => setPhase("pret")}
      />
    );
  }

  const target = targetsFrom(answers);
  const maternity = saysMaternity(answers);
  const muscles = many(answers, "muscles");
  const refined = PRIORITY_QUESTIONS.every((q) => many(answers, q.fields[0].id).length > 0);
  const seances = one(answers, "seances") || "3";
  const place = { salle: "En salle", domicile_equipe: "Chez toi, avec ton matériel", domicile_minimal: "Chez toi, sans matériel" }[one(answers, "lieu")] ?? "En salle";
  const minutes = { "30": "30 min", "45": "45 min", "60": "1 h", "75": "1 h 15", "90": "1 h 30" }[one(answers, "duree")] ?? "1 h";
  const rows: { pic: PicName; title: string; line: string }[] = [
    maternity ? { pic: "haltere", title: t("Tes séances adaptées"), line: t("Montre-les à ta sage-femme ou à ton médecin avant de commencer") } :
    { pic: "haltere", title: t("{n} séances par semaine").replace("{n}", seances), line: many(answers, "souci").length ? t("Montre-les à ton médecin avant de commencer") : `${t(place)}, ${minutes}${muscles.length ? ` · ${muscles.map((m) => t(m)).join(", ")}` : ""}` },
    target
      ? { pic: mealPic(null, null, one(answers, "regime")), title: `${frNumber(target.calories)} kcal ${t("par jour")}`, line: `${one(answers, "nourriture") === "plan" && deficitAllowed(eatingSafetyLevel(target.relation)) ? `${t("{n} repas prêts").replace("{n}", String(FIRST_DIET_MEALS))}, ` : ""}${target.proteins} g ${t("de protéines")}` }
      : { pic: mealPic(null, null, one(answers, "regime")), title: t("Tes repas"), line: t("Tu notes, l'appli compte") },
  ];

  return (
    <div className="ep-space ep-q" role="dialog" aria-modal="true" aria-label={t("Ton appli est prête")}>
      <div className="ep-space-page">
        {coached ? (
          <div className="ep-q-body ep-q-hello">
            {!error && <span className="ep-q-spin" aria-hidden />}
            <h1>{error ? t("Ça n'a pas marché") : t("Une seconde…")}</h1>
            {error && <p className="ep-q-note">{t(error)}</p>}
          </div>
        ) : (
          <div className="ep-q-body">
            <h1>{t("Ton appli est prête")}</h1>
            <div className="ep-ready">
              {rows.map((r) => (
                <div key={r.pic}><Pic name={r.pic} size={56} /><p><strong>{r.title}</strong><small>{r.line}</small></p></div>
              ))}
            </div>
            {first.length > 0 && <><h2 className="ep-first-title">{t("Ta première séance")}</h2><SessionList lines={first} /></>}
            {error && <p className="ep-q-note" role="alert">{t(error)}</p>}
          </div>
        )}
      </div>
      {(!coached || error) && (
        <div className="ep-q-foot">
          {!coached && !refined && !maternity && !error && (
            <button type="button" className="ep-btn-secondary" disabled={saving} onClick={() => { setAt(0); setPhase("priorite"); }}>{t("Choisir mes muscles et mes jours")}</button>
          )}
          {error && <button type="button" className="ep-btn-secondary" onClick={skip}>{t("Entrer quand même")}</button>}
          <button type="button" className="ep-btn-primary" disabled={saving} onClick={() => finish(answers)}>
            {saving ? t(maternity ? "Une seconde…" : "Je prépare ton programme…") : error ? t("Réessayer") : t("Ouvrir mon appli")}
          </button>
        </div>
      )}
    </div>
  );
}
