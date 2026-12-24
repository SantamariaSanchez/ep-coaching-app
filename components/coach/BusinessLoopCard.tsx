import { ChevronDown, Workflow } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import type { LoopReport } from "@/lib/business-loop";

const COLORS = { ok: "var(--ep-ok)", warn: "var(--ep-yellow)", bad: "var(--ep-bad)" } as const;

// Le circuit d'EP Coaching sur une ligne : les leads de la semaine (le
// chiffre qui compte), le détail de chaque maillon si on l'ouvre.
export default async function BusinessLoopCard({ report }: { report: LoopReport }) {
  const t = await getT();
  const leads = report.steps.find((s) => s.key === "leads");
  return (
    <details className="ep-home-details">
      <summary className="ep-group-row" style={{ listStyle: "none", cursor: "pointer" }}>
        <Workflow size={20} strokeWidth={1.9} className="ep-group-icon" aria-hidden />
        <span className="ep-group-text">
          <strong>{leads?.value ?? t("Le circuit")}</strong>
          {report.bottleneck?.owner === "emmanuel" && <small>{t("À débloquer")} : {report.bottleneck.label}</small>}
        </span>
        <ChevronDown size={18} className="ep-tile-chev" aria-hidden />
      </summary>
      <ul style={{ listStyle: "none", margin: 0, padding: "4px 18px 16px 50px", display: "flex", flexDirection: "column", gap: 14 }}>
        {report.steps.map((s) => (
          <li key={s.key} style={{ fontSize: 14, lineHeight: 1.45 }}>
            <strong style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, color: "var(--ep-strong)" }}>
              <i aria-hidden style={{ width: 8, height: 8, borderRadius: 999, background: COLORS[s.tone], flexShrink: 0 }} />
              {s.label}
            </strong>
            <span style={{ display: "block", color: "var(--ep-muted)" }}>{s.value}</span>
            {s.action && <span style={{ display: "block", marginTop: 2, color: "var(--ep-ink)" }}>{s.owner === "claude" ? "Claude : " : ""}{s.action}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}
