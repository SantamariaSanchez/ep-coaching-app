"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";
import { BUSINESS_CHECKLIST } from "@/lib/coach-business";
import { toggleBusinessChecklistItem } from "@/app/dashboard/coach/business/actions";

const CATEGORIES = [...new Set(BUSINESS_CHECKLIST.map((i) => i.category))];

/** Ce qui rend une activité solide. Toucher une ligne montre quoi faire, le rond la coche. */
export default function BrandSheet({ done, onDone, onClose }: { done: string[]; onDone: (change: (prev: string[]) => string[]) => void; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);

  async function toggle(key: string) {
    const on = done.includes(key);
    const flip = (add: boolean) => onDone((prev) => (add ? [...prev.filter((k) => k !== key), key] : prev.filter((k) => k !== key)));
    flip(!on);
    const r = await safeAction(() => toggleBusinessChecklistItem(key, !on));
    if (r.error) { flip(on); toast(t(r.error), { error: true }); }
  }

  return (
    <Sheet label={t("Une activité solide")} onClose={onClose}>
      <h2 className="ep-sheet-title">{t("Une activité solide")}</h2>
      <div className="ep-stack" style={{ marginTop: 18 }}>
        {CATEGORIES.map((cat) => (
          <section key={cat} className="ep-sec">
            <div className="ep-sec-head"><h2>{t(cat)}</h2></div>
            <div className="ep-group ep-biz-list">
              {BUSINESS_CHECKLIST.filter((i) => i.category === cat).map((i) => {
                const on = done.includes(i.key);
                return (
                  <div key={i.key} className="ep-group-row" data-done={on || undefined}>
                    <button type="button" className="ep-group-text" aria-expanded={open === i.key} onClick={() => setOpen(open === i.key ? null : i.key)}>
                      <strong>{t(i.label)}</strong>
                      {open === i.key && <small>{t(i.detail)}</small>}
                    </button>
                    <button type="button" className="ep-tick" aria-pressed={on} aria-label={t(i.label)} onClick={() => void toggle(i.key)}><Check size={18} strokeWidth={2.6} aria-hidden /></button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
