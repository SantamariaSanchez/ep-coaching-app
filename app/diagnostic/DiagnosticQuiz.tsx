"use client";

// Quiz public /diagnostic (logique pure dans lib/diagnostic.ts) : 6 questions,
// contact laissé avant le résultat (le lead entre dans le CRM comme un guide,
// avec le guide recommandé), puis résultat, guide et audit. En niveau
// « stop » de lib/eating-safety.ts : message d'orientation, pas d'audit.
import { useState } from "react";
import Link from "next/link";
import { DIAGNOSTIC_QUESTIONS, computeDiagnostic, type DiagnosticAnswers } from "@/lib/diagnostic";
import { EATING_STOP_TITLE, EATING_STOP_MESSAGE, EATING_WATCH_MESSAGE } from "@/lib/eating-safety";
import { normalizeLeadPlatform, type LeadOriginInput } from "@/lib/lead-origin";
import { readRememberedContact, rememberContact } from "@/lib/lead-contact";

type SubmitLead = (slug: string, email: string, phone: string, origin?: LeadOriginInput | null) => Promise<{ error?: string }>;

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

const card: React.CSSProperties = {
  background: "rgba(var(--ep-ink-rgb),0.03)",
  border: "1px solid rgba(var(--ep-ink-rgb),0.08)",
  borderRadius: 16,
  padding: 20,
};

export default function DiagnosticQuiz({ submitLead }: { submitLead: SubmitLead }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<DiagnosticAnswers>({});
  const [email, setEmail] = useState(() => readRememberedContact()?.email ?? "");
  const [phone, setPhone] = useState(() => readRememberedContact()?.phone ?? "");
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
    const res = await submitLead(result.guideSlug, email, phone, readOrigin());
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    rememberContact(email, phone);
    setDone(true);
  }

  return (
    <main style={{ maxWidth: 560, margin: "0 auto", padding: "24px 16px 64px" }}>
      <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--ep-accent)" }}>
        Diagnostic gratuit
      </span>
      <h1 style={{ fontSize: 26, fontWeight: 900, color: "var(--ep-ink)", lineHeight: 1.2, margin: "6px 0 8px" }}>
        Pourquoi tu perds pas ton gras ?
      </h1>
      <p style={{ fontSize: 14, color: "rgba(var(--ep-ink-rgb),0.6)", lineHeight: 1.6, margin: "0 0 20px" }}>
        6 questions, 1 minute. Tu sais exactement ce qui te bloque et quoi faire en premier.
      </p>

      {q && (
        <div style={card}>
          <p style={{ fontSize: 11, color: "rgba(var(--ep-ink-rgb),0.45)", margin: "0 0 8px", fontVariantNumeric: "tabular-nums" }}>
            Question {step + 1} / {total}
          </p>
          <div style={{ height: 4, borderRadius: 4, background: "rgba(var(--ep-ink-rgb),0.08)", marginBottom: 16 }}>
            <div style={{ height: 4, borderRadius: 4, background: "var(--ep-accent)", width: `${(step / total) * 100}%`, transition: "width 200ms ease" }} />
          </div>
          <h2 style={{ fontSize: 17, fontWeight: 800, color: "var(--ep-ink)", lineHeight: 1.35, margin: "0 0 14px" }}>{q.question}</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {q.options.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => choose(o.value)}
                style={{
                  textAlign: "left", padding: "14px 16px", borderRadius: 12, fontSize: 14, fontWeight: 600,
                  color: "var(--ep-ink)", background: "rgba(var(--ep-ink-rgb),0.04)",
                  border: "1px solid rgba(var(--ep-ink-rgb),0.12)", cursor: "pointer", minHeight: 48,
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              style={{ marginTop: 14, background: "none", border: "none", color: "rgba(var(--ep-ink-rgb),0.5)", fontSize: 13, cursor: "pointer", padding: "8px 0" }}
            >
              ← Question précédente
            </button>
          )}
        </div>
      )}

      {result && !done && (
        <div style={card}>
          <h2 style={{ fontSize: 17, fontWeight: 800, color: "var(--ep-ink)", margin: "0 0 6px" }}>Ton résultat est prêt</h2>
          <p style={{ fontSize: 13.5, color: "rgba(var(--ep-ink-rgb),0.6)", lineHeight: 1.6, margin: "0 0 14px" }}>
            Laisse ton email : tu vois ton résultat tout de suite et tu reçois le guide gratuit qui va avec.
          </p>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <input
              type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none"
              value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="Ton email" aria-label="Ton email" className="ep-input"
            />
            <input
              type="tel" name="tel" autoComplete="tel" inputMode="tel"
              value={phone} onChange={(e) => setPhone(e.target.value)}
              placeholder="Ou ton numéro (optionnel si email rempli)" aria-label="Ou ton numéro" className="ep-input"
            />
            {error && <p style={{ fontSize: 12, color: "var(--ep-pink)", margin: 0 }}>{error}</p>}
            <button type="submit" disabled={submitting} className="ep-btn-primary" style={{ height: 48, fontSize: 13 }}>
              {submitting ? "..." : "Voir mon résultat"}
            </button>
            <p style={{ fontSize: 10.5, color: "rgba(var(--ep-ink-rgb),0.35)", textAlign: "center", margin: 0 }}>
              Aucun spam. Tu te désinscris quand tu veux.
            </p>
          </form>
        </div>
      )}

      {result && done && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {result.safety === "stop" ? (
            <div style={card}>
              <h2 style={{ fontSize: 18, fontWeight: 900, color: "var(--ep-ink)", margin: "0 0 8px" }}>{EATING_STOP_TITLE}</h2>
              <p style={{ fontSize: 14, color: "rgba(var(--ep-ink-rgb),0.7)", lineHeight: 1.65, margin: 0 }}>{EATING_STOP_MESSAGE}</p>
            </div>
          ) : (
            <div style={card}>
              <h2 style={{ fontSize: 18, fontWeight: 900, color: "var(--ep-ink)", margin: "0 0 8px" }}>{result.title}</h2>
              <p style={{ fontSize: 14, color: "rgba(var(--ep-ink-rgb),0.7)", lineHeight: 1.65, margin: 0 }}>{result.explanation}</p>
              {result.safety === "watch" && (
                <p style={{ fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.55)", lineHeight: 1.6, margin: "12px 0 0" }}>{EATING_WATCH_MESSAGE}</p>
              )}
            </div>
          )}

          <Link href={`/ressources/${result.guideSlug}`} className="ep-btn-primary" style={{ height: 48, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
            Lire mon guide gratuit
          </Link>

          {result.showAudit && (
            <div style={card}>
              <h3 style={{ fontSize: 15, fontWeight: 800, color: "var(--ep-ink)", margin: "0 0 6px" }}>Tu veux qu&apos;on regarde ton cas ensemble ?</h3>
              <p style={{ fontSize: 13.5, color: "rgba(var(--ep-ink-rgb),0.6)", lineHeight: 1.6, margin: "0 0 12px" }}>
                30 minutes en visio, offertes. On regarde où t&apos;en es, ce qui te bloque, et tu repars avec ta roadmap, que tu bosses avec moi ou pas.
              </p>
              <a href={auditHref()} className="ep-btn-primary" style={{ height: 46, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
                Réserver mon Audit Stratégique
              </a>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
