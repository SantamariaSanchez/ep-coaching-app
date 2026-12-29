"use client";

import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { useT } from "@/components/i18n/I18nProvider";

export interface HoldAction { label: string; icon: LucideIcon; danger?: boolean; run: () => void }

const HOLD_MS = 420;
const SLOP = 10;

/**
 * Appui long sur une ligne (clic droit sur ordinateur) : ses actions montent du
 * bas. Le geste est le même dans toute l'appli.
 *   const [hold, menu] = useHoldMenu((note) => ({ title, actions }));
 *   <button {...hold(note)} onClick={ouvrir} /> … {menu}
 */
export function useHoldMenu<T>(describe: (item: T) => { title: string; actions: (HoldAction | false | null | undefined)[] }) {
  const t = useT();
  const [item, setItem] = useState<{ v: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  const open = (v: T) => {
    clearTimeout(timer.current);
    if (held.current) return;
    held.current = true;
    navigator.vibrate?.(12);
    setItem({ v });
  };
  const stop = () => clearTimeout(timer.current);

  const hold = (v: T) => ({
    "data-hold": "",
    onPointerDown: (e: React.PointerEvent) => {
      held.current = false;
      if (e.button !== 0) return;
      start.current = { x: e.clientX, y: e.clientY };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => open(v), HOLD_MS);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > SLOP) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); open(v); },
    // Le doigt se relève : ce n'est pas un appui simple, la ligne ne s'ouvre pas.
    onClickCapture: (e: React.MouseEvent) => {
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  });

  const now = item && describe(item.v);
  const menu = now && (
    <Sheet label={now.title} onClose={() => setItem(null)}>
      <h2 className="ep-sheet-title ep-hold-title">{now.title}</h2>
      <div className="ep-group" data-inset>
        {now.actions.filter((a): a is HoldAction => !!a).map((a) => (
          <button key={a.label} type="button" className="ep-group-row" data-danger={a.danger || undefined} onClick={() => { setItem(null); a.run(); }}>
            <a.icon size={20} aria-hidden /><span className="ep-group-text"><strong>{t(a.label)}</strong></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
  /** 3e valeur : ouvrir le même menu depuis un bouton « … ». */
  const openMenu = (v: T) => setItem({ v });
  return [hold, menu, openMenu] as const;
}
