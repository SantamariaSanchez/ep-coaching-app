"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { safeAction } from "@/lib/safe-action";
import { markLessonComplete, unmarkLessonComplete } from "@/app/dashboard/client/formations/actions";

/** La vidéo, puis un seul bouton : terminée, et la suivante. */
export default function LessonPlayer({ youtubeId, lessonId, title, minutes, description, initialDone, next }: {
  youtubeId: string | null; lessonId: string; title: string; minutes: number; description: string | null; initialDone: boolean; next: string | null;
}) {
  const t = useT();
  const toast = useToast();
  const [done, setDone] = useState(initialDone);

  async function put(on: boolean) {
    setDone(on);
    const r: { error?: string } = await safeAction(() => (on ? markLessonComplete(lessonId) : unmarkLessonComplete(lessonId)));
    if (r.error) { setDone(!on); toast(t(r.error), { error: true }); }
  }

  return (
    <>
      <div className="ep-video">
        {youtubeId
          ? <iframe src={`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&modestbranding=1&playsinline=1&color=white`} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
          : <p>{t("Cette vidéo arrive bientôt")}</p>}
      </div>
      <h1 className="ep-page-title" style={{ marginTop: 8 }}>{title}</h1>
      <p className="ep-form-hint" style={{ whiteSpace: "pre-line" }}>{description || `${minutes} ${t("min")}`}</p>
      {youtubeId && !done && <button type="button" className="ep-btn-primary" style={{ marginTop: 8 }} onClick={() => void put(true)}>{t("J'ai terminé")}</button>}
      {youtubeId && done && next && <Link href={next} className="ep-btn-primary" style={{ marginTop: 8, textDecoration: "none" }}>{t("Vidéo suivante")}</Link>}
      {youtubeId && done && <button type="button" className="ep-btn-secondary" aria-pressed onClick={() => void put(false)}><Check size={18} aria-hidden /> {t("Terminée")}</button>}
    </>
  );
}
