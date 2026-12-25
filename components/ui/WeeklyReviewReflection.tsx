"use client";

import { useEffect, useRef, useState } from "react";
import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { saveWeeklyReflection } from "@/app/dashboard/client/semaine/actions";
import { parseReflectionContent, REFLECTION_FIELD_MAX, type ReflectionAnswers, type WeeklyReflection } from "@/lib/weekly-review-helpers";
import { safeAction } from "@/lib/safe-action";

// Un visage, et une phrase si elle en a envie (25/12/2026). Tout s'enregistre tout seul.
// La phrase revient chaque jour sur l'accueil : c'est elle qui sert, les 2 autres
// attendent derrière « Écrire plus ».

const MOODS = [
  { value: 1, emoji: "😞", label: "Très dure" },
  { value: 2, emoji: "😕", label: "Difficile" },
  { value: 3, emoji: "😐", label: "Moyenne" },
  { value: 4, emoji: "🙂", label: "Bonne" },
  { value: 5, emoji: "😄", label: "Excellente" },
];

const EMPTY: ReflectionAnswers = { victory: "", blocker: "", intention: "" };
const SAVE_AFTER_MS = 900;
type Review = { answers: ReflectionAnswers; mood: number | null };

export default function WeeklyReviewReflection({ weekStart, existing }: { weekStart: string; existing: WeeklyReflection | null }) {
  const t = useT();
  const toast = useToast();
  const [review, setReview] = useState<Review>(() => ({ answers: existing ? parseReflectionContent(existing.content) : EMPTY, mood: existing?.mood ?? null }));
  const [more, setMore] = useState(() => !!(review.answers.victory || review.answers.blocker));
  const latest = useRef(review);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Un envoi à la fois : 2 envois en même temps créeraient 2 revues pour la semaine.
  const queue = useRef<Promise<void>>(Promise.resolve());

  function flush() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!dirty.current) return;
    dirty.current = false;
    queue.current = queue.current.then(async () => {
      const res = await safeAction(() => saveWeeklyReflection({ weekStart, ...latest.current }));
      if (res.error) {
        dirty.current = true;
        toast(t(res.error), { error: true, actionLabel: t("Réessayer"), onAction: flush });
      }
    });
  }

  function change(next: Review, now = false) {
    setReview(next);
    latest.current = next;
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    if (now) flush();
    else timer.current = setTimeout(flush, SAVE_AFTER_MS);
  }

  // Elle quitte la page en pleine phrase : on envoie ce qui est écrit.
  const flushRef = useRef(flush);
  useEffect(() => { flushRef.current = flush; });
  useEffect(() => {
    const leave = () => { if (document.visibilityState === "hidden") flushRef.current(); };
    document.addEventListener("visibilitychange", leave);
    return () => { document.removeEventListener("visibilitychange", leave); flushRef.current(); };
  }, []);

  const write = (key: keyof ReflectionAnswers, label: string, placeholder?: string) => (
    <label className="ep-field">
      <span>{t(label)}</span>
      <textarea
        className="ep-input ep-autogrow" rows={2} maxLength={REFLECTION_FIELD_MAX}
        value={review.answers[key]} placeholder={placeholder && t(placeholder)}
        onChange={(e) => change({ ...review, answers: { ...review.answers, [key]: e.target.value } })}
        onBlur={flush}
      />
    </label>
  );

  return (
    <section className="ep-sec ep-form">
      <div className="ep-sec-head"><h2>{t("Comment c'était ?")}</h2></div>
      <div className="ep-moods" role="radiogroup" aria-label={t("Humeur de la semaine")}>
        {MOODS.map((m) => (
          <button key={m.value} type="button" role="radio" aria-checked={review.mood === m.value} aria-label={t(m.label)} onClick={() => change({ ...review, mood: review.mood === m.value ? null : m.value }, true)}>
            <Glyph value={m.emoji} />
          </button>
        ))}
      </div>
      {write("intention", "Une chose pour la semaine prochaine", "Ex. au lit avant minuit 5 soirs sur 7")}
      {more
        ? <>{write("victory", "Ma plus grosse victoire")}{write("blocker", "Ce qui a coincé")}</>
        : <button type="button" className="ep-write-more" onClick={() => setMore(true)}>{t("Écrire plus")}</button>}
    </section>
  );
}
