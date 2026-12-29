"use client";

import { useRef } from "react";
import { motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import type { LucideIcon } from "lucide-react";

const DONE = 92;

/**
 * Une ligne de liste qui glisse vers la droite pour faire son action, comme dans
 * Mail : pas de bouton sur la ligne. Sur ordinateur, l'action apparaît au survol.
 */
export default function SwipeRow({ icon: Icon, label, onDone, children }: { icon: LucideIcon; label: string; onDone: () => void; children: React.ReactNode }) {
  const x = useMotionValue(0);
  const scale = useTransform(x, [0, DONE], [0.5, 1]);
  const opacity = useTransform(x, [0, 36], [0, 1]);
  const width = useTransform(x, (v) => Math.max(0, v));
  const dragged = useRef(false);
  return (
    <div className="ep-swipe" data-no-swipe>
      <motion.span className="ep-swipe-under" style={{ width }} aria-hidden><motion.i style={{ scale, opacity }}><Icon size={20} strokeWidth={2.4} /></motion.i></motion.span>
      <motion.div
        className="ep-swipe-row"
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0, right: 0.7 }}
        onDragStart={() => { dragged.current = true; }}
        onDragEnd={(_e, info: PanInfo) => {
          setTimeout(() => { dragged.current = false; }, 0);
          if (x.get() < DONE && !(info.velocity.x > 700 && x.get() > 40)) return;
          navigator.vibrate?.(10);
          onDone();
        }}
        onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); } }}
      >
        {children}
        <button type="button" className="ep-swipe-more" onClick={onDone} aria-label={label} title={label}><Icon size={18} strokeWidth={2.2} aria-hidden /></button>
      </motion.div>
    </div>
  );
}
