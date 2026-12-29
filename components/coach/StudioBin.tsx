"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Sheet from "@/components/ui/Sheet";
import { frenchSpaces } from "@/lib/i18n";
import { safeAction } from "@/lib/safe-action";
import { networkLabel } from "@/lib/post-to";
import { postedDaysAgo } from "@/lib/script-trash";
import { isWrittenPlatform } from "@/lib/written-content";
import type { BinItem } from "@/lib/script-bin";
import { emptyScriptBin, restoreScripts } from "@/app/dashboard/coach/studio/actions";

/** « Aujourd'hui », « Hier », « Il y a 3 jours ». */
export function dayLabel(t: ReturnType<typeof useT>, iso: string, now: number): string {
  const n = postedDaysAgo(iso, new Date(now));
  return n === 0 ? t("Aujourd'hui") : n === 1 ? t("Hier") : t("Il y a {n} jours", { n });
}

/** La corbeille : ce qui est posté ou supprimé, à remettre si on s'est trompé de bouton, ou à vider. */
export default function StudioBin({ items, onItems, onClose }: { items: BinItem[]; onItems: (next: BinItem[]) => void; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [now] = useState(() => Date.now());

  function act(gone: BinItem[], run: () => Promise<{ error?: string }>, said: string) {
    const ids = new Set(gone.map((g) => g.id));
    onItems(items.filter((x) => !ids.has(x.id)));
    void safeAction(run).then((res) => {
      if (res.error) { onItems(items); toast(t(res.error), { error: true }); return; }
      toast(said);
      router.refresh();
    });
  }
  const restore = (s: BinItem) => act([s], () => restoreScripts([s.id]), t(!s.posted ? "Remis à sa place." : isWrittenPlatform(s.platform) ? "De retour dans « À poster »." : "De retour dans « Tournés »."));
  const erase = (s: BinItem) => act([s], () => emptyScriptBin([s.id]), t("Effacé."));
  async function eraseAll() {
    if (!(await confirm(t("Supprimer tout ce qu'il y a dans la corbeille ? C'est définitif."), { danger: true, confirmLabel: t("Tout supprimer") }))) return;
    act(items, () => emptyScriptBin(), t("Corbeille vidée."));
  }
  const [hold, holdMenu] = useHoldMenu<BinItem>((s) => ({
    title: s.title,
    actions: [
      { label: "Remettre", icon: RotateCcw, run: () => restore(s) },
      { label: "Supprimer pour de bon", icon: Trash2, danger: true, run: () => erase(s) },
    ],
  }));

  return (
    <Sheet label={t("Corbeille")} onClose={onClose}>
      <h2 className="ep-sheet-title ep-hold-title">{t("Corbeille")}</h2>
      {items.length ? (
        <>
          <div className="ep-bin-head"><small>{t("S'efface tout seul après 30 jours")}</small><button type="button" onClick={eraseAll}>{t("Tout supprimer")}</button></div>
          <ul className="ep-bin">
            {items.map((s) => (
              <li key={s.id} {...hold(s)}>
                <span><strong>{frenchSpaces(s.title)}</strong><small>{networkLabel(s.platform)}, {t(s.posted ? "posté" : "supprimé")} {dayLabel(t, s.deletedAt, now).toLowerCase()}</small></span>
                <button type="button" onClick={() => restore(s)} aria-label={t("Remettre")} title={t("Remettre")}><RotateCcw size={17} aria-hidden /></button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="ep-empty" data-inset><p>{t("Rien dedans. Ce que tu postes ou supprimes arrive ici, au cas où tu t'es trompé de bouton.")}</p></div>
      )}
      {holdMenu}
    </Sheet>
  );
}
