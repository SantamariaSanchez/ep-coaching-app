"use client";

import { useT } from "@/components/i18n/I18nProvider";

/** Ce que le plan apporte par rapport à l'objectif, un macro par barre. */
export default function MacroCoverage({
  label,
  current,
  target,
  unit,
  color,
}: {
  label: string;
  current: number;
  target: number;
  unit: string;
  color: string;
}) {
  const tr = useT();
  const pct = target > 0 ? Math.min(150, (current / target) * 100) : 0;
  const delta = Math.round(target - current);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <p className="text-xs font-semibold text-(--ep-muted)">{label}</p>
        <p className="text-xs text-(--ep-muted)">
          <span className="font-semibold" style={{ color }}>{Math.round(current)}</span>
          {target > 0 ? ` / ${Math.round(target)}` : ""}{unit}
        </p>
      </div>
      <div className="h-1.5 rounded-full bg-(--ep-line)/20 overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
      {target > 0 && (
        <p className="text-xs mt-1 text-(--ep-muted)">
          {delta > 0 ? `Reste ${delta}${unit}` : delta < 0 ? `Dépasse de ${-delta}${unit}` : tr("Pile sur la cible")}
        </p>
      )}
    </div>
  );
}
