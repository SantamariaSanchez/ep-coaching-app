"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import type { GameProps } from "@/components/games/RestGames";
import type { PicName } from "@/lib/pics";
import { nextPad } from "@/lib/rest-games";

const PICS: { pic: PicName; label: string }[] = [{ pic: "haltere", label: "Haltère" }, { pic: "gourde", label: "Gourde" }, { pic: "basket", label: "Basket" }, { pic: "kettlebell", label: "Kettlebell" }];

/** La suite s'allonge d'une touche à chaque tour réussi. */
export default function Memory({ stopped, how, onScore, onPlay }: GameProps) {
  const t = useT();
  const [state, setState] = useState<"pret" | "montre" | "toi" | "perdu">("pret");
  const [seq, setSeq] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const at = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, run: () => void) => { timers.current.push(setTimeout(run, ms)); };
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clear, []);

  function show(next: number[]) {
    clear();
    setSeq(next); setState("montre"); setLit(null);
    at.current = 0;
    const beat = Math.max(300, 620 - next.length * 28);
    next.forEach((pad, i) => { later(500 + i * beat, () => setLit(pad)); later(500 + i * beat + beat * 0.62, () => setLit(null)); });
    later(500 + next.length * beat, () => setState("toi"));
  }
  function start() { if (stopped) return; onPlay(); show([nextPad([])]); }
  function press(pad: number) {
    if (stopped || state !== "toi") return;
    if (seq[at.current] !== pad) {
      navigator.vibrate?.([12, 40, 24]);
      setState("perdu"); setLit(seq[at.current]);
      onScore(seq.length - 1);
      return;
    }
    navigator.vibrate?.(8);
    setLit(pad); clear(); later(150, () => setLit(null));
    if (++at.current === seq.length) { setState("montre"); later(420, () => show([...seq, nextPad(seq)])); }
  }

  const playing = state === "montre" || state === "toi";
  return (
    <div className="ep-game-stage" data-pads>
      <p className="ep-game-line" aria-live="polite">{state === "pret" ? how : state === "perdu" ? `${t("Suite de")} ${Math.max(0, seq.length - 1)}` : t(state === "toi" ? "À toi" : "Regarde")}</p>
      <div className="ep-pads">
        {PICS.map((p, i) => <button key={p.pic} type="button" aria-label={t(p.label)} data-lit={lit === i || undefined} data-miss={(state === "perdu" && lit === i) || undefined} disabled={!playing} onPointerDown={(e) => { e.preventDefault(); press(i); }} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); press(i); } }}><Pic name={p.pic} size={84} /></button>)}
      </div>
      {playing ? <b className="ep-pads-n" aria-hidden>{seq.length}</b> : <button type="button" className="ep-pill-btn ep-pads-go" onClick={start}>{t(state === "pret" ? "Jouer" : "Rejouer")}</button>}
    </div>
  );
}
