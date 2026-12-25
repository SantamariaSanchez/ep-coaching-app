"use client";

// La road map, la même pour tout le monde (25/12/2026) : la phase en cours, si
// le poids suit, les phases, les objectifs. Celui qui peut la changer touche
// une ligne. Ni note, ni couleur de semaine, ni « dépassé de 12 jours ».

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Map, Scale, Target } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import RoadmapEditor, { type RoadmapDraft } from "@/components/roadmap/RoadmapEditor";
import { frNumber } from "@/lib/fr-number";
import { PHASE_COLORS } from "@/lib/roadmap-colors";
import { diffDaysIso, formatIsoFr } from "@/lib/roadmap-weeks";
import { weeksOf } from "@/components/roadmap/QuickRoadmapForm";
import type { RoadmapPageData } from "@/utils/phase-pilot";

export default function RoadmapSpace({ ownerId, today, data, canEdit, base }: {
  ownerId: string;
  today: string;
  data: RoadmapPageData;
  canEdit: boolean;
  /** Où sont son bilan et son poids. null : un coach qui lit celle d'une cliente. */
  base: { bilan: string; weight: string } | null;
}) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<RoadmapDraft | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const [saved, setSaved] = useState(false);
  const { roadmap, phases, objectives, pilot, hideWeight } = data;

  // On revient à la lecture quand la page relue porte vraiment les changements.
  useEffect(() => {
    if (!saved || refreshing) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(false);
    setEditing(false);
    window.scrollTo({ top: 0 });
  }, [saved, refreshing]);

  // Jamais de formulaire vide sur une road map qu'on n'a pas réussi à lire :
  // l'enregistrer écraserait la vraie.
  if (data.error) {
    return (
      <div className="ep-empty" role="alert">
        <Map size={32} strokeWidth={1.6} aria-hidden />
        <strong>{t("La road map ne se charge pas")}</strong>
        <button type="button" className="ep-btn-primary" disabled={refreshing} onClick={() => startRefresh(() => router.refresh())}>{t(refreshing ? "Chargement…" : "Réessayer")}</button>
      </div>
    );
  }

  if (!roadmap && !canEdit) {
    return (
      <div className="ep-empty">
        <Map size={32} strokeWidth={1.6} aria-hidden />
        <strong>{t("Pas encore de road map")}</strong>
        <p>{t("Ton coach la remplit après votre premier appel. Tu la verras ici.")}</p>
      </div>
    );
  }

  if (!roadmap || editing) {
    return (
      <RoadmapEditor
        clientId={ownerId}
        initial={draft ?? { startDate: roadmap?.start_date ?? "", endDate: roadmap?.end_date ?? "", phases: phases.map((p) => ({ ...p, localId: p.id })), objectives: objectives.map((o) => ({ ...o, localId: o.id })) }}
        busy={saved}
        onSaved={() => { setDraft(null); setSaved(true); startRefresh(() => router.refresh()); }}
        onCancel={roadmap ? (kept) => {
          setDraft(null);
          setEditing(false);
          window.scrollTo({ top: 0 });
          if (kept) toast(t("Changements annulés"), { actionLabel: t("Reprendre"), onAction: () => { setDraft(kept); setEditing(true); } });
        } : undefined}
      />
    );
  }

  const day = (iso: string) => formatIsoFr(iso, { day: "numeric", month: "long" });
  // L'année ne se dit que si on pourrait se tromper.
  const short = (iso: string) => formatIsoFr(iso, { day: "numeric", month: "short", ...(Math.abs(diffDaysIso(today, iso)) < 330 ? {} : { year: "numeric" }) });
  const now = pilot?.phase ?? null;
  const inDays = (n: number) => (n === 0 ? t("aujourd'hui") : n === 1 ? t("demain") : n < 60 ? t("dans {n} jours", { n }) : t("dans {n} mois", { n: Math.round(n / 30.4) }));
  const Row = canEdit ? "button" : "div";
  const row = canEdit ? { type: "button" as const, onClick: () => setEditing(true) } : {};

  return (
    <div className="ep-stack">
      <section className="ep-hero">
        <div className="ep-hero-text">
          <span className="ep-hero-kicker">
            {now ? t("Semaine {a} sur {b}", { a: now.week, b: now.weeks }) : t(pilot?.status === "before" ? "Ça commence bientôt" : pilot?.status === "after" ? "Terminée" : "Entre 2 phases")}
          </span>
          <h2 className="ep-hero-title">{now?.label ?? pilot?.next?.label ?? t("Road map terminée")}</h2>
          <span className="ep-hero-meta" style={{ flexWrap: "wrap", rowGap: 2 }}>
            {now ? <span>{t("Jusqu'au {jour}", { jour: day(now.endDate) })}</span> : <span>{pilot?.next ? t("À partir du {jour}", { jour: day(pilot.next.startDate) }) : day(roadmap.end_date)}</span>}
            {now && pilot?.next && <span>{t("Ensuite : {phase}", { phase: pilot.next.label })}</span>}
          </span>
        </div>
        {now && <span className="ep-meter" role="progressbar" aria-label={t("Avancement de la phase")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(now.pct)} style={{ background: "color-mix(in srgb, currentColor 20%, transparent)" }}><i style={{ width: `${now.pct}%`, background: "currentColor" }} /></span>}
        {!now && pilot?.status === "after" && canEdit && <button type="button" className="ep-hero-btn" onClick={() => setEditing(true)}>{t("Construire la suite")}</button>}
      </section>

      {((now && !hideWeight && (pilot?.weight || base)) || pilot?.competition) && (
        <div className="ep-group">
          {now && !hideWeight && (pilot?.weight || base) && (() => {
            const text = pilot?.weight ? t(pilot.weight.text, { kg: pilot.weight.kg }) : t("Pèse-toi quelques matins : ton rythme s'affichera ici.");
            const inner = <><Scale size={20} className="ep-group-icon" aria-hidden /><span className="ep-group-text"><strong style={{ whiteSpace: "normal" }}>{text}</strong></span></>;
            return base ? <Link href={pilot?.weight ? base.weight : base.bilan} className="ep-group-row">{inner}<ChevronRight size={18} className="ep-tile-chev" aria-hidden /></Link> : <div className="ep-group-row">{inner}</div>;
          })()}
          {pilot?.competition && (
            <div className="ep-group-row"><Target size={20} className="ep-group-icon" aria-hidden /><span className="ep-group-text"><strong>{pilot.competition.label}</strong></span><span className="ep-group-side">{inDays(pilot.competition.days)}</span></div>
          )}
        </div>
      )}

      {phases.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head">
            <h2>{t("Les phases")}</h2>
            {canEdit && <button type="button" onClick={() => setEditing(true)}>{t("Modifier")}</button>}
          </div>
          <div className="ep-group">
            {phases.map((p) => {
              const current = p.start_date <= today && p.end_date >= today;
              const done = p.end_date < today;
              return (
                <Row key={p.id} {...row} className="ep-group-row" data-me={current || undefined}>
                  <span className="ep-dot" style={{ background: (PHASE_COLORS[p.type as keyof typeof PHASE_COLORS] ?? PHASE_COLORS.custom).solid }} aria-hidden />
                  <span className="ep-group-text">
                    <strong>{p.label}</strong>
                    <small>{t("{a} au {b}", { a: short(p.start_date), b: short(p.end_date) })}</small>
                    {p.notes && <small>{p.notes}</small>}
                  </span>
                  <span className="ep-group-side">{current ? t("En cours") : done ? <Check size={18} aria-label={t("Terminée")} /> : `${weeksOf(p)} ${t("sem.")}`}</span>
                </Row>
              );
            })}
          </div>
        </section>
      )}

      {objectives.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head">
            <h2>{t("Les objectifs")}</h2>
            {canEdit && phases.length === 0 && <button type="button" onClick={() => setEditing(true)}>{t("Modifier")}</button>}
          </div>
          <div className="ep-group">
            {objectives.map((o) => {
              const left = diffDaysIso(today, o.target_date);
              const weighed = o.type === "weight" && !o.is_achieved && pilot?.latest ? t("{kg} kg à ta dernière pesée", { kg: frNumber(pilot.latest.kg) }) : null;
              return (
                <Row key={o.id} {...row} className="ep-group-row">
                  {o.is_achieved ? <Check size={20} className="ep-group-icon" style={{ color: "var(--ep-ok)" }} aria-label={t("Atteint")} /> : <Target size={20} className="ep-group-icon" aria-hidden />}
                  <span className="ep-group-text">
                    <strong>{o.label || t("Objectif")}</strong>
                    <small>{o.is_achieved ? t("Atteint") : left >= 0 ? `${day(o.target_date)}, ${inDays(left)}` : day(o.target_date)}</small>
                    {weighed && base && <small>{weighed}</small>}
                  </span>
                  {o.target_value != null && <span className="ep-group-side">{frNumber(Number(o.target_value))} {o.target_unit ?? ""}</span>}
                </Row>
              );
            })}
          </div>
        </section>
      )}
      {canEdit && phases.length === 0 && objectives.length === 0 && <button type="button" className="ep-btn-secondary" onClick={() => setEditing(true)}>{t("Modifier")}</button>}
    </div>
  );
}
