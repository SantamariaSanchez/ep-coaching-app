"use client";

import { useRef, useState } from "react";
import { EPLogo } from "@/components/ui/EPLogo";
import { MyFace } from "@/components/ui/MyAvatar";
import { findSurprise } from "@/lib/find-surprise";

const TAPS = 5;

/** Ma photo dans le profil. 5 touches d'affilée : elle se lance comme une pièce. */
export default function CoinFace() {
  const taps = useRef<number[]>([]);
  const [flip, setFlip] = useState<{ n: number; logo: boolean } | null>(null);
  function tap() {
    const now = Date.now();
    taps.current = [...taps.current.filter((x) => now - x < 1600), now];
    if (taps.current.length < TAPS) return;
    taps.current = [];
    navigator.vibrate?.([8, 30, 8, 30, 14]);
    setFlip((f) => ({ n: (f?.n ?? 0) + 1, logo: Math.random() < 0.5 }));
    findSurprise("photo");
  }
  return (
    <span className="ep-coin" onClick={tap}>
      <span key={flip?.n ?? 0} className="ep-coin-in" data-flip={flip ? (flip.logo ? "logo" : "face") : undefined} onAnimationEnd={(e) => { if (e.target === e.currentTarget && flip?.logo) setTimeout(() => setFlip(null), 1400); }}>
        <MyFace />
        <span className="ep-avatar ep-me ep-coin-back" aria-hidden><EPLogo size="sm" showCoaching={false} /></span>
      </span>
    </span>
  );
}
