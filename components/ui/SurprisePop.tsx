"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import { SURPRISE_EVENT, type SurpriseFound } from "@/lib/find-surprise";
import { surpriseOf } from "@/lib/surprises";

const SHOW_MS = 4200;

/** Une surprise vient d'être trouvée : une carte descend du haut, puis s'en va. */
export default function SurprisePop() {
  const t = useT();
  const [now, setNow] = useState<SurpriseFound | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      setNow((e as CustomEvent<SurpriseFound>).detail);
      navigator.vibrate?.([10, 60, 18]);
      clearTimeout(timer);
      timer = setTimeout(() => setNow(null), SHOW_MS);
    };
    window.addEventListener(SURPRISE_EVENT, on);
    return () => { window.removeEventListener(SURPRISE_EVENT, on); clearTimeout(timer); };
  }, []);
  const s = now && surpriseOf(now.id);
  if (!s) return null;
  return createPortal(
    <button key={s.id} type="button" role="status" className="ep-surprise ep-glass" style={{ animationDuration: `${SHOW_MS}ms` }} onClick={() => setNow(null)}>
      <span className="ep-surprise-pic">
        <Pic name={s.pic} size={52} bare />
        {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--a": `${i * 36}deg` } as React.CSSProperties} aria-hidden />)}
      </span>
      <span className="ep-surprise-text"><small>{t("Surprise")} {now.found}/{now.total}</small><strong>{t(s.label)}</strong></span>
      <b>+{s.points}</b>
    </button>,
    document.body
  );
}
