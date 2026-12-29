"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import type { GameProps } from "@/components/games/RestGames";
import { REFLEX_ROUNDS, reflexScore } from "@/lib/rest-games";

type Step = "pret" | "attend" | "allume" | "note" | "tot" | "fini";

/** 5 essais : ça s'allume, on touche. Le plus lent ne compte pas. */
export default function Reflex({ stopped, how, onScore, onPlay }: GameProps) {
  const t = useT();
  const [step, setStep] = useState<Step>("pret");
  const [times, setTimes] = useState<number[]>([]);
  const lit = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // L'heure de départ se prend quand l'écran a vraiment changé.
  useEffect(() => {
    if (step !== "allume") return;
    const id = requestAnimationFrame(() => { lit.current = performance.now(); });
    return () => cancelAnimationFrame(id);
  }, [step]);

  const wait = () => { lit.current = 0; setStep("attend"); clearTimeout(timer.current); timer.current = setTimeout(() => setStep("allume"), 900 + Math.random() * 2200); };
  function tap() {
    if (stopped) return;
    if (step === "pret" || step === "fini") { setTimes([]); onPlay(); wait(); return; }
    if (step === "note" || step === "tot") { wait(); return; }
    if (step === "attend") { clearTimeout(timer.current); navigator.vibrate?.([10, 40, 10]); setStep("tot"); return; }
    if (!lit.current) return;
    const next = [...times, Math.round(performance.now() - lit.current)];
    navigator.vibrate?.(10);
    setTimes(next);
    if (next.length < REFLEX_ROUNDS) { setStep("note"); return; }
    setStep("fini");
    onScore(reflexScore(next));
  }

  const last = times[times.length - 1];
  const big = step === "fini" ? reflexScore(times) : step === "note" ? last : null;
  return (
    <button type="button" className="ep-game-stage" data-lit={step === "allume" || undefined} aria-label={t("Toucher")} onPointerDown={(e) => { e.preventDefault(); tap(); }} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); tap(); } }}>
      <i className="ep-reflex" aria-hidden data-wait={step === "attend" || undefined} />
      {big !== null && <b key={times.length + step} className="ep-game-score" data-mid aria-live="polite">{big}<small> ms</small></b>}
      <span className="ep-game-say">{step === "pret" ? how : step === "tot" ? t("Trop tôt. Touche pour refaire.") : step === "fini" ? t("Touche pour rejouer") : step === "note" ? t("Touche pour la suite") : step === "attend" ? t("Attends") : ""}</span>
      {step !== "pret" && <span className="ep-game-dots" aria-hidden>{Array.from({ length: REFLEX_ROUNDS }, (_, i) => <i key={i} data-on={i < times.length || undefined} />)}</span>}
    </button>
  );
}
