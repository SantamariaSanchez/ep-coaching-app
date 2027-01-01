"use client";

import { useRef, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { PREP_QUESTIONS } from "@/lib/audit-prep";
import { saveAuditPrep } from "./actions";

// Une question à la fois, « Passer » toujours visible, et chaque réponse est
// gardée tout de suite : si elle s'arrête à la 2e, Emmanuel a déjà les 2.
export default function PrepForm({ token, initial }: { token: string; initial: Record<string, string> }) {
  const [values, setValues] = useState<Record<string, string>>(initial);
  // Quand elle revient, on reprend après sa dernière réponse.
  const [at, setAt] = useState(() => PREP_QUESTIONS.findLastIndex((q) => initial[q.key]) + 1);
  const [error, setError] = useState<string | null>(null);
  const saved = useRef(JSON.stringify(initial));
  const q = PREP_QUESTIONS[at];

  function go(next: number, all = values) {
    setAt(next);
    const now = JSON.stringify(all);
    if (now === saved.current || !Object.values(all).some((v) => v.trim())) return;
    setError(null);
    saveAuditPrep(token, all)
      .then((res) => { if ("error" in res) setError(res.error); else saved.current = now; })
      .catch(() => setError("Pas encore enregistré, vérifie ta connexion."));
  }

  if (!q) {
    const lines = PREP_QUESTIONS.filter((x) => values[x.key]?.trim());
    return (
      <div className="gd-prep">
        <h2>{lines.length ? "C'est noté, merci" : "On en parle pendant l'appel"}</h2>
        {error && <p className="ep-auth-error" role="alert">{error}</p>}
        <div className="gd-asks">
          {PREP_QUESTIONS.map((x, i) => (
            <button key={x.key} type="button" onClick={() => setAt(i)}>
              <span>{x.label}<small>{values[x.key]?.trim() || "Pas répondu"}</small></span>
              {values[x.key]?.trim() && <Check size={18} aria-hidden />}
            </button>
          ))}
        </div>
      </div>
    );
  }

  function pick(choice: string) {
    const all = { ...values, [q.key]: choice };
    setValues(all);
    go(at + 1, all);
  }

  const filled = !!values[q.key]?.trim();
  return (
    <form className="gd-prep" onSubmit={(e) => { e.preventDefault(); go(at + 1); }}>
      <div className="gd-prep-top">
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Question précédente"><ArrowLeft size={20} /></button>
        <div className="ep-q-progress" role="progressbar" aria-valuemin={1} aria-valuemax={PREP_QUESTIONS.length} aria-valuenow={at + 1} aria-label={`Question ${at + 1} sur ${PREP_QUESTIONS.length}`}>
          {PREP_QUESTIONS.map((x, i) => <i key={x.key} style={{ "--p": i <= at ? 1 : 0 } as React.CSSProperties} />)}
        </div>
      </div>
      {q.choices ? (
        <div key={q.key} className="ep-q-body ep-q">
          <h2 id="prep-q">{q.label}</h2>
          <div className="ep-q-chips" role="radiogroup" aria-labelledby="prep-q">
            {q.choices.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={values[q.key] === c} onClick={() => pick(c)}>{c}</button>
            ))}
          </div>
        </div>
      ) : <label key={q.key} className="ep-q-body">
        <h2>{q.label}</h2>
        <textarea
          value={values[q.key] ?? ""}
          onChange={(e) => setValues((v) => ({ ...v, [q.key]: e.target.value }))}
          maxLength={q.max}
          rows={3}
          placeholder={q.placeholder}
        />
      </label>}
      {error && <p className="ep-auth-error" role="alert">{error}</p>}
      <button type="submit" className={filled ? "ep-btn-primary" : "gd-skip"}>{filled ? (at + 1 === PREP_QUESTIONS.length ? "Envoyer" : "Suivant") : "Passer"}</button>
    </form>
  );
}
