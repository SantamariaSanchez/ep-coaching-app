"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Sun, Moon as MoonIcon, UtensilsCrossed, X } from "lucide-react";

// REFONTE COMPLÈTE 2026-08-19 (retour direct, après DEUX correctifs
// distincts qui n'ont pas suffi — remontage stable puis sessionStorage —
// et le bilan continuait de "revenir à chaque action" : "corrige ou rend
// le pas obligatoire mais apparaît qu'une seule fois et pas à chaque fois
// que je change d'onglet"). Les deux correctifs précédents partaient du
// principe que le bug venait d'une resynchronisation intempestive de
// l'état — principe qui s'est révélé faux (ou en tout cas insuffisant) en
// conditions réelles malgré deux angles de correction indépendants.
//
// Plutôt que de continuer à chercher un troisième mécanisme de
// resynchronisation caché, ce composant change complètement de modèle
// pour rendre la classe de bug elle-même impossible :
//   - Ce n'est plus un OVERLAY BLOQUANT plein écran (fond flouté,
//     pointer-events bloqués sur le reste de l'appli). C'est une carte de
//     rappel compacte, non bloquante, qui laisse l'appli parfaitement
//     utilisable en dessous.
//   - Il n'y a PLUS AUCUN mécanisme de revérification automatique (plus
//     de re-fetch au changement de route, plus d'événement, plus de
//     minuteur périodique) : plus rien ne peut la faire réapparaître
//     "à chaque action" ou "à chaque changement d'onglet", puisque plus
//     rien ne la réévalue après le premier rendu. Le prochain calcul
//     serveur (lib/daily-gate.ts) n'a lieu qu'au prochain chargement de
//     page complet.
//   - Une fois fermée (croix, ou clic sur le lien pour aller faire le
//     bilan), elle ne réapparaît plus du tout pour cette raison précise
//     tant que la date ne change pas — mémorisé en sessionStorage, donc
//     "apparaît qu'une seule fois" au sens strict, y compris si le
//     composant redémarre pour une raison quelconque.
// Le bilan complet (toutes les cartes, jamais gating) reste accessible à
// tout moment via /dashboard/client/bilan ou /dashboard/coach/moi/bilan
// (voir bilanHref) — cette carte n'est qu'un rappel, plus un verrou.
//
// Retour direct 2026-09-17 ("c'est bien une seule fois mais après enlève-le,
// c'est chiant de mettre la croix à chaque fois") : la clé de fermeture
// incluait la date (`ep-gate-dismissed-${today}-${reason}`) en sessionStorage,
// donc la carte revenait chaque nouveau jour (et même chaque nouvel onglet,
// sessionStorage ne survit pas à la fermeture de l'onglet) réclamer une
// nouvelle croix. Fermeture désormais définitive par type de rappel
// (morning/meal/evening), sans date, en localStorage : une fois fermée une
// fois, elle ne revient plus jamais pour cette raison précise.

export type GateReason = "morning" | "meal" | "evening";
export interface PendingMeal {
  slot: string;
  label: string;
}

const REASON_META: Record<GateReason, { icon: typeof Sun; title: string; subtitle: string }> = {
  morning: {
    icon: Sun,
    title: "Bilan du matin à faire",
    subtitle: "Poids et sommeil, quand tu as deux minutes.",
  },
  meal: {
    icon: UtensilsCrossed,
    title: "Un repas t'attend",
    subtitle: "Un créneau du plan est passé, logue-le quand tu peux.",
  },
  evening: {
    icon: MoonIcon,
    title: "Bilan du soir à faire",
    subtitle: "Pas, digestion, stress, faim : le point avant de dormir.",
  },
};

export default function DailyGateOverlay({
  initialActive,
  initialPendingMeal,
  mealBaseHref,
  bilanHref,
}: {
  initialActive: GateReason | null;
  initialPendingMeal?: PendingMeal;
  mealBaseHref: string;
  bilanHref: string;
}) {
  const t = useT();
  const pathname = usePathname();

  // Clé par raison seule (plus de date) : une fermeture est définitive pour
  // ce type de rappel, voir commentaire plus haut.
  const storageKey = initialActive ? `ep-gate-dismissed-${initialActive}` : null;
  const [dismissed, setDismissed] = useState(() => {
    if (!storageKey || typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(storageKey) === "1";
    } catch {
      return false;
    }
  });

  // Balayer la notification (côté ou bas) la ferme, comme sur iPhone.
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; at: number; vx: number; vy: number; on: boolean } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    drag.current = { x: t.clientX, y: t.clientY, dx: 0, dy: 0, at: performance.now(), vx: 0, vy: 0, on: false };
    if (cardRef.current) cardRef.current.style.transition = "none";
  }
  function onTouchMove(e: React.TouchEvent) {
    const d = drag.current, el = cardRef.current;
    if (!d || !el) return;
    const t = e.touches[0];
    const dx = t.clientX - d.x, dy = Math.max(0, t.clientY - d.y);
    const now = performance.now(), ms = Math.max(1, now - d.at);
    // Vitesse lissée du doigt (px/ms) : c'est elle qui dit si le geste est lancé.
    d.vx = d.vx * 0.4 + ((dx - d.dx) / ms) * 0.6;
    d.vy = d.vy * 0.4 + ((dy - d.dy) / ms) * 0.6;
    d.dx = dx; d.dy = dy; d.at = now;
    if (!d.on && Math.max(Math.abs(d.dx), d.dy) > 8) d.on = true;
    if (!d.on) return;
    const out = Math.max(Math.abs(d.dx) / 160, d.dy / 90);
    el.style.transform = `translate3d(${d.dx}px, ${d.dy}px, 0)`;
    el.style.opacity = String(Math.max(0.2, 1 - out * 0.6));
  }
  function onTouchEnd() {
    const d = drag.current, el = cardRef.current;
    drag.current = null;
    if (!d || !el || !d.on) return;
    // Un geste sec suffit, même court : on regarde la vitesse autant que la distance.
    // Un doigt arrêté depuis 80 ms avant de lâcher n'est plus un élan.
    const live = performance.now() - d.at < 80;
    const side = Math.abs(d.dx) > 90 || (live && Math.abs(d.dx) > 24 && Math.abs(d.vx) > 0.35 && Math.sign(d.vx) === Math.sign(d.dx));
    const gone = side || d.dy > 48 || (live && d.dy > 16 && d.vy > 0.35);
    el.style.transition = "transform 220ms cubic-bezier(0.22,1,0.36,1), opacity 220ms";
    if (gone) {
      const x = side ? Math.sign(d.dx) * window.innerWidth : d.dx;
      el.style.transform = `translate3d(${x}px, ${side ? d.dy : 140}px, 0)`;
      el.style.opacity = "0";
      navigator.vibrate?.(6);
      window.setTimeout(dismiss, 200);
    } else {
      el.style.transform = "";
      el.style.opacity = "";
    }
  }

  function dismiss() {
    setDismissed(true);
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // Stockage indisponible (navigation privée, quota) : reste fermé
      // pour cette session React, c'est le principal qui compte.
    }
  }

  if (!initialActive || dismissed) return null;
  // Déjà sur la page de destination : pas besoin de le rappeler par-dessus.
  // Pendant une séance, rien ne s'interpose : l'écran est à l'entraînement.
  if (pathname.includes("/logbook/session/")) return null;
  // L'accueil propose déjà le bilan et le repas à cocher.
  if (pathname === "/dashboard/client" || pathname === "/dashboard/coach") return null;
  if (initialActive === "meal" && pathname === mealBaseHref) return null;
  if ((initialActive === "morning" || initialActive === "evening") && pathname === bilanHref) return null;

  const meta = REASON_META[initialActive];
  const Icon = meta.icon;
  const href =
    initialActive === "meal" && initialPendingMeal
      ? `${mealBaseHref}?meal=${initialPendingMeal.slot}`
      : bilanHref;
  const subtitle =
    initialActive === "meal" && initialPendingMeal
      ? `C'est passé l'heure du ${initialPendingMeal.label}, logue-le quand tu peux.`
      : meta.subtitle;

  return (
    <div
      style={{
        position: "fixed",
        left: 16,
        right: 16,
        // Au-dessus de la barre d'onglets mobile (72 px + zone de sécurité),
        // jamais par-dessus : elle bloquait les taps sur les onglets.
        zIndex: 35,
        maxWidth: 420,
        margin: "0 auto",
      }}
      className="bottom-[calc(84px+env(safe-area-inset-bottom))] md:bottom-4"
      data-no-swipe
    >
      {/* Rappel compact sur une ligne, façon notification iOS : icône, texte,
          action, fermer. Assez discret pour ne pas masquer l'écran. */}
      <div
        ref={cardRef}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{
        touchAction: "none",
        display: "flex", alignItems: "center", gap: 12, padding: "10px 8px 10px 12px",
        background: "var(--ep-s3)", borderRadius: 18,
        border: "1px solid rgba(var(--ep-ink-rgb),0.08)",
        boxShadow: "0 12px 32px rgba(var(--ep-shade-rgb),0.45)",
      }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10, flexShrink: 0,
          background: "rgba(var(--ep-ink-rgb),0.08)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <Icon size={18} style={{ color: "var(--ep-strong)" }} strokeWidth={1.8} />
        </div>
        <a href={href} onClick={dismiss} style={{ flex: 1, minWidth: 0, textDecoration: "none" }}>
          <p style={{ fontSize: 14, fontWeight: 600, color: "var(--ep-strong)", margin: 0, letterSpacing: "-0.01em" }}>{meta.title}</p>
          <p style={{ fontSize: 12.5, color: "var(--ep-muted)", margin: "1px 0 0", lineHeight: 1.35, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {subtitle}
          </p>
        </a>
        <a
          href={href}
          onClick={dismiss}
          style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", height: 34, padding: "0 14px", borderRadius: 999, background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontSize: 13.5, fontWeight: 700, textDecoration: "none" }}
        >
          {t("Y aller")}
        </a>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("Fermer")}
          title={t("Fermer")}
          style={{
            flexShrink: 0, width: 36, height: 44,
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "none", border: "none",
            color: "var(--ep-muted)", cursor: "pointer",
          }}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
