"use client";

import { useState } from "react";
import Link from "next/link";
import { ARRIVAL_DRAFT, loadDraft, saveDraft } from "@/lib/onboarding-draft";
import type { SampleWeek } from "@/lib/first-session";

const PLACES = [["salle", "En salle"], ["domicile_minimal", "Chez toi"]] as const;

/** Sa semaine se fait sous ses doigts, avant l'email. Ses choix l'attendent dans les questions d'arrivée. */
export default function TryProgram({ weeks, note }: { weeks: Record<string, SampleWeek>; note: string }) {
  const [count, setCount] = useState("2");
  const [place, setPlace] = useState<string>("salle");
  const [open, setOpen] = useState(0);
  const week = weeks[`${place}-${count}`] ?? [];

  function touched() {
    try {
      if (sessionStorage.getItem("ep-visit:essai")) return;
      sessionStorage.setItem("ep-visit:essai", "1");
      navigator.sendBeacon?.("/api/public/visit", new Blob([JSON.stringify({ path: "/auth/client/essai", ref: null, utm: sessionStorage.getItem("ep-first-src") })], { type: "application/json" }));
    } catch { /* jamais bloquant */ }
  }
  function keep() {
    const known = loadDraft(ARRIVAL_DRAFT);
    saveDraft(ARRIVAL_DRAFT, { ...(known ?? { at: 0 }), answers: { ...known?.answers, seances: count, lieu: place } });
  }

  return (
    <>
      <div className="lp-try-picks">
        <div role="group" aria-label="Séances par semaine">
          {["2", "3", "4"].map((n) => <button key={n} type="button" aria-pressed={count === n} onClick={() => { setCount(n); setOpen(0); touched(); }}>{n} fois</button>)}
        </div>
        <div role="group" aria-label="Où">
          {PLACES.map(([v, label]) => <button key={v} type="button" aria-pressed={place === v} onClick={() => { setPlace(v); setOpen(0); touched(); }}>{label}</button>)}
        </div>
      </div>
      <div className="lp-try-week" key={`${place}-${count}`} data-n={week.length}>
        {week.map((d, i) => (
          <section key={d.day} data-open={open === i || undefined}>
            <h3><button type="button" aria-expanded={open === i} onClick={() => { setOpen(i); touched(); }}><small>Séance {i + 1}</small>{d.day}</button></h3>
            <ul>{d.lines.map(([name, dose]) => <li key={name}><span>{name}</span><em>{dose}</em></li>)}</ul>
          </section>
        ))}
      </div>
      <div className="lp-start">
        <Link href="/auth/client" className="lp-btn lp-btn--lg" onClick={keep}>Garder ce programme</Link>
        <p className="lp-note">{note}</p>
      </div>
    </>
  );
}
