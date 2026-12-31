"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { useGlassLens } from "@/components/ui/glass";
import { MyFace } from "@/components/ui/MyAvatar";
import { useHoldMenu } from "@/components/ui/useHoldMenu";

export interface GlassTab {
  href: string; label: string; icon: React.ElementType; count: number; active: boolean;
  /** La photo de la personne à la place de l'icône. */
  me?: boolean;
  /** Appui long : aller droit à une page de l'onglet. */
  subs?: { label: string; icon: LucideIcon; href: string }[];
}

const REST_MS = 2200;

// La barre du bas, en verre, ovale et flottante. La bulle part au moment où le
// doigt touche, sans attendre la page. Sans contact, la barre se fait petite ;
// elle reprend sa taille dès qu'on la touche ou qu'on remonte dans la page. Les
// onglets répondent dans les deux tailles. Appui long : les pages de l'onglet.
export default function GlassTabBar({ tabs, label }: { tabs: GlassTab[]; label: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [hold, holdMenu] = useHoldMenu<GlassTab>((tab) => ({ title: tab.label, actions: (tab.subs ?? []).map((x) => ({ label: x.label, icon: x.icon, run: () => router.push(x.href) })) }));
  const [tapped, setTapped] = useState<{ index: number; from: string } | null>(null);

  const bar = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);
  useGlassLens(bar);
  useEffect(() => {
    let last = window.scrollY, timer = 0;
    const rest = () => { window.clearTimeout(timer); timer = window.setTimeout(() => setSmall(true), REST_MS); };
    const root = document.documentElement;
    // Descendre efface aussi la rangée d'onglets du haut (.ep-subnav), remonter la rend.
    const grow = () => { setSmall(false); delete root.dataset.down; rest(); };
    const onScroll = () => {
      const y = window.scrollY, dy = y - last;
      if (Math.abs(dy) < 8) return;
      last = y;
      if (dy > 0 && y > 60) { window.clearTimeout(timer); setSmall(true); root.dataset.down = ""; } else grow();
    };
    const el = bar.current;
    grow();
    window.addEventListener("scroll", onScroll, { passive: true });
    el?.addEventListener("pointerdown", grow);
    el?.addEventListener("focusin", grow);
    return () => { window.clearTimeout(timer); delete root.dataset.down; window.removeEventListener("scroll", onScroll); el?.removeEventListener("pointerdown", grow); el?.removeEventListener("focusin", grow); };
  }, [pathname]);

  const current = tabs.findIndex((x) => x.active);
  // La page est arrivée : le chemin fait foi de nouveau.
  const index = tapped && tapped.from === pathname ? tapped.index : current;

  return (
    <nav className="ep-bottom-nav" aria-label={label}>
      <div ref={bar} className="ep-glass" data-small={small || undefined} style={{ "--n": tabs.length, "--i": Math.max(index, 0) } as React.CSSProperties}>
        {index >= 0 && <i className="ep-nav-bubble" aria-hidden><b key={index} /></i>}
        {tabs.map((tab, i) => {
          const { href, label: name, icon: Icon, count, active, me } = tab;
          return (
          <Link
            {...((tab.subs?.length ?? 0) > 1 ? hold(tab) : {})}
            draggable={false}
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
              navigator.vibrate?.(5);
              setTapped({ index: i, from: pathname });
            }}
          >
            <span className="ep-nav-icon">
              {me ? <MyFace className="ep-tab-face" /> : <Icon size={24} strokeWidth={i === index ? 2.1 : 1.8} aria-hidden />}
              {count > 0 && <span className="ep-nav-badge animate-badge-pop">{count > 9 ? "9+" : count}</span>}
            </span>
          </Link>
          );
        })}
      </div>
      {holdMenu}
    </nav>
  );
}
