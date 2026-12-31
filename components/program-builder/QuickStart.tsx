"use client";

// Remplir un programme sur mesure : quatre réglages sur un seul écran, les
// séances arrivent complètes, on ajuste après.

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import type { TrainingAccess } from "@/lib/plan-generator";
import { comfortableSessions } from "@/lib/training-adherence";
import { PRIORITY_MUSCLE_RULES, type TrainingLevel } from "@/lib/coaching-knowledge";

export interface QuickAnswers {
  sessions: number;
  level: TrainingLevel;
  access: TrainingAccess;
  minutes: number;
  /** Muscles à faire passer en premier, 2 au plus. */
  muscles: string[];
}

const LEVELS: { key: TrainingLevel; label: string }[] = [
  { key: "debutant", label: "Je débute" },
  { key: "intermediaire", label: "1 à 2 ans" },
  { key: "avance", label: "3 ans et +" },
];
const PLACES: { key: TrainingAccess; label: string }[] = [
  { key: "salle", label: "Salle" },
  { key: "domicile_equipe", label: "Maison équipée" },
  { key: "domicile_minimal", label: "Sans matériel" },
];

const MUSCLES = [
  { key: "Fessiers", label: "Fessiers" }, { key: "Quadriceps", label: "Cuisses" }, { key: "Ischio-jambiers", label: "Arrière des cuisses" },
  { key: "Dos", label: "Dos" }, { key: "Épaules", label: "Épaules" }, { key: "Pectoraux", label: "Pecs" },
];

export default function QuickStart({ initial, self, busy, rhythm = null, onCreate }: {
  initial: QuickAnswers;
  /** Ses 4 dernières semaines, pour ne pas partir trop haut. */
  rhythm?: { done28d: number; since28d: boolean } | null;
  self: boolean;
  busy: boolean;
  onCreate: (a: QuickAnswers) => void;
}) {
  const t = useT();
  const [a, setA] = useState(initial);
  const gentle = comfortableSessions(a.sessions, rhythm);
  const row = <T,>(title: string, options: { key: T; label: string }[], value: T, pick: (v: T) => void) => (
    <section className="ep-quick">
      <h3>{title}</h3>
      <div className="ep-seg" role="radiogroup" aria-label={title}>
        {options.map((o) => <button key={String(o.key)} type="button" role="radio" aria-checked={value === o.key} onClick={() => pick(o.key)}>{o.label}</button>)}
      </div>
    </section>
  );
  return (
    <div className="ep-form">
      <h2 className="ep-sheet-title">{t("Sur mesure")}</h2>
      {row(t("Séances par semaine"), [2, 3, 4, 5, 6].map((n) => ({ key: n, label: String(n) })), a.sessions, (sessions) => setA({ ...a, sessions }))}
      {gentle && (
        <p className="ep-quick-hint" role="status">
          <span>{t(self ? "D'habitude, t'en fais environ {usual} par semaine. Pars sur {n}, tu en ajoutes une quand ça roule." : "D'habitude, environ {usual} par semaine. Pars sur {n}, vous en ajouterez une ensuite.", { usual: gentle.usual, n: gentle.suggested })}</span>
          <button type="button" className="ep-chip" onClick={() => setA({ ...a, sessions: gentle.suggested })}>{t("Mettre {n}", { n: gentle.suggested })}</button>
        </p>
      )}
      {row(t("Minutes par séance"), [30, 45, 60, 75, 90].map((n) => ({ key: n, label: String(n) })), a.minutes, (minutes) => setA({ ...a, minutes }))}
      {row(self ? t("Ton niveau") : t("Son niveau"), LEVELS.map((l) => ({ key: l.key, label: t(l.label) })), a.level, (level) => setA({ ...a, level }))}
      {row(t("Lieu"), PLACES.map((l) => ({ key: l.key, label: t(l.label) })), a.access, (access) => setA({ ...a, access }))}
      <section className="ep-quick">
        <h3>{t("En priorité, 2 au plus")}</h3>
        <div className="ep-chips" style={{ flexWrap: "wrap" }}>
          {MUSCLES.map((m) => {
            const on = a.muscles.includes(m.key);
            return <button key={m.key} type="button" className="ep-chip" aria-pressed={on} onClick={() => setA({ ...a, muscles: on ? a.muscles.filter((x) => x !== m.key) : [...a.muscles, m.key].slice(-PRIORITY_MUSCLE_RULES.max) })}>{t(m.label)}</button>;
          })}
        </div>
      </section>
      <button type="button" disabled={busy} onClick={() => onCreate(a)} className="ep-btn-primary w-full">{busy ? t("Un instant…") : t("Créer mes {n} séances", { n: a.sessions })}</button>
    </div>
  );
}
