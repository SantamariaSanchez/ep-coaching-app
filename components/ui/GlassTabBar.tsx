"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useGlassLens } from "@/components/ui/glass";

export interface GlassTab { href: string; label: string; icon: React.ElementType; count: number; active: boolean }

const REST_MS = 2200;

// La barre du bas, en verre, ovale et flottante. La bulle part au moment où le
// doigt touche, sans attendre la page. Sans contact, la barre se fait petite ;
// elle reprend sa taille dès qu'on la touche ou qu'on remonte dans la page. Les
// onglets répondent dans les deux tailles.
export default function GlassTabBar({ tabs, label }: { tabs: GlassTab[]; label: string }) {
  const pathname = usePathname();
  const [tapped, setTapped] = useState<{ index: number; from: string } | null>(null);

  const bar = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);
  useGlassLens(bar);
  useEffect(() => {
    let last = window.scrollY, timer = 0;
    const rest = () => { window.clearTimeout(timer); timer = window.setTimeout(() => setSmall(true), REST_MS); };
    const grow = () => { setSmall(false); rest(); };
    const onScroll = () => {
      const y = window.scrollY, dy = y - last;
      if (Math.abs(dy) < 8) return;
      last = y;
      if (dy > 0 && y > 60) { window.clearTimeout(timer); setSmall(true); } else grow();
    };
    const el = bar.current;
    grow();
    window.addEventListener("scroll", onScroll, { passive: true });
    el?.addEventListener("pointerdown", grow);
    el?.addEventListener("focusin", grow);
    return () => { window.clearTimeout(timer); window.removeEventListener("scroll", onScroll); el?.removeEventListener("pointerdown", grow); el?.removeEventListener("focusin", grow); };
  }, [pathname]);

  const current = tabs.findIndex((x) => x.active);
  // La page est arrivée : le chemin fait foi de nouveau.
  const index = tapped && tapped.from === pathname ? tapped.index : current;

  return (
    <nav className="ep-bottom-nav" aria-label={label}>
      <div ref={bar} className="ep-glass" data-small={small || undefined} style={{ "--n": tabs.length, "--i": Math.max(index, 0) } as React.CSSProperties}>
        {index >= 0 && <i className="ep-nav-bubble" aria-hidden><b key={index} /></i>}
        {tabs.map(({ href, label: name, icon: Icon, count, active }, i) => (
          <Link
            prefetch={false}
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            aria-label={name}
            data-on={i === index || undefined}
            className="ep-nav-tab"
            onClick={(e) => {
              // Toucher l'onglet déjà ouvert remonte en haut, comme sur Instagram.
              if (pathname === href) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
              setTapped({ index: i, from: pathname });
            }}
          >
            <span className="ep-nav-icon">
              <Icon size={24} strokeWidth={i === index ? 2.1 : 1.8} aria-hidden />
              {count > 0 && <span className="ep-nav-badge animate-badge-pop">{count > 9 ? "9+" : count}</span>}
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
