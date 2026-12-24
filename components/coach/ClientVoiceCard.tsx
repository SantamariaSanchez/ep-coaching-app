"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import { VOICE_SOURCE_LABELS, type VoiceTheme } from "@/lib/client-voice";
import { voiceThemeToNoteAction } from "@/app/actions/client-voice";

// « Ce que tes clientes te demandent » : les thèmes qui reviennent dans leurs
// check-ins, messages, candidatures et questions de la communauté, sans nom.
// Un tap garde un thème dans les notes. Même forme
// que « Ma semaine » (WeeklyLivedCard) : un bouton, une feuille.
export default function ClientVoiceCard({ themes, total, days, reasons = [] }: { themes: VoiceTheme[]; total: number; days: number; reasons?: { kind: string; text: string }[] }) {
  const t = useT();
  const router = useRouter();
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function toNote(id: string) {
    setError(null);
    start(async () => {
      const res = await voiceThemeToNoteAction(id);
      if (res.error) return setError(t(res.error));
      setDone((d) => ({ ...d, [id]: true }));
      router.refresh();
    });
  }

  if (themes.length === 0 && reasons.length === 0) {
    return <div className="ep-empty"><Pic name="question" size={120} /><strong>{t("Aucune question pour l'instant")}</strong></div>;
  }
  return (
    <>
      {error && <p role="alert" className="text-[14px] text-(--ep-bad)">{error}</p>}
      {themes.map((theme) => (
        <section key={theme.id} className="ep-sec">
          <div className="ep-sec-head">
            <h2>{t(theme.label)}</h2>
            <button type="button" disabled={pending || done[theme.id]} onClick={() => toNote(theme.id)} className="ep-pill-btn">{done[theme.id] ? t("Noté") : t("Noter")}</button>
          </div>
          <ul className="ep-group">
            {theme.examples.map((e, i) => <li key={i} className="ep-group-row"><span className="ep-group-text"><strong style={{ fontWeight: 450 }}>« {e.text} »</strong><small>{t(VOICE_SOURCE_LABELS[e.source])}</small></span></li>)}
          </ul>
        </section>
      ))}
      {reasons.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Pourquoi elles t'ont choisi")}</h2></div>
          <ul className="ep-group">
            {reasons.map((r, i) => <li key={i} className="ep-group-row"><span className="ep-group-text"><strong style={{ fontWeight: 450 }}>« {r.text} »</strong><small>{t(r.kind)}</small></span></li>)}
          </ul>
        </section>
      )}
    </>
  );
}
