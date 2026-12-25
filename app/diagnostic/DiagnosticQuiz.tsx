"use client";

// Quiz public /diagnostic (logique pure dans lib/diagnostic.ts) : 6 questions,
// contact laissé avant le résultat, puis résultat, appli et audit. Aucun guide
// (règle du 25/12/2026). En niveau « stop » de lib/eating-safety.ts : message
// d'orientation tout de suite, sans email demandé, sans audit.
import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import SatinPage from "@/components/public/SatinPage";
import { DIAGNOSTIC_QUESTIONS, computeDiagnostic, type DiagnosticAnswers } from "@/lib/diagnostic";
import { EATING_STOP_TITLE, EATING_STOP_MESSAGE, EATING_WATCH_PUBLIC } from "@/lib/eating-safety";
import { normalizeLeadPlatform, type LeadOriginInput } from "@/lib/lead-origin";
import { readRememberedContact, rememberContact } from "@/lib/lead-contact";

type SubmitDiagnostic = (answers: DiagnosticAnswers, email: string, origin?: LeadOriginInput | null) => Promise<{ error?: string }>;

function readOrigin(): LeadOriginInput {
  try {
    const params = new URLSearchParams(window.location.search);
    const platform = normalizeLeadPlatform(params.get("src"));
    let referrer: string | null = null;
    if (document.referrer) {
      const host = new URL(document.referrer).hostname;
      if (host !== window.location.hostname) referrer = host.slice(0, 120);
    }
    return { platform, referrer };
  } catch {
    return {};
  }
}

function auditHref(): string {
  try {
    const platform = normalizeLeadPlatform(new URLSearchParams(window.location.search).get("src"));
    const map: Record<string, string> = { instagram: "instagram", youtube: "youtube", tiktok: "tiktok", linkedin: "linkedin", email: "mail", threads: "threads", whatsapp: "whatsapp" };
    return `/s/${platform && map[platform] ? map[platform] : "instagram"}/audit`;
  } catch {
    return "/s/instagram/audit";
  }
}

export default function DiagnosticQuiz({ submitDiagnostic }: { submitDiagnostic: SubmitDiagnostic }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<DiagnosticAnswers>({});
  const [email, setEmail] = useState(() => readRememberedContact()?.email ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const total = DIAGNOSTIC_QUESTIONS.length;
  const q = DIAGNOSTIC_QUESTIONS[step];
  const result = step >= total ? computeDiagnostic(answers) : null;

  function choose(value: string) {
    setAnswers((a) => ({ ...a, [q.id]: value }));
    setStep((s) => s + 1);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!result) return;
    setSubmitting(true);
    setError(null);
    const res = await submitDiagnostic(answers, email, readOrigin()).catch(() => ({ error: "Erreur inattendue, réessaie." }));
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    rememberContact(email, readRememberedContact()?.phone ?? "");
    setDone(true);
  }

  if (q) {
    return (
      <SatinPage back title="Pourquoi tu perds pas ton gras ?" line="6 questions, 1 minute, et tu sais par quoi commencer.">
        <div className="gd-quiz">
          <div className="gd-bar"><i style={{ width: `${((step + 1) / total) * 100}%` }} /><span>{step + 1}/{total}</span></div>
          <h2>{q.question}</h2>
          {q.options.map((o) => (
            <button key={o.value} type="button" onClick={() => choose(o.value)}>{o.label}<ChevronRight size={20} aria-hidden /></button>
          ))}
        </div>
        {step > 0 && <button type="button" className="gd-prev" onClick={() => setStep((s) => s - 1)}><ChevronLeft size={20} aria-hidden />Question d&apos;avant</button>}
      </SatinPage>
    );
  }

  if (!result) return null;

  const stop = result.safety === "stop";
  if (!done && !stop) {
    return (
      <SatinPage back title="Ton résultat est prêt" line="Tu le vois tout de suite, et tu le reçois aussi par email.">
        <form onSubmit={handleSubmit} className="gd-form">
          <label className="ep-af">
            <span>Ton email</span>
            <input type="email" name="email" required autoComplete="email" inputMode="email" autoCapitalize="none" enterKeyHint="go" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ton@email.com" />
          </label>
          {error && <p className="ep-auth-error" role="alert">{error}</p>}
          <button type="submit" disabled={submitting} className="ep-btn-primary">{submitting ? "Ouverture…" : "Voir mon résultat"}</button>
          <p className="gd-under">Aucun spam, tu te désinscris quand tu veux.</p>
        </form>
        <button type="button" className="gd-prev" onClick={() => setStep(total - 1)}><ChevronLeft size={20} aria-hidden />Question d&apos;avant</button>
      </SatinPage>
    );
  }

  return (
    <SatinPage back title={stop ? EATING_STOP_TITLE : result.title}>
      <div className="gd-text">
        <p className="gd-lead">{stop ? EATING_STOP_MESSAGE : result.explanation}</p>
        {result.safety === "watch" && <p className="gd-call">{EATING_WATCH_PUBLIC}</p>}
        {result.week.length > 0 && (
          <section>
            <h2>Cette semaine</h2>
            <ol>{result.week.map((l) => <li key={l}>{l}</li>)}</ol>
          </section>
        )}
      </div>
      {!stop && <Link href="/auth/client" className="ep-btn-primary gd-go">Suivre ma semaine dans l&apos;appli</Link>}
      {result.showAudit && (
        <section className="gd-next">
          <h2>On regarde ton cas ensemble ?</h2>
          <p>30 minutes en visio, sans frais. Tu me montres ta semaine, et tu repars avec ton plan, que tu continues avec moi ou pas.</p>
          <a href={auditHref()} className="gd-btn">Choisir un créneau</a>
        </section>
      )}
    </SatinPage>
  );
}
