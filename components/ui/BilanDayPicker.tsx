import Link from "next/link";
import BilanOtherDay from "./BilanOtherDay";
import type { DailyLog } from "@/utils/daily-logs";

// Choisir le jour du bilan (demande directe 2026-09-27 : "on peut pas faire
// les bilans d'hier, pas simple quand on a oublié de logger"). Les 7
// derniers jours en un tap, avec leur état, et n'importe quel jour des 30
// derniers via le champ date. Liens simples, aucun JavaScript nécessaire.

function shift(date: string, delta: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function bilanState(log: DailyLog | undefined): "complet" | "partiel" | "vide" {
  if (!log) return "vide";
  const morning = log.weight_morning != null && log.sleep_hours != null && log.sleep_rating != null;
  const evening = log.steps != null && log.digestion != null && log.stress != null && log.hunger != null;
  if (morning && evening) return "complet";
  return "partiel";
}

export default function BilanDayPicker({ basePath, today, selected, logs }: { basePath: string; today: string; selected: string; logs: DailyLog[] }) {
  const byDate = new Map(logs.map((l) => [l.log_date, l]));
  const days = Array.from({ length: 7 }, (_, i) => shift(today, -6 + i));
  const missing = days.filter((d) => d !== today && bilanState(byDate.get(d)) !== "complet").length;

  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
        {days.map((d) => {
          const st = bilanState(byDate.get(d));
          const active = d === selected;
          const dt = new Date(`${d}T12:00:00`);
          const color = st === "complet" ? "var(--ep-ok)" : st === "partiel" ? "var(--ep-yellow)" : "rgba(var(--ep-ink-rgb),0.25)";
          return (
            <Link
              key={d}
              href={d === today ? basePath : `${basePath}?jour=${d}`}
              aria-current={active ? "date" : undefined}
              aria-label={`${new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(dt)}, bilan ${st}`}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 3,
                padding: "8px 0",
                borderRadius: 99,
                border: `1px solid ${active ? "var(--ep-accent)" : "rgba(var(--ep-line-rgb),0.22)"}`,
                background: active ? "var(--ep-accent)" : "rgba(var(--ep-ink-rgb),0.04)",
                boxShadow: active ? "0 6px 18px rgba(var(--ep-accent-rgb),0.35)" : "none",
                textDecoration: "none",
              }}
            >
              <span style={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: active ? "var(--ep-on-accent)" : "rgba(var(--ep-ink-rgb),0.45)", opacity: active ? 0.75 : 1 }}>
                {d === today ? "Auj." : new Intl.DateTimeFormat("fr-FR", { weekday: "short" }).format(dt).replace(".", "")}
              </span>
              <span style={{ fontSize: 15, fontWeight: 900, fontFamily: "var(--font-montserrat), Montserrat, sans-serif", color: active ? "var(--ep-on-accent)" : "rgba(var(--ep-ink-rgb),0.8)" }}>{dt.getDate()}</span>
              <span style={{ width: 6, height: 6, borderRadius: 99, background: active ? "var(--ep-on-accent)" : color, opacity: active && st === "vide" ? 0.3 : 1 }} />
            </Link>
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
        <p style={{ fontSize: 11, color: "rgba(var(--ep-ink-rgb),0.45)", margin: 0 }}>
          {missing > 0 ? `${missing} bilan${missing > 1 ? "s" : ""} à compléter cette semaine, touche un jour pour le rattraper.` : "Semaine à jour."}
        </p>
        <BilanOtherDay basePath={basePath} min={shift(today, -30)} max={today} value={selected} />
      </div>
    </div>
  );
}
