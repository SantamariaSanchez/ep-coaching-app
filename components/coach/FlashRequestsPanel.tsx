"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import Sheet from "@/components/ui/Sheet";
import { declineFlashCall, scheduleFlashCall, type FlashRequest } from "@/app/dashboard/coach/live/actions";
import { formatCountdown, parisHhmm, parisWallClockToIso } from "@/lib/live-time";
import { todayInParis } from "@/lib/dates";
import { safeAction } from "@/lib/safe-action";

/** Une question qui ne peut pas attendre : on cale 15 minutes, ou on répond par message. */
export default function FlashRequestsPanel({ requests }: { requests: FlashRequest[] }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState<FlashRequest | null>(null);
  const [date, setDate] = useState(todayInParis);
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(i); }, []);

  // Proposé : dans 30 minutes, arrondi au quart d'heure.
  function show(r: FlashRequest) {
    setTime(parisHhmm(new Date(Math.ceil((now + 30 * 60_000) / 900_000) * 900_000)));
    setDate(todayInParis());
    setOpen(r);
  }
  async function act(run: () => Promise<{ error?: string }>, ok: string) {
    setBusy(true);
    const res = await safeAction(run);
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    toast(t(ok));
    setOpen(null);
    router.refresh();
  }
  const [hold, holdMenu] = useHoldMenu<FlashRequest>((r) => ({
    title: r.client_name ?? t("Client"),
    actions: [
      { label: "Caler 15 minutes", icon: Check, run: () => show(r) },
      { label: "Refuser", icon: X, danger: true, run: () => void act(() => declineFlashCall(r.id), "La personne est prévenue") },
    ],
  }));
  if (requests.length === 0) return null;

  return (
    <section style={{ marginBottom: 20 }}>
      <div className="ep-sec-head"><h2>{t("On t'attend")}</h2></div>
      <div className="ep-group">
        {requests.map((r) => (
          <button key={r.id} type="button" className="ep-group-row" {...hold(r)} onClick={() => show(r)}>
            <span className="ep-initial">{(r.client_name ?? "?").charAt(0).toUpperCase()}</span>
            <span className="ep-group-text"><strong>{r.client_name ?? t("Client")}</strong><small>{r.reason}</small></span>
            <span className="ep-group-side" suppressHydrationWarning>{formatCountdown(now - new Date(r.created_at).getTime())}</span>
          </button>
        ))}
      </div>
      {holdMenu}
      {open && (
        <Sheet label={open.client_name ?? t("Client")} onClose={() => setOpen(null)} footer={
          // Heure de Paris, même quand le coach est en voyage.
          <button type="button" className="ep-btn-primary w-full" disabled={busy} onClick={() => { const at = parisWallClockToIso(date, time); if (at) void act(() => scheduleFlashCall(open.id, at), "C'est programmé"); }}>{t("Caler 15 minutes")}</button>
        }>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{open.client_name ?? t("Client")}</h2>
          <p className="ep-live-text ep-selectable">{open.reason}</p>
          <div className="ep-live-when" style={{ marginTop: 20 }}>
            <DateField value={date} onChange={setDate} label={t("Date")} min={todayInParis()} />
            <TimeField value={time} onChange={setTime} label={t("Heure de Paris")} />
          </div>
          <div className="ep-live-end"><button type="button" className="ep-link-danger" disabled={busy} onClick={() => void act(() => declineFlashCall(open.id), "La personne est prévenue")}><X size={18} aria-hidden />{t("Refuser")}</button></div>
        </Sheet>
      )}
    </section>
  );
}
