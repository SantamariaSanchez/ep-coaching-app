"use client";

import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import type { CoachScript } from "@/lib/coach-ideation";
import { trashDaysLeft } from "@/lib/script-trash";

/** « Corbeille » et sa fiche : les publiés des cinq derniers jours. */
export default function ScriptTrash({ items, onRestore }: { items: CoachScript[]; onRestore: (s: CoachScript) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [now] = useState(() => new Date());
  if (!items.length && !open) return null;
  const sorted = items.slice().sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="w-full min-h-12 mt-5 flex items-center gap-2.5 text-[15px] text-(--ep-muted)">
        <Trash2 size={18} aria-hidden /> {t("Corbeille")}
        <span className="ml-auto tabular-nums">{items.length}</span>
      </button>
      {open && (
        <Sheet label={t("Corbeille")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ margin: "8px 0 16px" }}>{t("Corbeille")}</h2>
          <div className="ep-group">
            {sorted.map((s) => {
              const left = trashDaysLeft(s.updated_at, now);
              return (
                <div key={s.id} className="ep-group-row">
                  <span className="ep-group-text"><strong>{s.title}</strong><small>{left === 1 ? t("S'efface dans moins d'un jour") : t("S'efface dans {n} jours", { n: left })}</small></span>
                  <button type="button" className="ep-round-btn" onClick={() => onRestore(s)} aria-label={t("Récupérer")} title={t("Récupérer")}><RotateCcw size={18} aria-hidden /></button>
                </div>
              );
            })}
          </div>
          {!sorted.length && <div className="ep-empty"><p>{t("La corbeille est vide.")}</p></div>}
        </Sheet>
      )}
    </>
  );
}
