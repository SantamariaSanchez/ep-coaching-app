"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { PHASE_COLORS } from "@/lib/roadmap-colors";
import type { Roadmap, RoadmapObjective, RoadmapPhase } from "@/utils/roadmap";

interface Data { roadmap: Roadmap; phases: RoadmapPhase[]; objectives: RoadmapObjective[] }

const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** La road map de la cliente en lecture, ouverte dans son éditeur d'un tap.
 *  Une erreur de lecture n'est jamais montrée comme « pas de road map ». */
export default function ClientRoadmapTab({ clientId }: { clientId: string }) {
  const t = useT();
  const [data, setData] = useState<Data | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`/api/roadmap/${clientId}`)
      .then((r) => { if (!r.ok) throw new Error("bad status"); return r.json(); })
      .then((d) => setData(d.roadmap ? d : null))
      .catch(() => { setData(null); setFailed(true); });
  }, [clientId]);

  const href = `/dashboard/coach/clients/${clientId}/roadmap`;
  if (data === undefined) return <div className="ep-group" aria-busy="true" style={{ minHeight: 180 }} />;
  if (failed) return <div className="ep-empty"><strong>{t("Impossible de lire sa road map")}</strong><p>{t("Recharge la page.")}</p></div>;
  if (!data) return <div className="ep-empty"><strong>{t("Pas encore de road map")}</strong><Link href={href} className="ep-btn-primary">{t("La créer")}</Link></div>;

  return (
    <div className="ep-stack">
      <section className="ep-sec">
        <div className="ep-sec-head">
          <h2>{day(data.roadmap.start_date)} - {day(data.roadmap.end_date)}</h2>
          <Link href={href}>{t("Modifier")}</Link>
        </div>
        {data.phases.length > 0 && (
          <div className="ep-group">
            {data.phases.map((p) => (
              <Link key={p.id} href={href} className="ep-group-row">
                <i className="ep-dot" style={{ background: (PHASE_COLORS[p.type as keyof typeof PHASE_COLORS] ?? PHASE_COLORS.custom).solid }} aria-hidden />
                <span className="ep-group-text"><strong>{p.label}</strong></span>
                <span className="ep-group-side">{day(p.start_date)} - {day(p.end_date)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      {data.objectives.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Objectifs")}</h2></div>
          <div className="ep-group">
            {data.objectives.map((o) => (
              <Link key={o.id} href={href} className="ep-group-row">
                <span className="ep-group-text"><strong>{o.label}</strong>{o.target_value != null && <small>{String(o.target_value).replace(".", ",")} {o.target_unit}</small>}</span>
                <span className="ep-group-side">{o.is_achieved ? <Check size={20} style={{ color: "var(--ep-ok)" }} aria-label={t("Atteint")} /> : day(o.target_date)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
