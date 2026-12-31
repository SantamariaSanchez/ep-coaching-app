"use client";

import { useState, useTransition } from "react";
import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { updateCheckinDay } from "@/app/dashboard/coach/clients/[id]/checkins/actions";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

/** Le jour choisi s'enregistre tout seul. */
export default function CheckinDaySettings({ clientId, currentDay }: { clientId: string; currentDay: number }) {
  const t = useT();
  const toast = useToast();
  const [day, setDay] = useState(currentDay);
  const [pending, start] = useTransition();

  function save(next: number) {
    const before = day;
    setDay(next);
    start(async () => {
      const fd = new FormData();
      fd.set("checkin_day", String(next));
      const res = await updateCheckinDay(clientId, null, fd).catch(() => ({ error: t("Pas enregistré, réessaie.") }));
      if (res && "error" in res) { setDay(before); toast(t(res.error), { error: true }); }
    });
  }

  return (
    <div className="ep-group">
      <label className="ep-group-row">
        <span className="ep-group-text"><strong>{t("Jour du check-in")}</strong></span>
        <Select value={String(day)} disabled={pending} onChange={(e) => save(Number(e.target.value))} aria-label={t("Jour du check-in")} className="ep-pill-btn" style={{ border: 0 }}>
          {DAYS.map((d, i) => <option key={d} value={i + 1}>{t(d)}</option>)}
        </Select>
      </label>
    </div>
  );
}
