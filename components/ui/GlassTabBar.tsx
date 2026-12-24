"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export interface GlassTab { href: string; label: string; icon: React.ElementType; count: number; active: boolean }

// La barre du bas, d'un bord à l'autre comme sur Instagram. La bulle part au
// moment où le doigt touche, sans attendre la page.
export default function GlassTabBar({ tabs, label }: { tabs: GlassTab[]; label: string }) {
  const pathname = usePathname();
  const [tapped, setTapped] = useState<{ index: number; from: string } | null>(null);

  const current = tabs.findIndex((x) => x.active);
  // La page est arrivée : le chemin fait foi de nouveau.
  const index = tapped && tapped.from === pathname ? tapped.index : current;

  return (
    <nav className="ep-bottom-nav" aria-label={label}>
      <div style={{ "--n": tabs.length, "--i": Math.max(index, 0) } as React.CSSProperties}>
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
