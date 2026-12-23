"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { RotateCcw, Trash2, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import type { CoachScript } from "@/lib/coach-ideation";
import { TRASH_DAYS, trashDaysLeft } from "@/lib/script-trash";

/** Bouton « Corbeille » et sa feuille : les publiés des cinq derniers jours. */
export default function ScriptTrash({ items, onRestore }: { items: CoachScript[]; onRestore: (s: CoachScript) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [now] = useState(() => new Date());
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  if (!items.length && !open) return null;
  const sorted = items.slice().sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="w-full min-h-12 mt-4 px-1 flex items-center gap-2.5 text-[13.5px] font-semibold text-(--ep-ink)/60">
        <Trash2 size={16} aria-hidden /> {t("Corbeille")}
        <span className="ml-auto tabular-nums">{items.length}</span>
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[990] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={t("Corbeille")}>
          <div className="absolute inset-0 bg-(--ep-shade)/70 ep-fade-in" onClick={() => setOpen(false)} />
          <div className="relative w-full sm:max-w-md flex flex-col bg-(--ep-s2) rounded-t-[22px] sm:rounded-[20px] shadow-2xl ep-sheet-in" style={{ maxHeight: "80dvh", border: "1px solid rgba(var(--ep-ink-rgb),0.1)", paddingBottom: "env(safe-area-inset-bottom,0px)" }}>
            <div className="flex items-start gap-2 pl-5 pr-2 pt-3 pb-2 flex-shrink-0">
              <div className="flex-1 min-w-0">
                <p className="m-0 text-[17px] font-extrabold text-(--ep-ink)">{t("Corbeille")}</p>
                <p className="m-0 mt-0.5 text-[13px] leading-snug text-(--ep-ink)/55">{t("Ce que tu publies reste ici {n} jours, puis s'efface.", { n: TRASH_DAYS })}</p>
              </div>
              <button type="button" autoFocus onClick={() => setOpen(false)} aria-label={t("Fermer")} className="w-11 h-11 inline-flex items-center justify-center text-(--ep-ink)/50">
                <X size={18} />
              </button>
            </div>
            <ul className="m-0 px-5 pb-4 list-none overflow-y-auto overscroll-contain">
              {sorted.map((s) => {
                const left = trashDaysLeft(s.updated_at, now);
                return (
                  <li key={s.id} className="flex items-center gap-3 py-2.5" style={{ borderTop: "1px solid rgba(var(--ep-ink-rgb),0.07)" }}>
                    <div className="flex-1 min-w-0">
                      <p className="m-0 text-[14.5px] font-semibold leading-snug text-(--ep-ink)">{s.title}</p>
                      <p className="m-0 mt-0.5 text-[12.5px] text-(--ep-ink)/50">{left === 1 ? t("S'efface dans moins d'un jour") : t("S'efface dans {n} jours", { n: left })}</p>
                    </div>
                    <button type="button" onClick={() => onRestore(s)} className="flex-shrink-0 min-h-11 px-3.5 rounded-xl inline-flex items-center gap-1.5 text-[13.5px] font-extrabold text-(--ep-ink)" style={{ background: "rgba(var(--ep-ink-rgb),0.08)" }}>
                      <RotateCcw size={15} aria-hidden /> {t("Récupérer")}
                    </button>
                  </li>
                );
              })}
              {!sorted.length && <li className="py-8 text-center text-[14px] text-(--ep-ink)/50">{t("La corbeille est vide.")}</li>}
            </ul>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
