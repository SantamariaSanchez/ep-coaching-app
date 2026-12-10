"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PREFERENCE_QUESTIONS, type MemberPreferences } from "@/lib/personalization";

// Question de parcours, posée seulement à qui ne débute pas : elle règle le
// niveau de détail du suivi (lib/tracking-profile.ts). Aucune question
// d'âge : le suivi dépend de l'expérience, jamais de l'âge.
export type Parcours = "aucun" | "phases" | "competition";
const PARCOURS_QUESTION = {
  key: "parcours" as const,
  title: "Tu as déjà fait une phase suivie de près ?",
  options: [
    { value: "aucun", label: "Non, pas vraiment" },
    { value: "phases", label: "Oui, une prise de muscle ou un déficit suivis" },
    { value: "competition", label: "Oui, une préparation de compétition (peak week)" },
  ],
};

export default function PersonalizationQuiz({
  onComplete,
  onSkipAll,
  finishing,
}: {
  onComplete: (answers: Partial<MemberPreferences>, parcours?: Parcours) => void;
  onSkipAll: () => void;
  finishing: boolean;
}) {
  const t = useT();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<MemberPreferences>>({});
  const [parcours, setParcours] = useState<Parcours | undefined>(undefined);

  // La question de parcours s'ajoute après l'expérience, sauf pour un débutant.
  const withParcours = !!answers.experience_level && answers.experience_level !== "debutant";
  const QUESTIONS: { key: string; title: string; options: { value: string; label: string }[] }[] = withParcours
    ? [PREFERENCE_QUESTIONS[0], PARCOURS_QUESTION, ...PREFERENCE_QUESTIONS.slice(1)]
    : [...PREFERENCE_QUESTIONS];
  const question = QUESTIONS[step];
  const isLast = step === QUESTIONS.length - 1;

  function select(value: string) {
    if (question.key === "parcours") {
      setParcours(value as Parcours);
      setTimeout(() => setStep((s) => s + 1), 180);
      return;
    }
    const next = { ...answers, [question.key]: value };
    setAnswers(next);
    if (isLast) {
      onComplete(next, parcours);
    } else {
      setTimeout(() => setStep((s) => s + 1), 180);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        zIndex: 1,
      }}
    >
      {/* Progress dots + skip global */}
      {/* À droite, la place du sélecteur FR / EN (fixe, voir app/onboarding/layout.tsx). */}
      <div style={{ padding: "22px 112px 0 24px", display: "flex", alignItems: "center", gap: 12, minHeight: 66 }}>
        <div style={{ display: "flex", gap: 6, flex: 1 }}>
          {QUESTIONS.map((_, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 999,
                background: i <= step ? "var(--ep-strong)" : "rgba(var(--ep-ink-rgb),0.12)",
                transition: "background 0.3s",
              }}
            />
          ))}
        </div>
        <button
          onClick={onSkipAll}
          disabled={finishing}
          style={{
            display: "flex", alignItems: "center", gap: 5,
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "rgba(var(--ep-ink-rgb),0.6)", fontSize: 14, fontWeight: 600,
            flexShrink: 0, padding: "10px 0", minHeight: 44, whiteSpace: "nowrap",
            opacity: finishing ? 0.6 : 1,
          }}
        >
          {finishing ? (
            <div style={{ width: 12, height: 12, border: "2px solid rgba(var(--ep-ink-rgb),0.75)", borderTopColor: "transparent", borderRadius: "50%" }} className="animate-spin" />
          ) : (
            <>{t("Passer")}</>
          )}
        </button>
      </div>

      {/* Header */}
      <div style={{ padding: "28px 24px 0", maxWidth: 460, margin: "0 auto", width: "100%" }}>
        <p style={{ fontSize: 13, fontWeight: 600, color: "rgba(var(--ep-ink-rgb),0.5)", margin: "0 0 2px" }}>
          {t("Question")}{" "}{step + 1}{" "}{t("sur")}{" "}{QUESTIONS.length}
        </p>
        <p style={{ fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.4)", margin: 0 }}>
          {t("5 minutes pour adapter l'appli à toi. 100% optionnel.")}
        </p>
      </div>

      {/* Question */}
      <div style={{
        flex: 1, display: "flex", alignItems: "flex-start", justifyContent: "center",
        padding: "20px 24px", overflow: "hidden",
      }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            // transform explicite, pas le raccourci x (voir OnboardingTour.tsx)
            initial={{ opacity: 0, transform: "translateX(40px)" }}
            animate={{ opacity: 1, transform: "translateX(0px)" }}
            exit={{ opacity: 0, transform: "translateX(-40px)" }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            style={{ width: "100%", maxWidth: 460 }}
          >
            <h1 style={{
              fontSize: 28, fontWeight: 800,
              letterSpacing: "-0.03em", color: "var(--ep-strong)", margin: "0 0 24px",
              lineHeight: 1.15,
            }}>
              {question.title}
            </h1>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {question.options.map((opt) => {
                const selected = question.key === "parcours" ? parcours === opt.value : (answers as Record<string, string | undefined>)[question.key] === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => select(opt.value)}
                    className="ep-press"
                    style={{
                      textAlign: "left",
                      display: "flex", alignItems: "center", gap: 14,
                      padding: "16px 18px",
                      minHeight: 60,
                      borderRadius: 16,
                      cursor: "pointer",
                      background: selected ? "rgba(var(--ep-ink-rgb),0.10)" : "var(--ep-s1)",
                      border: selected ? "1.5px solid var(--ep-strong)" : "1.5px solid rgba(var(--ep-ink-rgb),0.08)",
                      color: "var(--ep-strong)",
                      fontSize: 15.5,
                      lineHeight: 1.35,
                      fontWeight: 600,
                      transition: "background 0.15s, border-color 0.15s, transform 0.12s var(--ep-ease-out)",
                    }}
                  >
                    <span style={{ flex: 1 }}>{opt.label}</span>
                    <span aria-hidden style={{
                      width: 22, height: 22, borderRadius: 999, flexShrink: 0,
                      border: selected ? "6.5px solid var(--ep-strong)" : "1.5px solid rgba(var(--ep-ink-rgb),0.25)",
                      transition: "border 0.15s",
                    }} />
                  </button>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Back nav */}
      {step > 0 && (
        <div style={{ padding: "0 24px 36px", maxWidth: 460, width: "100%", margin: "0 auto" }}>
          <button
            onClick={() => setStep((s) => s - 1)}
            style={{
              background: "none", border: "none", color: "rgba(var(--ep-ink-rgb),0.55)",
              fontSize: 14, fontWeight: 600, cursor: "pointer", padding: "10px 0", minHeight: 44,
            }}
          >
            {t("← Question précédente")}
          </button>
        </div>
      )}
    </div>
  );
}
