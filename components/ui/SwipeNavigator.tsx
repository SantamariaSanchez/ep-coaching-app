"use client";

// Glisser le doigt à gauche ou à droite change d'onglet (voir lib/swipe-nav.ts
// pour l'ordre et les seuils). Pendant le geste, la page suit le doigt et le
// nom de la destination apparaît sur le bord, précédé du losange EP : on sait
// où on va avant de lâcher. Un geste vertical reste un simple défilement.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { dragOffset, lockAxis, shouldCommit, swipeTarget, SWIPE, type SwipeContext, type SwipeItem, type GestureAxis } from "@/lib/swipe-nav";

const SKIP_SELECTOR =
  "input, textarea, select, button[role=slider], [role=slider], [contenteditable=true], [data-no-swipe], canvas, video, audio, iframe";

/** Le doigt part-il d'une zone qui gère déjà son propre glissé horizontal ? */
function startsInOwnGesture(target: EventTarget | null, root: HTMLElement): boolean {
  let el = target instanceof Element ? target : null;
  if (el?.closest(SKIP_SELECTOR)) return true;
  while (el && el !== root) {
    if (el instanceof HTMLElement) {
      const cs = getComputedStyle(el);
      if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 2) return true;
      if (cs.touchAction === "none" || cs.touchAction.startsWith("pan-x")) return true;
    }
    el = el.parentElement;
  }
  return false;
}

/** Une fenêtre modale ou un tiroir est-il ouvert par-dessus la page ? */
function overlayOpen(): boolean {
  return (
    document.body.style.overflow === "hidden" ||
    !!document.querySelector('[role="dialog"][aria-modal="true"], [data-sheet-open="true"]')
  );
}

// Styles en ligne : la pastille ne dépend d'aucune feuille CSS.
const HINT_STYLE: CSSProperties = {
  position: "fixed", top: "50%", zIndex: 60, pointerEvents: "none",
  display: "inline-flex", alignItems: "center", gap: 8,
  padding: "10px 14px", borderRadius: 999,
  background: "rgba(var(--ep-s1-rgb), 0.92)",
  border: "1px solid rgba(var(--ep-accent-rgb), 0.35)",
  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.35)",
  WebkitBackdropFilter: "blur(12px)", backdropFilter: "blur(12px)",
  color: "var(--ep-strong)", fontSize: 13, fontWeight: 700, letterSpacing: "-0.01em",
  whiteSpace: "nowrap",
};

const DIAMOND: CSSProperties = {
  display: "inline-block", width: 7, height: 7, borderRadius: 1.5, transform: "rotate(45deg)",
  background: "var(--ep-accent)", boxShadow: "0 0 10px rgba(var(--ep-accent-rgb), 0.55)",
};

export default function SwipeNavigator({
  enabled,
  ctx,
  children,
}: {
  enabled: boolean;
  ctx: SwipeContext;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const wrapRef = useRef<HTMLDivElement>(null);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const enter = useRef<1 | -1 | 0>(0);
  const [hint, setHint] = useState<{ item: SwipeItem; dir: 1 | -1; p: number } | null>(null);

  // Arrivée sur la nouvelle page : elle glisse depuis le côté du geste.
  useEffect(() => {
    const el = wrapRef.current;
    const dir = enter.current;
    enter.current = 0;
    setHint(null);
    if (!el || !dir) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.style.transition = "none";
    el.style.transform = "";
    el.style.opacity = "";
    if (reduce) return;
    el.animate(
      [
        { transform: `translate3d(${dir * 48}px,0,0)`, opacity: 0.35 },
        { transform: "translate3d(0,0,0)", opacity: 1 },
      ],
      { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  }, [pathname]);

  useEffect(() => {
    const root = wrapRef.current;
    if (!root || !enabled) return;
    let x0 = 0, y0 = 0, t0 = 0, axis: GestureAxis = "none", active = false;
    let target: SwipeItem | null = null, dir: 1 | -1 = 1, lastDx = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const reset = (animate: boolean) => {
      root.style.transition = animate ? "transform 260ms cubic-bezier(0.22,1,0.36,1), opacity 260ms" : "none";
      root.style.transform = "";
      root.style.opacity = "";
      setHint(null);
    };

    const onStart = (e: TouchEvent) => {
      active = false;
      if (e.touches.length !== 1 || overlayOpen()) return;
      const t = e.touches[0];
      const w = window.innerWidth;
      if (t.clientX < SWIPE.edge || t.clientX > w - SWIPE.edge) return;
      if (startsInOwnGesture(e.target, root)) return;
      x0 = t.clientX; y0 = t.clientY; t0 = performance.now();
      axis = "none"; active = true; target = null; lastDx = 0;
      root.style.transition = "none";
    };

    const onMove = (e: TouchEvent) => {
      if (!active) return;
      const t = e.touches[0];
      const dx = t.clientX - x0, dy = t.clientY - y0;
      if (axis === "none") {
        axis = lockAxis(dx, dy);
        if (axis === "y") { active = false; return; }
        if (axis === "none") return;
      }
      if (e.cancelable) e.preventDefault();
      lastDx = dx;
      dir = dx < 0 ? 1 : -1;
      target = swipeTarget(ctxRef.current, dir);
      const off = dragOffset(dx, !!target);
      if (!reduce) {
        root.style.transform = `translate3d(${off}px,0,0)`;
        root.style.opacity = String(1 - Math.min(Math.abs(off) / 110, 1) * 0.25);
      }
      const p = target ? Math.min(Math.abs(dx) / SWIPE.commit, 1) : 0;
      setHint(target ? { item: target, dir, p } : null);
    };

    const onEnd = () => {
      if (!active || axis !== "x") { active = false; return; }
      active = false;
      if (target && shouldCommit(lastDx, performance.now() - t0)) {
        navigator.vibrate?.(8);
        enter.current = dir;
        if (!reduce) {
          root.style.transition = "transform 160ms ease-in, opacity 160ms ease-in";
          root.style.transform = `translate3d(${-dir * 90}px,0,0)`;
          root.style.opacity = "0.2";
        }
        router.push(target.href);
        // Si la navigation n'aboutit pas (même page, erreur), on remet tout.
        window.setTimeout(() => { if (enter.current) { enter.current = 0; reset(true); } }, 2500);
        return;
      }
      reset(true);
    };

    root.addEventListener("touchstart", onStart, { passive: true });
    root.addEventListener("touchmove", onMove, { passive: false });
    root.addEventListener("touchend", onEnd, { passive: true });
    root.addEventListener("touchcancel", () => { active = false; reset(true); }, { passive: true });
    return () => {
      root.removeEventListener("touchstart", onStart);
      root.removeEventListener("touchmove", onMove);
      root.removeEventListener("touchend", onEnd);
    };
  }, [enabled, router]);

  return (
    <>
      <div ref={wrapRef} // Pas de will-change : il ferait des éléments position:fixed de la page
        // (fenêtres, rappels) des enfants de ce bloc et les décalerait.
        style={{ touchAction: enabled ? "pan-y pinch-zoom" : undefined }}>
        {children}
      </div>
      {hint && (
        <div
          aria-hidden
          className="ep-swipe-hint"
          data-side={hint.dir === 1 ? "right" : "left"}
          style={{
            ...HINT_STYLE,
            ...(hint.dir === 1 ? { right: 12 } : { left: 12 }),
            opacity: 0.25 + hint.p * 0.75,
            transform: `translateY(-50%) scale(${0.92 + hint.p * 0.08})`,
          }}
        >
          {hint.dir === -1 && <span style={DIAMOND} />}
          <span>{hint.item.label}</span>
          {hint.dir === 1 && <span style={DIAMOND} />}
        </div>
      )}
    </>
  );
}
