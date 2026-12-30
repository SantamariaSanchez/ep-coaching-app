"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import type { SessionLine } from "@/lib/first-session";

/** Une vraie séance fabriquée par l'appli, visible avant de donner son email. */
export default function FirstSession({ sample }: { sample: { salle: SessionLine[]; maison: SessionLine[] } }) {
  const t = useT();
  const [place, setPlace] = useState<"salle" | "maison">("salle");
  const lines = sample[place];
  if (!lines.length) return null;

  return (
    <section className="ep-first" aria-label={t("Exemple de première séance")}>
      <div role="group">
        {([["salle", "En salle"], ["maison", "Chez toi"]] as const).map(([v, label]) => (
          <button key={v} type="button" aria-pressed={place === v} onClick={() => setPlace(v)}>{t(label)}</button>
        ))}
      </div>
      <SessionList lines={lines.slice(0, 3)} />
    </section>
  );
}

export function SessionList({ lines }: { lines: SessionLine[] }) {
  const t = useT();
  return (
    <ol className="ep-first-list">
      {lines.map((l) => (
        <li key={l.name}>
          <span><b>{t(l.name)}</b>{l.how && <small>{t(l.how)}</small>}</span>
          <em>{l.sets} × {l.reps}</em>
        </li>
      ))}
    </ol>
  );
}
