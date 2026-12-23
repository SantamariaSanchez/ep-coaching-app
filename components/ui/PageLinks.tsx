import Link from "next/link";
import { BookOpen, Trophy, Map, Bell, CalendarCheck, Footprints, Brain, Image as ImageIcon } from "lucide-react";

// Petits boutons vers les pages retirées du menu (audit 2026-11-13) :
// Logbook et Performances depuis Programme, Road map et Rappels depuis
// Agenda, Steps et Mindset depuis Sommeil, Photos depuis Check-in.
const ICONS = { logbook: BookOpen, performances: Trophy, roadmap: Map, rappels: Bell, semaine: CalendarCheck, steps: Footprints, mindset: Brain, photos: ImageIcon } as const;
export type PageLinkKind = keyof typeof ICONS;

export default function PageLinks({ links }: { links: { kind: PageLinkKind; label: string; href: string }[] }) {
  return (
    <nav className="ep-chips" style={{ marginBottom: 20 }}>
      {links.map(({ kind, label, href }) => {
        const Icon = ICONS[kind];
        return (
          <Link key={href} href={href} className="ep-chip">
            <Icon size={16} strokeWidth={1.9} aria-hidden />{label}
          </Link>
        );
      })}
    </nav>
  );
}
