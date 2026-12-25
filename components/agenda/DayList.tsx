"use client";

// La journée au téléphone (24/12, « l'agenda est horrible à utiliser ») : une
// liste, une ligne par bloc. On touche, ça s'ouvre. On garde le doigt appuyé et
// on glisse : les heures se remettent bout à bout. Un temps libre se touche
// pour y poser quelque chose. Un coup de doigt sur le côté change de jour.

import { useEffect, useMemo, useRef, useState } from "react";
import { AlarmClock, CircleCheck, Plus } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { AGENDA_ICON_MAP } from "@/lib/agenda-presets";
import { clockLabel, durationLabel, type Placed } from "@/lib/agenda-engine";
import { reorder } from "@/lib/agenda-flow";
import { nameOf, shownColor } from "@/lib/agenda-look";
import { scrollParentOf } from "@/lib/agenda-zoom";
import type { ScheduleBlock } from "@/utils/agenda";

type Block = Placed<ScheduleBlock>;
type Row = { key: string; s: number; e: number; p: Block | null };
export interface RowMove { p: Block; s: number; e: number }

const HOLD_MS = 240;
/** Une longue plage prend plus de place qu'une collation, sans remplir l'écran. */
const heightOf = (minutes: number) => Math.round(42 + Math.min(54, minutes * 0.2));

export default function DayList({ blocks, from, to, nowAbs, reveil, canDrag, doneOf, onOpen, onAdd, onMove, onSwipe }: {
  blocks: Block[];
  /** Heures de la journée réglée, en minutes. */
  from: number;
  to: number;
  /** L'heure qu'il est si c'est aujourd'hui, sinon null. */
  nowAbs: number | null;
  reveil: Block | null;
  canDrag: boolean;
  /** Tâches faites, aujourd'hui (« 1/3 »). */
  doneOf: (p: Block) => string | null;
  onOpen: (p: Block) => void;
  onAdd?: (s: number, e: number) => void;
  onMove: (held: Block, moves: RowMove[]) => void;
  onSwipe: (dir: 1 | -1) => void;
}) {
  const t = useT();
  const rows = useMemo(() => {
    const out: Row[] = [];
    let at = from;
    const free = (s: number, e: number) => { if (e - s >= 5) out.push({ key: `libre-${s}`, s, e, p: null }); };
    for (const p of blocks) {
      free(at, p.s);
      out.push({ key: p.block.id, s: p.s, e: p.e, p });
      at = Math.max(at, p.e);
    }
    free(at, to);
    return out;
  }, [blocks, from, to]);

  const list = useRef<HTMLOListElement>(null);
  const [held, setHeld] = useState<{ i: number; to: number; dy: number; h: number } | null>(null);
  const live = useRef<{ i: number; to: number; x: number; y: number; scroll: number; pointer: number; boxes: { top: number; h: number }[]; on: boolean; timer: ReturnType<typeof setTimeout> | null; raf: number } | null>(null);
  const swallow = useRef(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  // Posé une fois pour toutes : ajouté pendant le geste, le navigateur aurait déjà commencé à défiler.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const stop = (e: TouchEvent) => { if (live.current?.on && e.cancelable) e.preventDefault(); };
    el.addEventListener("touchmove", stop, { passive: false });
    return () => el.removeEventListener("touchmove", stop);
  }, []);

  function follow() {
    const d = live.current;
    if (!d?.on || !list.current) return;
    const dy = d.pointer - d.y + scrollParentOf(list.current).scrollTop - d.scroll;
    const box = d.boxes[d.i];
    const mid = box.top + box.h / 2 + dy;
    let to = d.i;
    for (let j = 0; j < d.boxes.length; j++) {
      const m = d.boxes[j].top + d.boxes[j].h / 2;
      if (j > d.i && mid + box.h / 2 > m) to = j;
      if (j < d.i && mid - box.h / 2 < m) { to = j; break; }
    }
    d.to = to;
    setHeld({ i: d.i, to, dy, h: box.h });
  }

  function press(e: React.PointerEvent, i: number) {
    if (!canDrag || live.current || (e.button !== undefined && e.button > 0) || !list.current) return;
    const scroller = scrollParentOf(list.current);
    const mouse = e.pointerType === "mouse";
    const d = { i, to: i, x: e.clientX, y: e.clientY, scroll: scroller.scrollTop, pointer: e.clientY, boxes: [] as { top: number; h: number }[], on: false, timer: null as ReturnType<typeof setTimeout> | null, raf: 0 };
    live.current = d;
    const lift = () => {
      d.boxes = [...list.current!.children].map((li) => ({ top: (li as HTMLElement).offsetTop, h: (li as HTMLElement).offsetHeight }));
      d.on = true;
      navigator.vibrate?.(12);
      const edge = () => {
        const pull = d.pointer < 110 ? -9 : d.pointer > window.innerHeight - 110 ? 9 : 0;
        if (pull) { scroller.scrollBy({ top: pull, behavior: "instant" }); follow(); }
        d.raf = requestAnimationFrame(edge);
      };
      d.raf = requestAnimationFrame(edge);
      follow();
    };
    if (!mouse) d.timer = setTimeout(lift, HOLD_MS);
    const move = (ev: PointerEvent) => {
      d.pointer = ev.clientY;
      if (!d.on) {
        const far = Math.hypot(ev.clientX - d.x, ev.clientY - d.y);
        if (far > 7) { if (mouse) lift(); else end(false); }
        return;
      }
      follow();
    };
    const end = (keep: boolean) => {
      if (d.timer) clearTimeout(d.timer);
      cancelAnimationFrame(d.raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      live.current = null;
      if (!d.on) return;
      swallow.current = true;
      setHeld(null);
      const p = rows[d.i]?.p;
      if (!keep || !p) return;
      if (d.to === d.i) return onOpen(p);
      onMove(p, reorder(rows, d.i, d.to).flatMap(({ row, s, e: en }) => (row.p && (row.s !== s || row.e !== en) ? [{ p: row.p, s, e: en }] : [])));
    };
    const up = () => end(true);
    const cancel = () => end(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  }

  /** Les lignes que le bloc tenu a passées se poussent pour lui faire la place. */
  const shiftOf = (i: number): number => {
    if (!held || i === held.i) return 0;
    if (i > held.i && i <= held.to) return -held.h;
    return i < held.i && i >= held.to ? held.h : 0;
  };
  const preview = held && held.to !== held.i ? reorder(rows, held.i, held.to).find((x) => x.row === rows[held.i]) : null;

  return (
    <>
      {reveil && <button type="button" className="ep-chip" onClick={() => onOpen(reveil)} aria-label={t("Heure de réveil (alarme réelle)")}><AlarmClock size={15} aria-hidden /> {clockLabel(reveil.s)}</button>}
      <ol
        ref={list}
        className="ep-dl"
        data-no-swipe
        data-holding={held ? "" : undefined}
        onTouchStart={(e) => { swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => {
          const a = swipe.current;
          swipe.current = null;
          if (!a || held) return;
          const dx = e.changedTouches[0].clientX - a.x;
          if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(e.changedTouches[0].clientY - a.y)) onSwipe(dx < 0 ? 1 : -1);
        }}
        onContextMenu={(e) => e.preventDefault()}
        onClickCapture={(e) => { if (swallow.current) { swallow.current = false; e.stopPropagation(); e.preventDefault(); } }}
        onPointerDownCapture={() => { swallow.current = false; }}
      >
        {rows.map((r, i) => {
          const mine = held?.i === i;
          const style = { transform: mine ? `translateY(${held!.dy}px)` : shiftOf(i) ? `translateY(${shiftOf(i)}px)` : undefined };
          if (!r.p) {
            return (
              <li key={r.key} className="ep-dl-free" style={style}>
                <time>{clockLabel(r.s)}</time>
                <button type="button" disabled={!onAdd} onClick={() => onAdd?.(r.s, r.e)} aria-label={`${t("Ajouter un bloc")}, ${clockLabel(r.s)}`}><Plus size={15} aria-hidden /> {durationLabel(r.e - r.s)}</button>
              </li>
            );
          }
          const b = r.p.block;
          const Icon = b.icon ? AGENDA_ICON_MAP[b.icon] : null;
          const now = nowAbs !== null && r.s <= nowAbs && r.e > nowAbs;
          const done = doneOf(r.p);
          const s = mine && preview ? preview.s : r.s;
          return (
            <li key={r.key} data-held={mine || undefined} data-now={now || undefined} data-now-line={now || undefined} data-past={(nowAbs !== null && r.e <= nowAbs) || undefined} style={{ ...style, "--hue": shownColor(b) } as React.CSSProperties}>
              <time>{clockLabel(s)}</time>
              <button
                type="button"
                className="ep-dl-card"
                style={{ minHeight: heightOf(r.e - r.s), ...(now ? { "--done": `${Math.round(((nowAbs! - r.s) / (r.e - r.s)) * 100)}%` } : {}) } as React.CSSProperties}
                onPointerDown={(e) => press(e, i)}
                onClick={() => onOpen(r.p!)}
                aria-label={`${t(b.label)}, ${clockLabel(r.s)} - ${clockLabel(r.e)}`}
              >
                {Icon && <Icon size={18} aria-hidden />}
                <span><b>{t(nameOf(b))}</b>{now && b.notes && <small>{b.notes}</small>}</span>
                <em>{done && <><CircleCheck size={13} aria-hidden /> {done} · </>}{durationLabel(r.e - r.s)}</em>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
