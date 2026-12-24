"use client";

// Créer un programme en quatre réponses (24/12, « hyper bien fait et simple
// à utiliser ») : on répond, les séances arrivent complètes, on ajuste après.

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
  { key: "debutant", label: "Je débute" },
  { key: "intermediaire", label: "Un an ou deux" },
  { key: "avance", label: "Plus que ça" },
];
const PLACES: { key: TrainingAccess; label: string }[] = [
  { key: "salle", label: "En salle" },
  { key: "domicile_equipe", label: "Maison équipée" },
  { key: "domicile_minimal", label: "Sans matériel" },
];

export default function QuickStart({ initial, self, busy, onCreate, onBlank, templates, onTemplate }: {
  initial: QuickAnswers;
  self: boolean;
  busy: boolean;
  onCreate: (a: QuickAnswers) => void;
  onBlank: (sessions: number) => void;
  templates: { id: string; name: string; sessions: number }[];
  onTemplate: (id: string) => void;
}) {
  const t = useT();
  const [a, setA] = useState(initial);
  const row = <T,>(title: string, options: { key: T; label: string }[], value: T, pick: (v: T) => void) => (
    <section>
      <h3 className="ep-food-h">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => <button key={String(o.key)} type="button" aria-pressed={value === o.key} onClick={() => pick(o.key)} className="ep-chip" style={{ background: value === o.key ? undefined : "var(--ep-field)" }}>{o.label}</button>)}
      </div>
    </section>
  );
  return (
    <div className="ep-form">
      {row(self ? t("Combien de séances tu tiens vraiment par semaine ?") : t("Combien de séances par semaine ?"), [2, 3, 4, 5, 6].map((n) => ({ key: n, label: String(n) })), a.sessions, (sessions) => setA({ ...a, sessions }))}
      {row(self ? t("Tu t'entraînes depuis ?") : t("Son niveau"), LEVELS.map((l) => ({ key: l.key, label: t(l.label) })), a.level, (level) => setA({ ...a, level }))}
      {row(t("Où ?"), PLACES.map((l) => ({ key: l.key, label: t(l.label) })), a.access, (access) => setA({ ...a, access }))}
      {row(t("Le temps par séance"), [45, 60, 75, 90].map((n) => ({ key: n, label: `${n} min` })), a.minutes, (minutes) => setA({ ...a, minutes }))}
      <div className="flex flex-col gap-2">
        <button type="button" disabled={busy} onClick={() => onCreate(a)} className="ep-btn-primary w-full">{busy ? t("Un instant…") : t("Créer mes {n} séances", { n: a.sessions })}</button>
        <button type="button" onClick={() => onBlank(a.sessions)} className="ep-btn-secondary w-full">{t("Partir de séances vides")}</button>
      </div>
      {templates.length > 0 && (
        <section>
          <h3 className="ep-food-h">{t("Ou un de tes modèles")}</h3>
          <ul className="ep-group">
            {templates.map((m) => (
              <li key={m.id}><button type="button" onClick={() => onTemplate(m.id)} className="ep-food-pick"><span className="ep-group-text"><strong>{m.name}</strong><small>{m.sessions} {t("séances")}</small></span></button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
