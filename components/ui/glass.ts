"use client";

import { useEffect, type RefObject } from "react";

// Le verre de l'appli (24/12/2026). Partout : flou et reflet (globals.css,
// .ep-glass). En plus, sur Chrome et l'appli Android, les bords courbent
// vraiment l'image qui passe derrière, comme une lentille : une carte de
// déplacement calculée à la taille exacte de l'élément.
// Safari et Firefox ignorent url() dans backdrop-filter : ils gardent le flou.

const NS = "http://www.w3.org/2000/svg";
let seq = 0;

function canBend(): boolean {
  if (typeof navigator === "undefined" || !/Chrom(e|ium)\//.test(navigator.userAgent)) return false;
  if (matchMedia("(prefers-reduced-transparency: reduce)").matches) return false;
  // Petits téléphones : le flou suffit, la fluidité passe avant.
  return (navigator.hardwareConcurrency ?? 4) >= 4;
}

/** Rouge = décalage horizontal, vert = vertical, 128 = rien. */
function lensMap(w: number, h: number, r: number, bezel: number): string {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Distance au bord du rectangle arrondi, et direction vers l'extérieur.
      const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
      const len = Math.hypot(ox, oy);
      const inside = r - len - Math.min(Math.max(qx, qy), 0);
      const nx = len > 0 ? (ox / len) * Math.sign(px) : qx > qy ? Math.sign(px) : 0;
      const ny = len > 0 ? (oy / len) * Math.sign(py) : qx > qy ? 0 : Math.sign(py);
      const t = Math.min(Math.max(1 - inside / bezel, 0), 1);
      const bend = 1 - Math.sqrt(1 - t * t); // profil d'un bord de verre arrondi
      const i = (y * w + x) * 4;
      img.data[i] = 128 - nx * bend * 127;
      img.data[i + 1] = 128 - ny * bend * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

export function useGlassLens(ref: RefObject<HTMLElement | null>, { bezel = 20, strength = 46, blur = 5 } = {}) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !canBend()) return;
    const id = `ep-lens-${++seq}`;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("style", "position:absolute;width:0;height:0;pointer-events:none");
    document.body.appendChild(svg);
    let last = "";
    const draw = () => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if (!w || !h || `${w}x${h}` === last) return;
      last = `${w}x${h}`;
      const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
      const map = lensMap(w, h, Math.max(r, 1), Math.min(bezel, h / 2));
      if (!map) return;
      svg.innerHTML = `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${map}" x="0" y="0" width="${w}" height="${h}" result="m" preserveAspectRatio="none"/><feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/><feDisplacementMap in="b" in2="m" scale="${strength}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
      el.style.setProperty("backdrop-filter", `url(#${id}) saturate(1.7) brightness(1.06)`);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => { ro.disconnect(); svg.remove(); el.style.removeProperty("backdrop-filter"); };
  }, [ref, bezel, strength, blur]);
}

/** Referme une fiche en la tirant vers le bas, comme sur iPhone. */
export function useDragToClose(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !matchMedia("(max-width: 767px)").matches) return;
    let y0 = 0, x0 = 0, dy = 0, t0 = 0, state: "idle" | "wait" | "drag" = "idle";
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) { state = "idle"; return; }
      const target = e.target as HTMLElement;
      // Un contenu déjà défilé, un champ ou un curseur gardent leur geste.
      for (let n: HTMLElement | null = target; n && n !== el; n = n.parentElement) if (n.scrollTop > 0) return;
      if (target.closest("input, textarea, [contenteditable], video, canvas, [data-no-drag]")) return;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = e.timeStamp; state = "wait";
    };
    const move = (e: TouchEvent) => {
      if (state === "idle") return;
      dy = e.touches[0].clientY - y0;
      if (state === "wait") {
        if (Math.abs(e.touches[0].clientX - x0) > 10 || dy < -6) { state = "idle"; return; }
        if (dy < 8) return;
        state = "drag";
        el.style.transition = "none"; el.style.animation = "none";
      }
      if (e.cancelable) e.preventDefault();
      const d = Math.max(0, dy);
      el.style.transform = `translateY(${d}px)`;
      el.parentElement?.style.setProperty("--ep-scrim", String(Math.max(0.15, 1 - d / 600)));
    };
    const end = (e: TouchEvent) => {
      if (state !== "drag") { state = "idle"; return; }
      state = "idle";
      const fast = dy / Math.max(1, e.timeStamp - t0) > 0.6;
      el.style.transition = "transform 0.32s cubic-bezier(0.32, 0.72, 0, 1)";
      if (dy > 130 || fast) {
        el.style.transform = "translateY(105%)";
        el.parentElement?.style.setProperty("--ep-scrim", "0");
        setTimeout(onClose, 210);
      } else {
        el.style.transform = "none";
        el.parentElement?.style.setProperty("--ep-scrim", "1");
      }
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, [ref, onClose]);
}
