"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useActionState } from "react";
import { updateCheckinDay } from "@/app/dashboard/coach/clients/[id]/checkins/actions";

const DAYS = [
  { value: 1, label: "Lundi" },
  { value: 2, label: "Mardi" },
  { value: 3, label: "Mercredi" },
  { value: 4, label: "Jeudi" },
  { value: 5, label: "Vendredi" },
  { value: 6, label: "Samedi" },
  { value: 7, label: "Dimanche" },
];

export default function CheckinDaySettings({
  clientId,
  currentDay,
}: {
  clientId: string;
  currentDay: number;
}) {
  const t = useT();
  const bound = updateCheckinDay.bind(null, clientId);
  const [state, action, isPending] = useActionState(bound, null);

  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
      background: "rgba(var(--ep-s1-rgb),0.6)", border: "1px solid rgba(var(--ep-line-rgb),0.25)",
      borderRadius: 10, padding: "10px 14px", marginBottom: 20,
    }}>
      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(var(--ep-ink-rgb),0.4)" }}>
        {t("Jour de check-in fixe")}
      </span>
      <form action={action} style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Select
          key={currentDay}
          name="checkin_day"
          defaultValue={currentDay}
          disabled={isPending}
          aria-label={t("Jour de check-in fixe")}
          style={{
            background: "rgba(var(--ep-shade-rgb),0.4)", border: "1px solid rgba(var(--ep-line-rgb),0.3)",
            borderRadius: 8, padding: "6px 10px", fontSize: 12, color: "var(--ep-ink)", outline: "none",
          }}
        >
          {DAYS.map((d) => (
            <option key={d.value} value={d.value}>{d.label}</option>
          ))}
        </Select>
        <button
          type="submit"
          disabled={isPending}
          style={{
            background: "var(--ep-accent)", color: "var(--ep-on-accent)", border: "none", borderRadius: 8,
            padding: "6px 12px", fontSize: 11, fontWeight: 700, textTransform: "uppercase",
            cursor: isPending ? "wait" : "pointer", opacity: isPending ? 0.6 : 1,
          }}
        >
          {isPending ? "…" : t("Enregistrer")}
        </button>
      </form>
      {state && "success" in state && (
        <span style={{ fontSize: 11, color: "var(--ep-ok)" }}>{t("✓ Enregistré")}</span>
      )}
      {state && "error" in state && (
        <span style={{ fontSize: 11, color: "var(--ep-pink)" }}>{state.error}</span>
      )}
    </div>
  );
}
