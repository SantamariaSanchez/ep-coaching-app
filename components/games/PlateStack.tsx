"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import type { GameProps } from "@/components/games/RestGames";
import { FIRST_PLATE, dropPlate, platePosition, regrow, type Plate } from "@/lib/rest-games";

const ROW = 26; // hauteur d'un disque
interface Bit { x: number; w: number; y: number; vy: number; vx: number; a: number; hue: number }

/** Empiler des disques : on touche, le disque tombe, ce qui dépasse se perd. */
export default function PlateStack({ stopped, how, onScore, onPlay }: GameProps) {
  const t = useT();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [state, setState] = useState<"pret" | "joue" | "perdu">("pret");
  const g = useRef({ on: false, stack: [FIRST_PLATE] as Plate[], since: 0, streak: 0, cam: 0, bits: [] as Bit[], flash: 0 });

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const css = getComputedStyle(el);
    const accent = css.getPropertyValue("--ep-accent").trim() || "#e0457b", ink = css.getPropertyValue("--ep-strong").trim() || "#fff";
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const fit = () => { el.width = el.clientWidth * dpr; el.height = el.clientHeight * dpr; };
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    let frame = 0, before = performance.now();

    const plate = (x: number, y: number, w: number, n: number, k: number) => {
      const px = x * k, pw = Math.max(2, w * k), r = Math.min(9, pw / 2);
      ctx.fillStyle = `color-mix(in oklab, ${accent} ${92 - ((n * 7) % 56)}%, ${n % 2 ? ink : "#fff"})`;
      ctx.beginPath(); ctx.roundRect(px, y, pw, ROW - 3, r); ctx.fill();
      if (pw > 34) { ctx.fillStyle = "rgba(255,255,255,0.26)"; ctx.beginPath(); ctx.roundRect(px + 9, y + 4, pw - 18, 3, 2); ctx.fill(); }
    };
    const draw = (at: number) => {
      const dt = Math.min(0.05, (at - before) / 1000); before = at;
      const s = g.current, W = el.clientWidth, H = el.clientHeight, k = W / 100;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // La caméra monte doucement avec la pile.
      const want = Math.max(0, (s.stack.length + 3) * ROW - H * 0.72);
      s.cam += (want - s.cam) * Math.min(1, dt * 7);
      const yOf = (n: number) => H - 16 - (n + 1) * ROW + s.cam;
      ctx.fillStyle = `color-mix(in srgb, ${ink} 14%, transparent)`;
      ctx.beginPath(); ctx.roundRect(W * 0.12, H - 14 + s.cam, W * 0.76, 5, 3); ctx.fill();
      s.stack.forEach((p, n) => { const y = yOf(n); if (y < H + ROW && y > -ROW) plate(p.x, y, p.w, n, k); });
      if (s.flash > 0) {
        s.flash = Math.max(0, s.flash - dt * 2.6);
        const p = s.stack[s.stack.length - 1], grow = (1 - s.flash) * 9;
        ctx.strokeStyle = `color-mix(in srgb, ${ink} ${Math.round(s.flash * 90)}%, transparent)`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(p.x * k - grow, yOf(s.stack.length - 1) - grow, p.w * k + grow * 2, ROW - 3 + grow * 2, 12); ctx.stroke();
      }
      for (const b of s.bits) { b.vy += 900 * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.a = Math.max(0, b.a - dt * 1.3); ctx.globalAlpha = b.a; plate(b.x, b.y, b.w, b.hue, k); ctx.globalAlpha = 1; }
      s.bits = s.bits.filter((b) => b.a > 0);
      if (s.on) { const top = s.stack[s.stack.length - 1]; plate(platePosition(top.w, (at - s.since) / 1000, s.stack.length), yOf(s.stack.length), top.w, s.stack.length, k); }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); seen.disconnect(); };
  }, []);

  function tap() {
    if (stopped) return;
    const s = g.current, H = canvas.current?.clientHeight ?? 0, now = performance.now();
    if (!s.on) {
      // Un doigt qui tape encore après avoir perdu ne relance pas tout de suite.
      if (state === "perdu" && now - s.since < 450) return;
      g.current = { ...s, on: true, stack: [FIRST_PLATE], since: now, streak: 0, bits: [], flash: 0 };
      setScore(0); setState("joue"); onPlay();
      return;
    }
    const n = s.stack.length, prev = s.stack[n - 1], x = platePosition(prev.w, (now - s.since) / 1000, n), y = H - 16 - (n + 1) * ROW + s.cam;
    const hit = dropPlate(prev, x);
    if (!hit) {
      s.bits.push({ x, w: prev.w, y, vy: 0, vx: x > prev.x ? 14 : -14, a: 1, hue: n });
      s.on = false; s.since = now;
      navigator.vibrate?.([12, 40, 24]);
      setState("perdu"); onScore(n - 1);
      return;
    }
    if (hit.perfect) { s.streak++; s.flash = 1; navigator.vibrate?.(16); }
    else {
      s.streak = 0; navigator.vibrate?.(6);
      const lost = prev.w - hit.plate.w;
      s.bits.push({ x: x < prev.x ? x : hit.plate.x + hit.plate.w, w: lost, y, vy: 0, vx: x < prev.x ? -10 : 10, a: 1, hue: n });
    }
    s.stack.push(regrow(hit.plate, s.streak));
    s.since = now;
    setScore(n);
  }

  return (
    <button type="button" className="ep-game-stage" aria-label={t(state === "joue" ? "Poser le disque" : "Jouer")} onPointerDown={(e) => { e.preventDefault(); tap(); }} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); tap(); } }}>
      <canvas ref={canvas} aria-hidden />
      {state !== "pret" && <b key={score} className="ep-game-score" aria-live="polite">{score}</b>}
      {state !== "joue" && <span className="ep-game-say">{state === "pret" ? how : t("Touche pour rejouer")}</span>}
    </button>
  );
}
