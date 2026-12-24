"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import SlotPicker, { type Slot } from "@/components/onboarding/SlotPicker";
import { bookAvailabilitySlot, bookWeeklyCheckin } from "@/app/dashboard/client/live/actions";
import { formatLiveTime, formatParis, formatRelativeLiveDate } from "@/lib/live-time";
import { safeAction } from "@/lib/safe-action";

const dates = (isos: string[]) => isos.map((i) => formatParis(i, { day: "numeric", month: "short" })).join(", ");

/** Un jour, une heure, un bouton. `weekly` : la même heure 8 semaines de suite. */
export default function BookSlot({ coachId, slots, weekly }: { coachId: string; slots: Slot[]; weekly: boolean }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState<string | null>(null);

  async function book() {
    if (!slot) return;
    setBusy(true);
    const input = { coachId, startsAt: slot.startsAt, durationMinutes: slot.durationMinutes };
    const res: { error?: string; created?: number; skipped?: string[]; failed?: string[] } = await safeAction(() => weekly ? bookWeeklyCheckin(input) : bookAvailabilitySlot(input));
    setBusy(false);
    // Pris entre-temps : la liste se recharge sans lui.
    if (res.error) { toast(t(res.error), { error: true }); setSlot(null); router.refresh(); return; }
    const missing = [...(res.skipped ?? []), ...(res.failed ?? [])];
    if (missing.length > 0) { setLeft(`${res.created ?? 0} ${t("appels réservés. Il reste à caler :")} ${dates(missing)}. ${t("Écris à ton coach.")}`); return; }
    toast(t("C'est réservé"));
    router.push("/dashboard/client/live");
  }

  if (left) return <div className="ep-empty"><p>{left}</p><button type="button" className="ep-btn-primary" onClick={() => router.push("/dashboard/client/live")}>{t("Voir mes appels")}</button></div>;
  return (
    <div className="ep-book">
      <SlotPicker slots={slots} value={slot} onChange={setSlot} />
      <button type="button" className="ep-btn-primary" disabled={!slot || busy} onClick={() => void book()}>
        {!slot ? t("Choisis une heure") : weekly ? `${t("Réserver chaque")} ${formatParis(slot.startsAt, { weekday: "long" })} ${t("à")} ${formatLiveTime(slot.startsAt)}` : `${t("Réserver")} ${formatRelativeLiveDate(slot.startsAt).replace(/^./, (c) => c.toLowerCase())}`}
      </button>
    </div>
  );
}
