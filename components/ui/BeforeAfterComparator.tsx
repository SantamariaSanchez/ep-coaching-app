"use client";

import { useT } from "@/components/i18n/I18nProvider";
import type { Measurement } from "@/utils/measurements";
import type { CheckIn } from "@/utils/checkins";
import PhotoCompareSlider from "./PhotoCompareSlider";
import { frNumber } from "@/lib/fr-number";

const FIELDS: [keyof Measurement, string, string][] = [
  ["weight", "Poids", "kg"], ["body_fat", "Masse grasse", "%"], ["waist", "Taille", "cm"], ["hips", "Hanches", "cm"],
  ["abdomen", "Ventre", "cm"], ["chest", "Poitrine", "cm"], ["shoulders", "Épaules", "cm"], ["arm_relaxed", "Bras relâché", "cm"],
  ["arm_flexed", "Bras contracté", "cm"], ["forearm", "Avant-bras", "cm"], ["thigh", "Cuisse", "cm"], ["calf", "Mollet", "cm"], ["neck", "Cou", "cm"],
];
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const num = (n: number) => frNumber(Math.round(n * 10) / 10);

/** Première et dernière mesure côte à côte. Sans couleur : -1 cm est bien ou
 *  non selon ce qu'elle cherche, l'appli ne juge pas. */
export default function BeforeAfterComparator({ measurements, checkins }: {
  /** Triées du plus récent au plus ancien (voir getClientMeasurementsAsCoach). */
  measurements: Measurement[];
  checkins: CheckIn[];
}) {
  const t = useT();
  if (measurements.length < 2) return null;
  const now = measurements[0];
  const then = measurements[measurements.length - 1];
  const photos = checkins.filter((c) => c.photo_urls.length > 0).sort((a, b) => a.week_start.localeCompare(b.week_start)).map((c) => c.photo_urls[0]);
  const rows = FIELDS.flatMap(([key, label, unit]) => {
    const a = then[key] as number | null, b = now[key] as number | null;
    return a == null || b == null || a === b ? [] : [{ label, unit, a, b, d: b - a }];
  });
  if (rows.length === 0 && photos.length < 2) return null;

  return (
    <section className="ep-sec" style={{ marginBottom: 28 }}>
      <div className="ep-sec-head"><h2>{t("Ce qui a changé")}</h2><span>{day(then.measured_at)} - {day(now.measured_at)}</span></div>
      {photos.length > 1 && <div style={{ marginBottom: 14 }}><PhotoCompareSlider beforeUrl={photos[0]} afterUrl={photos[photos.length - 1]} /></div>}
      <ul className="ep-group" data-plain>
        {rows.map((r) => (
          <li key={r.label} className="ep-group-row">
            <span className="ep-group-text"><strong>{t(r.label)}</strong><small>{num(r.a)} → {num(r.b)} {r.unit}</small></span>
            <span className="ep-group-side">{r.d > 0 ? "+" : "-"}{num(Math.abs(r.d))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
