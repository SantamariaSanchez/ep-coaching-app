"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import {
  PLATES,
  BAR_OPTIONS,
  PLATE_COLORS,
  platesPerSide,
  totalFromPlates,
  formatPerSide,
  plateSize,
  defaultBar,
} from "@/lib/plates";

// Compteur de disques par côté (PPS), sous la charge d'un exercice à la barre
// ou à la presse. Deux sens, voir lib/plates.ts :
//   - la charge tapée s'affiche en disques, comme sur la barre ;
//   - un tap sur un disque de la palette l'ajoute de chaque côté (charge + 2 × disque),
//     un tap sur un disque posé le retire.
// La barre choisie est retenue par exercice sur le téléphone.

const BAR_KEY = (name: string) => `ep-bar:${name.toLowerCase()}`;

function readBar(name: string): number | null {
  try {
    const v = localStorage.getItem(BAR_KEY(name));
    if (v == null) return null;
    const n = Number(v);
    return (BAR_OPTIONS as readonly number[]).includes(n) ? n : null;
  } catch {
    return null;
  }
}

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

export default function PlateCounter({
  exerciseName,
  value,
  placeholder,
  onChange,
  onClose,
}: {
  exerciseName: string;
  /** Charge totale saisie (texte, « 62,5 » ou « 62.5 »). */
  value: string;
  /** Charge proposée quand rien n'est encore tapé. */
  placeholder?: string;
  onChange: (weight: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  // La séance est chargée côté client (après l'hydratation) : lire le
  // stockage dans l'initialiseur ne crée pas d'écart serveur/client.
  const [bar, setBar] = useState<number>(() => readBar(exerciseName) ?? defaultBar(exerciseName));

  const raw = (value || placeholder || "").replace(",", ".");
  const total = raw ? Number(raw) : NaN;
  const load = Number.isFinite(total) ? platesPerSide(total, bar) : { perSide: [], remainderPerSide: 0 };
  const below = Number.isFinite(total) && total > 0 && total < bar;

  const cycleBar = () => {
    const i = (BAR_OPTIONS as readonly number[]).indexOf(bar);
    const next = BAR_OPTIONS[(i + 1) % BAR_OPTIONS.length];
    setBar(next);
    try { localStorage.setItem(BAR_KEY(exerciseName), String(next)); } catch { /* stockage bloqué : la barre revient au défaut */ }
  };

  const setPerSide = (perSide: number[]) => onChange(String(totalFromPlates(bar, perSide)));
  const add = (p: number) => setPerSide([...load.perSide, p].sort((a, b) => b - a));
  const removeAt = (i: number) => setPerSide(load.perSide.filter((_, k) => k !== i));

  return (
    <div className="rounded-xl border border-(--ep-line)/25 bg-(--ep-s2) px-2.5 pt-2 pb-2.5 space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{t("Par côté")}</span>
        <button
          type="button"
          onClick={cycleBar}
          className="min-h-9 px-2.5 rounded-full border border-(--ep-line)/30 bg-(--ep-s1) text-[11px] font-semibold text-(--ep-strong)"
          aria-label={t("Changer de barre")}
        >
          {bar === 0 ? t("Sans barre") : `${t("Barre")} ${bar} kg`}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto -mr-1.5 h-9 w-9 flex items-center justify-center text-(--ep-muted)"
          aria-label={t("Masquer les disques")}
        >
          <X size={14} />
        </button>
      </div>

      {/* La barre vue de côté : le manchon, puis les disques posés. Tap = retirer. */}
      <div className="flex items-center h-14" aria-label={t("Disques posés de chaque côté")}>
        <span className="h-2.5 w-5 rounded-l-sm bg-(--ep-ink)/35 shrink-0" aria-hidden />
        <span className="h-4 w-1.5 bg-(--ep-ink)/50 shrink-0" aria-hidden />
        {load.perSide.length === 0 ? (
          <span className="ml-2 text-[12px] text-(--ep-muted)">
            {below ? t("Moins lourd que la barre") : bar === 0 ? t("Rien sur la presse") : t("Barre seule")}
          </span>
        ) : (
          <div className="flex items-center gap-[3px] overflow-x-auto">
            {load.perSide.map((p, i) => (
              <button
                key={`${p}-${i}`}
                type="button"
                onClick={() => removeAt(i)}
                aria-label={`${t("Retirer un disque de")} ${fmt(p)} kg`}
                className="shrink-0 flex items-center justify-center h-14 w-[18px]"
              >
                <span
                  className="block w-full rounded-[3px] border border-black/25"
                  style={{ height: `${Math.round(plateSize(p) * 56)}px`, background: PLATE_COLORS[String(p)] }}
                />
              </button>
            ))}
            <span className="h-2.5 w-4 bg-(--ep-ink)/35 rounded-r-sm shrink-0" aria-hidden />
          </div>
        )}
        {load.perSide.length > 0 && (
          <span className="ml-auto pl-2 text-right text-[15px] font-semibold tabular-nums text-(--ep-strong) leading-tight">
            {formatPerSide(load.perSide)}
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-(--ep-muted)">{t("kg par côté")}</span>
          </span>
        )}
      </div>

      {load.remainderPerSide > 0 && (
        <p className="text-[11px] text-(--ep-warn)">
          {t("Il manque")} {fmt(load.remainderPerSide)} kg {t("par côté pour tomber pile")}
        </p>
      )}

      {/* Palette : un tap pose le disque des deux côtés. */}
      <div className="grid grid-cols-7 gap-1" role="group" aria-label={t("Ajouter un disque de chaque côté")}>
        {PLATES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => add(p)}
            aria-label={`${t("Ajouter")} ${fmt(p)} kg ${t("de chaque côté")}`}
            className="min-h-11 rounded-lg border border-(--ep-line)/25 bg-(--ep-s1) flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform"
          >
            <span
              className="block w-3.5 rounded-[2px] border border-black/25"
              style={{ height: `${Math.round(plateSize(p) * 16)}px`, background: PLATE_COLORS[String(p)] }}
              aria-hidden
            />
            <span className="text-[11px] font-semibold tabular-nums text-(--ep-strong) leading-none">{fmt(p)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
