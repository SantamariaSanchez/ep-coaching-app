"use client";

import { useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { myPathAction } from "@/app/actions/surprises";
import { findSurprise } from "@/lib/find-surprise";

const HOLD_MS = 520;

/** La date de l'accueil. En restant appuyé dessus, elle dit le chemin fait. */
export default function HomeDay({ date }: { date: string }) {
  const t = useT();
  const [path, setPath] = useState<{ days: number; sessions: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(timer.current);
  const reveal = () => {
    navigator.vibrate?.(12);
    void myPathAction().then((p) => {
      if (!p) return;
      setPath(p);
      findSurprise("chemin");
      setTimeout(() => setPath(null), 5000);
    }).catch(() => {});
  };
  return (
    <h1 className="ep-home-day" data-hold="" onPointerDown={() => { stop(); timer.current = setTimeout(reveal, HOLD_MS); }} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()}>
      {path
        ? <span key="chemin" className="ep-flip">{path.sessions > 0 ? t("Jour {d}, {n} séances", { d: path.days, n: path.sessions }) : t("Jour {d}", { d: path.days })}</span>
        : <span key="date">{date}</span>}
    </h1>
  );
}
