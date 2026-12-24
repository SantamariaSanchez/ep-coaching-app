"use client";

import { useState } from "react";
import { Link2, Users, Video, CalendarDays, type LucideIcon } from "lucide-react";

const ICONS = { personnes: Users, sources: Link2, video: Video, agenda: CalendarDays } satisfies Record<string, LucideIcon>;

/** Deux ou trois vues d'une même page, une icône chacune. */
export default function IconTabs({ tabs }: { tabs: { icon: keyof typeof ICONS; label: string; content: React.ReactNode }[] }) {
  const [on, setOn] = useState(0);
  return (
    <>
      <div className="ep-seg" role="tablist">
        {tabs.map((t, i) => { const Icon = ICONS[t.icon]; return <button key={t.icon} type="button" role="tab" aria-selected={i === on} aria-label={t.label} title={t.label} onClick={() => setOn(i)}><Icon size={20} aria-hidden /></button>; })}
      </div>
      {tabs.map((t, i) => <div key={t.icon} hidden={i !== on} className="ep-stack">{t.content}</div>)}
    </>
  );
}
