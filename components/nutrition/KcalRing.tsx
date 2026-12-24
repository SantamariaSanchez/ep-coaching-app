"use client";

import { useEffect, useId, useState } from "react";

const R = 54, LEN = 2 * Math.PI * R;

/** Compte jusqu'à la valeur, une fois, en 700 ms. */
function useCountUp(value: number): number {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 700);
      setShown(value * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); setShown(value); };
  }, [value]);
  return shown;
}

// L'anneau du jour : mangé en plein, prévu en pâle, le reste au centre.
export default function KcalRing({ eaten, toCome, target, label, format }: { eaten: number; toCome: number; target: number; label: string; format: (n: number) => string }) {
  const id = useId();
  const [drawn, setDrawn] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setDrawn(true)); return () => cancelAnimationFrame(r); }, []);
  const over = eaten > target * 1.05;
  const n = useCountUp(Math.abs(target - eaten));
  const a = drawn ? Math.min(eaten / target, 1) : 0;
  const b = drawn ? Math.min((eaten + toCome) / target, 1) : 0;
  return (
    <div className="ep-kring" data-over={over || undefined}>
      <svg viewBox="0 0 128 128" aria-hidden>
        <defs>
          <linearGradient id={id} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="color-mix(in srgb, var(--ep-accent) 60%, #fff)" />
            <stop offset="1" stopColor="color-mix(in srgb, var(--ep-accent) 82%, #b8405c)" />
          </linearGradient>
        </defs>
        <g fill="none" strokeWidth="11" strokeLinecap="round" transform="rotate(-90 64 64)">
          <circle cx="64" cy="64" r={R} stroke="var(--ep-field)" />
          {b > 0 && <circle cx="64" cy="64" r={R} stroke="var(--ep-accent)" opacity="0.24" strokeDasharray={LEN} strokeDashoffset={LEN * (1 - b)} />}
          {a > 0 && <circle cx="64" cy="64" r={R} stroke={over ? "var(--ep-warn)" : `url(#${id})`} strokeDasharray={LEN} strokeDashoffset={LEN * (1 - a)} />}
        </g>
      </svg>
      <p><strong>{format(n)}</strong><small>{label}</small></p>
    </div>
  );
}
