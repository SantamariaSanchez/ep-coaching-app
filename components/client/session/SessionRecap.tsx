"use client";

import { ChevronDown, ListChecks, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useT } from "@/components/i18n/I18nProvider";
import { ENERGY_WORDS, FEELING_WORDS, spanOf, wordFor, type FirstLift, type RecapLift, type RecapSet } from "@/lib/session-recap";
import TellSomeone from "@/components/client/session/TellSomeone";
import BackLink from "@/components/ui/BackLink";
import { SessionSetsBreakdown, type BreakdownSet } from "@/components/ui/SessionHistoryCard";
import { frNumber } from "@/lib/fr-number";

const setText = (s: RecapSet) => [s.weight != null && `${frNumber(s.weight)} kg`, s.reps != null && (s.weight != null ? `× ${s.reps}` : `${s.reps} reps`)].filter(Boolean).join(" ");

/** Une réponse d'un doigt, facultative : un 2e appui l'enlève. */
function Words({ legend, words, value, onChange }: { legend: string; words: readonly string[]; value: number | null; onChange: (v: number | null) => void }) {
  const t = useT();
  return (
    <fieldset className="ep-field">
      <legend>{legend}</legend>
      <div className="ep-scale" data-words="">
        {words.map((w, i) => (
          <button key={w} type="button" aria-pressed={value === i + 1} onClick={() => onChange(value === i + 1 ? null : i + 1)}>{t(w)}</button>
        ))}
      </div>
    </fieldset>
  );
}

export interface SessionRecapProps {
  title: string;
  backHref: string;
  /** Séance déjà enregistrée : on relit, on ne saisit plus. */
  done: boolean;
  date: string;
  minutes: number | null;
  setCount: number;
  lifts: RecapLift[];
  /** Rien n'a monté aujourd'hui : d'où elle part (liftsSinceFirst). */
  sinceFirst: FirstLift[];
  /** Aucun exercice n'a encore d'historique : rien à comparer. */
  firstTime: boolean;
  shareHref: string | null;
  sets: BreakdownSet[];
  videoUrlFor: (s: BreakdownSet) => string | null;
  muscles: [string, number][];
  /** Niveau de suivi Simple : une seule question. */
  askEnergy: boolean;
  feeling: number | null;
  energy: number | null;
  notes: string;
  onFeeling: (v: number | null) => void;
  onEnergy: (v: number | null) => void;
  onNotes: (v: string) => void;
  error: string | null;
  busy: boolean;
  onSave: () => void;
  onBack: () => void;
  onCancel: () => void;
  /** Seulement le jour même. */
  onReopen: (() => void) | null;
}

export default function SessionRecap(p: SessionRecapProps) {
  const t = useT();
  const span = (days: number) => {
    const { count, unit } = spanOf(days);
    return (unit === "mois" ? t("en {n} mois") : t("en {n} semaines")).replace("{n}", String(count));
  };
  // Le même temps partout se dit 1 seule fois, dans le titre.
  const spans = new Set(p.sinceFirst.map((l) => span(l.days)));
  const words = [wordFor(FEELING_WORDS, p.feeling), wordFor(ENERGY_WORDS, p.energy)];
  const breakdown = (
    <>
      {p.muscles.length > 0 && (
        <p className="ep-note" style={{ marginBottom: 14 }}>{p.muscles.map(([m, n]) => `${m} ${n}`).join(" · ")}</p>
      )}
      <SessionSetsBreakdown sets={p.sets} videoUrlFor={p.videoUrlFor} />
    </>
  );

  return (
    <div className="page-transition ep-page-medium ep-stack ep-recap" data-done={p.done || undefined}>
      {p.done && <BackLink fallback={p.backHref} label="Séances" />}
      <section className="ep-hero" data-quiet={p.done || undefined}>
        <div className="ep-hero-text">
          <span className="ep-hero-kicker">{p.done ? p.date : p.setCount > 0 ? t("Bravo, c'est fait") : t("Aucune série validée")}</span>
          <h1 className="ep-hero-title">{p.title}</h1>
          <span className="ep-hero-meta">
            <span>{p.setCount} {p.setCount > 1 ? t("séries") : t("série")}</span>
            {!!p.minutes && <span>{p.minutes} min</span>}
          </span>
        </div>
      </section>

      {p.lifts.length > 0 && (
        <section className="ep-tile">
          <h2 className="ep-tile-title">{t("Mieux que la dernière fois")}</h2>
          <ul className="ep-lifts" style={{ marginTop: 8 }}>
            {p.lifts.map((l) => (
              <li key={l.name}>
                <span>{l.name}</span>
                <span style={{ whiteSpace: "nowrap" }}><s>{setText(l.from)}</s> <strong>{setText(l.to)}</strong></span>
              </li>
            ))}
          </ul>
          {p.shareHref && <Link href={p.shareHref} className="ep-tile-link">{t("Partager")}</Link>}
        </section>
      )}
      {p.sinceFirst.length > 0 && (
        <section className="ep-tile">
          <h2 className="ep-tile-title">{spans.size === 1 ? t("Ce que t'as gagné") + " " + [...spans][0] : t("Regarde d'où tu pars")}</h2>
          <ul className="ep-lifts" style={{ marginTop: 8 }}>
            {p.sinceFirst.map((l) => (
              <li key={l.name}>
                <span>{l.name}{spans.size > 1 && <small>{span(l.days)}</small>}</span>
                <span style={{ whiteSpace: "nowrap" }}><s>{setText(l.from)}</s> <strong>{setText(l.to)}</strong></span>
              </li>
            ))}
          </ul>
          <TellSomeone name={p.sinceFirst[0].name} from={setText(p.sinceFirst[0].from)} to={setText(p.sinceFirst[0].to)} />
        </section>
      )}
      {!p.done && p.firstTime && p.setCount > 0 && (
        <p className="ep-tile ep-note">{t("Tes poids sont notés. La prochaine fois, tu verras ici ce qui a monté.")}</p>
      )}
      {!p.done && !p.firstTime && p.lifts.length === 0 && p.sinceFirst.length === 0 && p.setCount > 0 && (
        <p className="ep-tile ep-note">{t("Ça monte pas à chaque fois, et c'est normal. T'étais là, ta séance compte.")}</p>
      )}

      {p.done ? (
        <>
          {(words.some(Boolean) || p.notes) && (
            <section className="ep-tile">
              {words.some(Boolean) && (
                <dl className="ep-kv">
                  {words[0] && <div><dt>{t("Ressenti")}</dt><dd>{t(words[0])}</dd></div>}
                  {words[1] && <div><dt>{t("Énergie")}</dt><dd>{t(words[1])}</dd></div>}
                </dl>
              )}
              {p.notes && <p className="ep-note" style={{ display: "block", whiteSpace: "pre-wrap", overflowWrap: "anywhere", marginTop: words.some(Boolean) ? 14 : 0 }}>{p.notes}</p>}
            </section>
          )}
          {p.sets.length > 0 && <section className="ep-tile">{breakdown}</section>}
          {p.onReopen && (
            <button type="button" className="ep-btn-secondary" style={{ width: "100%" }} disabled={p.busy} onClick={p.onReopen}>
              <RotateCcw size={18} aria-hidden /> {t("Rouvrir la séance")}
            </button>
          )}
        </>
      ) : (
        <>
          <section className="ep-tile ep-form">
            <Words legend={t("C'était comment ?")} words={FEELING_WORDS} value={p.feeling} onChange={p.onFeeling} />
            {p.askEnergy && <Words legend={t("Ton énergie")} words={ENERGY_WORDS} value={p.energy} onChange={p.onEnergy} />}
            <textarea
              className="ep-input ep-autogrow"
              rows={1}
              value={p.notes}
              onChange={(e) => p.onNotes(e.target.value)}
              placeholder={t("Une note, une douleur…")}
              aria-label={t("Note de séance")}
            />
          </section>
          {p.sets.length > 0 && (
            <details className="ep-disclosure">
              <summary>
                <span className="ep-disclosure-icon" aria-hidden><ListChecks size={20} strokeWidth={1.9} /></span>
                <span className="ep-disclosure-text">{t("Revoir mes séries")}</span>
                <ChevronDown size={18} className="ep-disclosure-chev" aria-hidden />
              </summary>
              <div style={{ paddingBottom: 18 }}>{breakdown}</div>
            </details>
          )}
          {p.error && <p role="alert" className="ep-note" data-strong="">{t(p.error)}</p>}
          <button type="button" className="ep-btn-primary" style={{ width: "100%", minHeight: 56 }} disabled={p.busy} onClick={p.onSave}>
            {p.busy ? t("Enregistrement…") : t("Enregistrer la séance")}
          </button>
          <div className="ep-recap-more">
            <button type="button" disabled={p.busy} onClick={p.onBack}><RotateCcw size={16} aria-hidden /> {t("Reprendre la séance")}</button>
            <button type="button" disabled={p.busy} onClick={p.onCancel}><Trash2 size={16} aria-hidden /> {t("Supprimer")}</button>
          </div>
        </>
      )}
    </div>
  );
}
