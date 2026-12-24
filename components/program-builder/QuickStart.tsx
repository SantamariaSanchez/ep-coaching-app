"use client";

// Remplir un programme sur mesure : quatre réglages sur un seul écran, les
// séances arrivent complètes, on ajuste après.

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import type { TrainingAccess } from "@/lib/plan-generator";
import type { TrainingLevel } from "@/lib/coaching-knowledge";

export interface QuickAnswers {
  sessions: number;
  level: TrainingLevel;
  access: TrainingAccess;
  minutes: number;
}

const LEVELS: { key: TrainingLevel; label: string }[] = [
  { key: "debutant", label: "Débutante" },
  { key: "intermediaire", label: "1 à 2 ans" },
  { key: "avance", label: "3 ans et +" },
];
const PLACES: { key: TrainingAccess; label: string }[] = [
  { key: "salle", label: "Salle" },
  { key: "domicile_equipe", label: "Maison équipée" },
  { key: "domicile_minimal", label: "Sans matériel" },
];

export default function QuickStart({ initial, self, busy, onCreate }: {
  initial: QuickAnswers;
  self: boolean;
  busy: boolean;
  onCreate: (a: QuickAnswers) => void;
}) {
  const t = useT();
  const [a, setA] = useState(initial);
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
      {row(t("Minutes par séance"), [45, 60, 75, 90].map((n) => ({ key: n, label: String(n) })), a.minutes, (minutes) => setA({ ...a, minutes }))}
      {row(self ? t("Ton niveau") : t("Son niveau"), LEVELS.map((l) => ({ key: l.key, label: t(l.label) })), a.level, (level) => setA({ ...a, level }))}
      {row(t("Lieu"), PLACES.map((l) => ({ key: l.key, label: t(l.label) })), a.access, (access) => setA({ ...a, access }))}
      <button type="button" disabled={busy} onClick={() => onCreate(a)} className="ep-btn-primary w-full">{busy ? t("Un instant…") : t("Créer mes {n} séances", { n: a.sessions })}</button>
    </div>
  );
}
