"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, EyeOff } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import type { AdjustmentSuggestion } from "@/lib/coaching-adjustments";
import type { ClientSuggestion } from "@/lib/client-suggestions";
import { applyCalorieAdjustment } from "@/app/dashboard/coach/clients/[id]/nutrition/actions";
import { safeAction } from "@/lib/safe-action";

export type WatchTab = "nutrition" | "programme" | "bilans" | "cycle" | "profil";

interface Row { id: string; text: string; urgent: boolean; tab: WatchTab | null; delta: number | null }

const SHOWN = 4;

/** Ce qui mérite un regard sur cette cliente : ses chiffres (ajustements) et
 *  sa fiche (à prendre en compte) dans une seule liste, le plus important en
 *  premier. Un tap ouvre le bon onglet, un changement de calories se fait ici
 *  et s'annule. Rien ne s'applique tout seul. */
export default function ClientWatchList({ clientId, adjustments, suggestions, onOpenTab }: {
  clientId: string;
  adjustments: AdjustmentSuggestion[];
  suggestions: ClientSuggestion[];
  onOpenTab: (tab: WatchTab) => void;
}) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [hidden, setHidden] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const rows = useMemo<Row[]>(() => [
    ...adjustments.filter((a) => a.audience !== "client").map((a) => ({
      id: a.id,
      text: a.coachText,
      urgent: a.severity === "warning",
      tab: a.action?.type === "link" ? a.action.tab : null,
      delta: a.action?.type === "adjust_calories" ? a.action.deltaKcal : null,
    })),
    ...suggestions.map((s) => ({ id: s.id, text: s.text, urgent: s.severity === "warning", tab: s.tab ?? null, delta: null })),
  ].filter((r) => !hidden.includes(r.id)).sort((a, b) => Number(b.urgent) - Number(a.urgent)), [adjustments, suggestions, hidden]);

  const hide = (id: string) => setHidden((h) => [...h, id]);
  const show = (id: string) => setHidden((h) => h.filter((x) => x !== id));
  const [hold, menu] = useHoldMenu<Row>((r) => ({
    title: t(r.text),
    actions: [{ label: t("Masquer"), icon: EyeOff, run: () => { hide(r.id); toast(t("Masqué"), { actionLabel: t("Annuler"), onAction: () => show(r.id) }); } }],
  }));

  async function apply(r: Row) {
    if (r.delta == null) return;
    const delta = r.delta;
    setBusy(true);
    const res = await safeAction(() => applyCalorieAdjustment(clientId, delta));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    hide(r.id);
    router.refresh();
    toast(`${delta > 0 ? "+" : "-"} ${Math.abs(delta)} kcal`, {
      actionLabel: t("Annuler"),
      onAction: () => void safeAction(() => applyCalorieAdjustment(clientId, -delta)).then((back) => {
        if (back.error) { toast(t(back.error), { error: true }); return; }
        show(r.id);
        router.refresh();
      }),
    });
  }

  if (rows.length === 0) return null;
  return (
    <section className="ep-sec">
      <div className="ep-sec-head">
        <h2>{t("À regarder")}</h2>
        {rows.length > SHOWN && <button type="button" onClick={() => setAll((v) => !v)}>{all ? t("Moins") : `${t("Tout")} (${rows.length})`}</button>}
      </div>
      <div className="ep-group" data-watch>
        {(all ? rows : rows.slice(0, SHOWN)).map((r) => {
          const inner = <><i data-urgent={r.urgent || undefined} aria-hidden /><span className="ep-group-text"><small>{t(r.text)}</small></span></>;
          if (r.delta != null) return (
            <div key={r.id} className="ep-group-row" {...hold(r)}>
              {inner}
              <button type="button" className="ep-pill-btn" disabled={busy} onClick={() => void apply(r)}>{r.delta > 0 ? "+" : "-"} {Math.abs(r.delta)} kcal</button>
            </div>
          );
          if (!r.tab) return <div key={r.id} className="ep-group-row" {...hold(r)}>{inner}</div>;
          const tab = r.tab;
          return (
            <button key={r.id} type="button" className="ep-group-row" {...hold(r)} onClick={() => onOpenTab(tab)}>
              {inner}
              <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
            </button>
          );
        })}
      </div>
      {menu}
    </section>
  );
}
