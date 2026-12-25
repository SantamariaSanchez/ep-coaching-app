"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isBusyPage, isLivePage, watchWrites } from "@/lib/fresh-nav";

// Rend les changements d'onglet immédiats (voir lib/fresh-nav.ts) :
// les onglets se chargent en entier au repos, la page visée dès que le doigt
// touche son lien, et toute écriture vide la mémoire avant de naviguer.

// Après une écriture, on attend un vrai temps mort avant de recharger les
// onglets : cocher 5 aliments de suite ne les relit qu'une fois, pas 5.
// La page visée se charge de toute façon dès que le doigt touche son lien.
const AFTER_WRITE_MS = 6000;

export default function InstantNav({ tabs, daily, siblings }: { tabs: string[]; daily: string[]; siblings: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const path = useRef(pathname);
  const dirty = useRef(false);
  const seen = useRef(new Map<string, number>());
  const key = [...new Set([...tabs, ...daily, ...siblings.slice(0, 7)])].filter((h) => !isLivePage(h)).join("|");
  const warmKey = useRef(key);
  const warmTimer = useRef(0);

  useEffect(() => {
    let alive = true, inflight = 0, startedOn = "", settle = 0, hiddenAt = 0;

    const warm = (wait: number) => {
      window.clearTimeout(warmTimer.current);
      warmTimer.current = window.setTimeout(() => {
        const save = (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData;
        if (!alive || save || document.hidden) return;
        const hrefs = warmKey.current.split("|").filter((h) => h && h !== path.current);
        const next = (i: number) => {
          if (!alive || i >= hrefs.length) return;
          if (!dirty.current) router.prefetch(hrefs[i], { kind: "full" });
          warmTimer.current = window.setTimeout(() => next(i + 1), 220);
        };
        next(0);
      }, wait);
    };
    const purge = () => { dirty.current = false; router.refresh(); warm(AFTER_WRITE_MS); };

    const stop = watchWrites(({ type, purged }) => {
      if (type === "start") {
        if (!inflight++) startedOn = path.current;
        dirty.current = true;
        window.clearTimeout(settle);
        return;
      }
      inflight = Math.max(0, inflight - 1);
      if (inflight) return;
      if (purged) { dirty.current = false; warm(AFTER_WRITE_MS); return; }
      // On a changé de page pendant l'écriture : ce qui est affiché date d'avant.
      if (startedOn !== path.current) { purge(); return; }
      settle = window.setTimeout(() => {
        const el = document.activeElement;
        const typing = el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA)$/.test(el.tagName));
        if (dirty.current && !typing && !isBusyPage(path.current)) purge();
      }, 1800);
    });

    // Le doigt touche un lien : on prend de l'avance sur le tap.
    const onDown = (e: PointerEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.origin !== location.origin || !a.pathname.startsWith("/dashboard/")) return;
      if (a.pathname === location.pathname && a.search === location.search) return;
      if (dirty.current && !inflight) { dirty.current = false; window.clearTimeout(settle); router.refresh(); }
      else if (!dirty.current && !isLivePage(a.pathname)) router.prefetch(a.pathname + a.search, { kind: "full" });
    };
    // Appli rouverte après une pause : on relit.
    const onVisible = () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 120_000 && !isBusyPage(path.current)) purge();
      hiddenAt = 0;
    };
    const onWarm = () => warm(500);
    document.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("ep:warm", onWarm);
    warm(900);
    return () => {
      alive = false; stop();
      window.clearTimeout(settle); window.clearTimeout(warmTimer.current);
      document.removeEventListener("pointerdown", onDown, { capture: true });
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("ep:warm", onWarm);
    };
  }, [router]);

  useEffect(() => {
    warmKey.current = key;
    if (path.current === pathname) return;
    path.current = pathname;
    const last = seen.current.get(pathname) ?? 0;
    seen.current.set(pathname, Date.now());
    // Retour par le bouton du téléphone après une écriture, ou page vivante déjà vue.
    if (dirty.current || (isLivePage(pathname) && Date.now() - last < 180_000)) { dirty.current = false; router.refresh(); }
    window.dispatchEvent(new Event("ep:warm"));
  }, [pathname, key, router]);

  return null;
}
