"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check, Mail, ChevronRight, Sparkles, ArrowRight, Clock, Zap,
  type LucideIcon,
} from "lucide-react";
import { createClientSupabase } from "@/lib/supabase-client";
import type { LeadMagnet, GuideMagnet, ChecklistMagnet, QuizMagnet } from "@/lib/lead-magnets";
import type { GuideTeaser } from "@/lib/guide-access";
import { getMagnetIcon } from "@/components/ressources/lead-magnet-icons";
import { normalizeLeadPlatform, UUID_RE, type LeadOriginInput } from "@/lib/lead-origin";
import { readRememberedContact, rememberContact } from "@/lib/lead-contact";
import { guideBridge } from "@/lib/lead-magnet-bridge";

// Origine du visiteur (voir lib/lead-origin.ts), mémorisée pour la session :
// quelqu'un arrivé par le lien suivi d'une vidéo puis qui ouvre un guide
// suggéré reste crédité à cette vidéo. Un nouveau lien suivi explicite
// remplace l'ancien, un simple referrer ne remplace jamais rien.
const ORIGIN_KEY = "ep-lead-origin";

function captureLeadOrigin(): LeadOriginInput | null {
  if (typeof window === "undefined") return null;
  let stored: LeadOriginInput | null = null;
  try {
    const raw = sessionStorage.getItem(ORIGIN_KEY);
    stored = raw ? (JSON.parse(raw) as LeadOriginInput) : null;
  } catch {
    stored = null;
  }
  const params = new URLSearchParams(window.location.search);
  const platform = normalizeLeadPlatform(params.get("src") ?? params.get("utm_source"));
  const rawScript = params.get("c") ?? params.get("utm_content");
  const scriptId = rawScript && UUID_RE.test(rawScript) ? rawScript : null;
  let referrer: string | null = null;
  try {
    referrer = document.referrer ? new URL(document.referrer).hostname : null;
  } catch {
    referrer = null;
  }
  if (referrer === window.location.hostname) referrer = null;

  let next = stored;
  if (platform || scriptId) next = { platform, scriptId, referrer: referrer ?? stored?.referrer ?? null };
  else if (!stored && referrer) next = { platform: null, scriptId: null, referrer };
  if (next && next !== stored) {
    try {
      sessionStorage.setItem(ORIGIN_KEY, JSON.stringify(next));
    } catch {
      // stockage indisponible : l'origine reste lue depuis l'URL de cette page
    }
  }
  return next;
}

// ── CTA final, identique sur les 3 formats une fois le contenu débloqué ──

// Un membre déjà inscrit (client, coach, peu importe) n'a aucune raison de
// se voir proposer de créer un compte qu'il a déjà — le CTA s'adapte plutôt
// que de traiter tout le monde comme un lead qui découvre l'appli.
function AppCta({ isLoggedIn, isCoach, category }: { isLoggedIn: boolean; isCoach: boolean; category?: string | null }) {
  const t = useT();
  const bridge = guideBridge(category);
  return (
    <div
      style={{
        marginTop: 32,
        padding: "24px 20px",
        borderRadius: 16,
        background: "var(--ep-s1)",
        border: "1px solid rgba(var(--ep-accent-rgb),0.25)",
        textAlign: "center",
      }}
    >
      {isLoggedIn ? (
        <>
          <p style={{ fontSize: 15, fontWeight: 700, color: "var(--ep-ink)", margin: "0 0 6px" }}>
            {t("Retrouve tout ça directement dans l'appli")}
          </p>
          <p style={{ fontSize: 12.5, color: "var(--ep-muted)", lineHeight: 1.6, margin: "0 0 18px" }}>
            {t("Suivi nutrition, programme, road map de progression : tout est déjà là pour toi.")}
          </p>
          <Link
            href={isCoach ? "/dashboard/coach" : "/dashboard/client"}
            className="ep-btn-primary"
            style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 48, padding: "0 28px", fontSize: 13 }}
          >
            {t("Retour à l'appli")}{" "}<ArrowRight size={15} />
          </Link>
        </>
      ) : (
        <>
          <p style={{ fontSize: 15, fontWeight: 700, color: "var(--ep-ink)", margin: "0 0 6px" }}>
            {t(bridge.title)}
          </p>
          <p style={{ fontSize: 12.5, color: "var(--ep-muted)", lineHeight: 1.6, margin: "0 0 18px" }}>
            {t(bridge.text)}
          </p>
          <Link
            href="/diagnostic"
            className="ep-btn-primary"
            style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 48, padding: "0 28px", fontSize: 13 }}
          >
            {t("Faire mon diagnostic")}{" "}<ArrowRight size={15} />
          </Link>
          <p style={{ fontSize: 12, margin: "14px 0 0" }}>
            <Link href="/auth/client" style={{ color: "var(--ep-muted)", textDecoration: "underline" }}>
              {t("Ou crée directement ton compte gratuit")}
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

// ── Formulaire de capture email / téléphone ───────────────────────────────

type Submit = (email: string, newsletterOptIn: boolean) => Promise<{ error?: string; magnet?: LeadMagnet }>;

function CaptureForm({ submit, ctaLabel }: { submit: Submit; ctaLabel: string }) {
  const t = useT();
  // Pré-rempli si ce visiteur a déjà laissé son email ailleurs : il valide,
  // il ne retape pas. Mais il valide pour chaque guide.
  const [email, setEmail] = useState("");
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      const known = readRememberedContact()?.email;
      if (!cancelled && known) setEmail((v) => v || known);
    });
    return () => { cancelled = true; };
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Consentement newsletter distinct du guide (chantier Notion 48) : décoché
  // par défaut, jamais déduit du téléchargement.
  const [newsletter, setNewsletter] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await submit(email, newsletter).catch(() => ({ error: "Erreur inattendue, réessaie." }));
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    rememberContact(email, readRememberedContact()?.phone ?? "");
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ position: "relative" }}>
        <Mail size={14} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--ep-muted)" }} />
        <input
          type="email" name="email" required autoComplete="email" inputMode="email" autoCapitalize="none" enterKeyHint="go"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("Ton email")} aria-label={t("Ton email")}
          className="ep-input"
          style={{ paddingLeft: 38 }}
        />
      </div>
      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 12, lineHeight: 1.4, color: "rgba(var(--ep-ink-rgb),0.7)", cursor: "pointer", padding: "4px 2px", minHeight: 44 }}>
        <input
          type="checkbox"
          checked={newsletter}
          onChange={(e) => setNewsletter(e.target.checked)}
          style={{ width: 18, height: 18, marginTop: 1, flexShrink: 0, accentColor: "var(--ep-accent)" }}
        />
        <span>{t("Je veux aussi recevoir la newsletter : un email court par jour, désinscription en un clic.")}</span>
      </label>
      {error && <p style={{ fontSize: 11.5, color: "var(--ep-pink)", margin: 0 }}>{t(error)}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="ep-btn-primary"
        style={{ height: 48, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
      >
        {submitting ? "..." : ctaLabel}
      </button>
      <p style={{ fontSize: 11, color: "var(--ep-muted)", textAlign: "center", margin: 0 }}>
        {t("Aucun spam. Juste ce contenu, et rien d'autre sans ton accord.")}
      </p>
    </form>
  );
}

// ── En tête commun ─────────────────────────────────────────────────────

function Header({ magnet, Icon, keyword }: { magnet: GuideTeaser; Icon: LucideIcon; keyword?: string }) {
  const t = useT();
  return (
    <div style={{ marginBottom: 28 }}>
      {/* Fil d'Ariane visible, le même que le JSON-LD BreadcrumbList. */}
      <nav aria-label={t("Fil d'Ariane")} style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 12, fontWeight: 600, marginBottom: 16 }}>
        <Link href="/" style={{ color: "var(--ep-muted)", textDecoration: "none", padding: "6px 0" }}>{t("Accueil")}</Link>
        <span aria-hidden style={{ color: "var(--ep-muted)", padding: "6px 0" }}>/</span>
        <span style={{ color: "var(--ep-accent)", padding: "6px 0" }}>{t("Ton guide")}</span>
      </nav>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <div
          style={{
            width: 48, height: 48, borderRadius: 14, flexShrink: 0,
            background: "rgba(var(--ep-ink-rgb),0.06)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >
          <Icon size={22} style={{ color: "var(--ep-accent)" }} strokeWidth={1.8} />
        </div>
        <div>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", color: "rgba(var(--ep-accent-rgb),0.65)" }}>
            {magnet.category}
          </span>
          <p style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "var(--ep-muted)", margin: "2px 0 0" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Clock size={10} /> {magnet.readTime}
            </span>
            {/* Numéro à faire commenter : visible par un coach seulement. */}
            {keyword && <span style={{ fontVariantNumeric: "tabular-nums" }}>#{keyword}</span>}
          </p>
        </div>
      </div>
      <h1 style={{ fontSize: 26, fontWeight: 700, color: "var(--ep-ink)", lineHeight: 1.2, letterSpacing: "-0.01em", margin: "0 0 10px" }}>
        {magnet.title}
      </h1>
      <p style={{ fontSize: 14, color: "var(--ep-muted)", lineHeight: 1.6, margin: 0 }}>{magnet.hook}</p>
    </div>
  );
}

// ── Guide ─────────────────────────────────────────────────────────────

function GuideSection({ s }: { s: GuideMagnet["sections"][number] }) {
  return (
        <div style={{ marginBottom: 22 }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: "var(--ep-ink)", marginBottom: 8 }}>{s.heading}</h2>
          {s.paragraphs.map((p, j) => (
            <p key={j} style={{ fontSize: 13.5, color: "rgba(var(--ep-ink-rgb),0.6)", lineHeight: 1.75, marginBottom: 10 }}>
              {p}
            </p>
          ))}
          {s.callout && (
            <div
              style={{
                display: "flex", gap: 10, alignItems: "flex-start",
                background: "rgba(var(--ep-accent-rgb),0.1)", border: "1px solid rgba(var(--ep-accent-rgb),0.3)",
                borderRadius: 10, padding: "12px 14px", margin: "12px 0",
              }}
            >
              <Zap size={15} style={{ color: "var(--ep-accent)", flexShrink: 0, marginTop: 1 }} />
              <p style={{ fontSize: 13.5, color: "var(--ep-ink)", fontWeight: 700, lineHeight: 1.6, margin: 0 }}>{s.callout}</p>
            </div>
          )}
          {s.actionSteps && s.actionSteps.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
              {s.actionSteps.map((step, k) => (
                <div key={k} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <span
                    style={{
                      flexShrink: 0, width: 22, height: 22, borderRadius: "50%",
                      background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontSize: 11, fontWeight: 700,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    {k + 1}
                  </span>
                  <p style={{ fontSize: 13.5, color: "rgba(var(--ep-ink-rgb),0.8)", lineHeight: 1.65, margin: 0, paddingTop: 1 }}>
                    {step}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
  );
}

function GuideContent({ magnet }: { magnet: GuideMagnet }) {
  return (
    <div>
      <p style={{ fontSize: 14, color: "rgba(var(--ep-ink-rgb),0.7)", lineHeight: 1.7, marginBottom: 24 }}>{magnet.intro}</p>
      {magnet.sections.map((s, i) => <GuideSection key={i} s={s} />)}
      <div style={{ borderTop: "1px solid rgba(var(--ep-accent-rgb),0.15)", paddingTop: 18, marginTop: 8 }}>
        <p style={{ fontSize: 13.5, color: "var(--ep-ink)", fontWeight: 700, lineHeight: 1.7, fontStyle: "italic" }}>
          {magnet.conclusion}
        </p>
      </div>
    </div>
  );
}

// ── Checklist ─────────────────────────────────────────────────────────

function ChecklistContent({ magnet }: { magnet: ChecklistMagnet }) {
  const t = useT();
  const [checked, setChecked] = useState<Set<string>>(new Set());

  function toggle(key: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const total = magnet.groups.reduce((s, g) => s + g.items.length, 0);

  return (
    <div>
      <p style={{ fontSize: 14, color: "rgba(var(--ep-ink-rgb),0.7)", lineHeight: 1.7, marginBottom: 18 }}>{magnet.intro}</p>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ep-muted)" }}>
          {checked.size} / {total}{" "}{t("cochés")}
        </span>
        <div style={{ width: 100, height: 5, borderRadius: 3, background: "rgba(var(--ep-accent-rgb),0.12)", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${(checked.size / total) * 100}%`, background: "var(--ep-accent)", transition: "width 0.3s" }} />
        </div>
      </div>

      {magnet.groups.map((group, gi) => (
        <div key={gi} style={{ marginBottom: 18 }}>
          {group.heading && (
            <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(var(--ep-accent-rgb),0.6)", marginBottom: 8 }}>
              {group.heading}
            </p>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {group.items.map((item, ii) => {
              const key = `${gi}-${ii}`;
              const isChecked = checked.has(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggle(key)}
                  style={{
                    display: "flex", alignItems: "flex-start", gap: 10, textAlign: "left",
                    padding: "10px 12px", borderRadius: 10, cursor: "pointer",
                    background: isChecked ? "rgba(var(--ep-ok-rgb),0.06)" : "var(--ep-s3)",
                    border: `1px solid ${isChecked ? "rgba(var(--ep-ok-rgb),0.25)" : "rgba(var(--ep-line-rgb),0.2)"}`,
                  }}
                >
                  <span
                    style={{
                      width: 18, height: 18, borderRadius: 5, flexShrink: 0, marginTop: 1,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: isChecked ? "var(--ep-ok)" : "transparent",
                      border: `1px solid ${isChecked ? "var(--ep-ok)" : "rgba(var(--ep-ink-rgb),0.25)"}`,
                    }}
                  >
                    {isChecked && <Check size={12} style={{ color: "var(--ep-bg)" }} strokeWidth={3} />}
                  </span>
                  <span style={{ fontSize: 13, color: isChecked ? "var(--ep-muted)" : "var(--ep-ink)", lineHeight: 1.5, textDecoration: isChecked ? "line-through" : "none" }}>
                    {item}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div style={{ borderTop: "1px solid rgba(var(--ep-accent-rgb),0.15)", paddingTop: 18, marginTop: 8 }}>
        <p style={{ fontSize: 13.5, color: "var(--ep-ink)", fontWeight: 700, lineHeight: 1.7, fontStyle: "italic" }}>
          {magnet.conclusion}
        </p>
      </div>
    </div>
  );
}

// Aperçu d'une checklist avant l'email : ses premiers points, lisibles en
// entier. Sans eux, on demandait un email contre une promesse seule, alors
// que les guides montrent déjà leur première partie.
function ChecklistPreview({ items }: { items: string[] }) {
  return (
    <ul style={{ listStyle: "none", margin: "0 0 20px", padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
      {items.map((item, i) => (
        <li key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, lineHeight: 1.55, color: "var(--ep-ink)" }}>
          <Check size={16} aria-hidden style={{ color: "var(--ep-accent)", flexShrink: 0, marginTop: 3 }} />
          {item}
        </li>
      ))}
    </ul>
  );
}

// ── Quiz ──────────────────────────────────────────────────────────────

function QuizFlow({
  teaser,
  full,
  submit,
  isLoggedIn,
  isCoach,
}: {
  teaser: Extract<GuideTeaser, { format: "quiz" }>;
  /** Le quiz avec ses résultats : seulement une fois l'email laissé. */
  full: QuizMagnet | null;
  submit: Submit;
  isLoggedIn: boolean;
  isCoach: boolean;
}) {
  const t = useT();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const finished = step >= teaser.questions.length;

  function selectAnswer(resultKey: string) {
    const next = [...answers, resultKey];
    setAnswers(next);
    setStep((s) => s + 1);
  }

  function computeResult(magnet: QuizMagnet): QuizMagnet["outcomes"][number] {
    const counts: Record<string, number> = {};
    for (const key of answers) counts[key] = (counts[key] ?? 0) + 1;
    let bestKey = magnet.outcomes[0].key;
    let bestCount = -1;
    for (const [key, count] of Object.entries(counts)) {
      if (count > bestCount) {
        bestCount = count;
        bestKey = key;
      }
    }
    return magnet.outcomes.find((o) => o.key === bestKey) ?? magnet.outcomes[0];
  }

  if (!finished) {
    const q = teaser.questions[step];
    const progress = Math.round(((step + 1) / teaser.questions.length) * 100);
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ep-muted)" }}>
            {t("Question")}{" "}{step + 1} / {teaser.questions.length}
          </span>
        </div>
        <div style={{ height: 5, borderRadius: 3, background: "rgba(var(--ep-accent-rgb),0.12)", overflow: "hidden", marginBottom: 20 }}>
          <div style={{ height: "100%", width: `${progress}%`, background: "var(--ep-accent)", transition: "width 0.3s" }} />
        </div>
        <p style={{ fontSize: 16, fontWeight: 700, color: "var(--ep-ink)", marginBottom: 16, lineHeight: 1.4 }}>{q.question}</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {q.options.map((opt, i) => (
            <button
              key={i}
              onClick={() => selectAnswer(opt.resultKey)}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
                textAlign: "left", padding: "14px 16px", borderRadius: 12, cursor: "pointer",
                background: "var(--ep-s3)", border: "1px solid rgba(var(--ep-line-rgb),0.25)", color: "var(--ep-ink)", fontSize: 13.5,
              }}
            >
              {opt.label}
              <ChevronRight size={15} style={{ color: "var(--ep-muted)", flexShrink: 0 }} />
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!full) {
    return (
      <div>
        <div
          style={{
            textAlign: "center", padding: "28px 20px", borderRadius: 16, marginBottom: 20,
            background: "rgba(var(--ep-accent-rgb),0.08)", border: "1px dashed rgba(var(--ep-accent-rgb),0.3)",
          }}
        >
          <Sparkles size={22} style={{ color: "var(--ep-accent)", marginBottom: 10 }} />
          <p style={{ fontSize: 15, fontWeight: 700, color: "var(--ep-ink)", margin: "0 0 6px" }}>{t("Ton résultat est prêt.")}</p>
          <p style={{ fontSize: 12.5, color: "var(--ep-muted)", margin: 0 }}>
            {t("Mets ton email pour le voir.")}
          </p>
        </div>
        <CaptureForm submit={submit} ctaLabel={t("Voir mon résultat")} />
      </div>
    );
  }

  const result = computeResult(full);

  return (
    <div>
      <div
        style={{
          padding: "24px 20px", borderRadius: 16, marginBottom: 8,
          background: "var(--ep-s1)",
          border: "1px solid rgba(var(--ep-accent-rgb),0.25)",
        }}
      >
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", color: "rgba(var(--ep-accent-rgb),0.65)" }}>
          {t("Ton résultat")}
        </span>
        <p style={{ fontSize: 19, fontWeight: 700, color: "var(--ep-ink)", margin: "6px 0 10px" }}>{result.title}</p>
        <p style={{ fontSize: 13.5, color: "rgba(var(--ep-ink-rgb),0.65)", lineHeight: 1.7, margin: 0 }}>{result.description}</p>
      </div>
      <AppCta isLoggedIn={isLoggedIn} isCoach={isCoach} category={teaser.category} />
    </div>
  );
}

// ── Composant principal ───────────────────────────────────────────────

export default function LeadMagnetLanding({
  teaser,
  submitLead,
  openGuide,
}: {
  teaser: GuideTeaser;
  submitLead: (slug: string, email: string, phone: string, origin?: LeadOriginInput | null, newsletterOptIn?: boolean) => Promise<{ error?: string; magnet?: LeadMagnet }>;
  openGuide: (slug: string, linkKey?: string | null) => Promise<{ magnet: LeadMagnet | null; isCoach: boolean }>;
}) {
  const t = useT();
  const Icon = getMagnetIcon(teaser.icon);
  const { slug } = teaser;
  // null tant que ce guide précis n'a pas été ouvert par un email. Un compte
  // connecté n'y change rien (règle du 23/12/2026).
  const [full, setFull] = useState<LeadMagnet | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isCoach, setIsCoach] = useState(false);

  // Page en cache, partagée entre visiteurs : tout ce qui est personnel se
  // décide ici, après l'affichage de l'aperçu.
  useEffect(() => {
    let cancelled = false;
    // Lu dès l'arrivée : le lien suivi et le referrer ne sont plus là après.
    captureLeadOrigin();
    const url = new URL(window.location.href);
    const linkKey = url.searchParams.get("cle");
    if (linkKey) {
      // Retiré de la barre d'adresse : partager la page ne donne pas la clé.
      url.searchParams.delete("cle");
      window.history.replaceState(window.history.state, "", url);
    }
    createClientSupabase().auth.getUser().then(({ data: { user } }) => {
      if (!cancelled) setIsLoggedIn(!!user);
    }).catch(() => {});
    openGuide(slug, linkKey).then((res) => {
      if (cancelled) return;
      setIsCoach(res.isCoach);
      if (res.magnet) setFull(res.magnet);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug, openGuide]);

  const submit: Submit = async (email, newsletterOptIn) => {
    const res = await submitLead(slug, email, "", captureLeadOrigin(), newsletterOptIn);
    if (res.magnet) setFull(res.magnet);
    return res;
  };

  return (
    <div className="page-transition" style={{ padding: "32px 20px 80px", maxWidth: 600, margin: "0 auto" }}>
      <Header magnet={teaser} Icon={Icon} keyword={isCoach ? full?.keyword : undefined} />

      {teaser.format === "quiz" ? (
        <QuizFlow teaser={teaser} full={full?.format === "quiz" ? full : null} submit={submit} isLoggedIn={isLoggedIn} isCoach={isCoach} />
      ) : full ? (
        <>
          {full.format === "guide" && <GuideContent magnet={full} />}
          {full.format === "checklist" && <ChecklistContent magnet={full} />}
          <AppCta isLoggedIn={isLoggedIn} isCoach={isCoach} category={teaser.category} />
        </>
      ) : (
        <div>
          {/* Introduction et première partie visibles par tous, visiteur comme
              moteur de recherche : on sait ce qu'on va lire avant l'email. */}
          {teaser.intro && (
            <p style={{ fontSize: 14, color: "rgba(var(--ep-ink-rgb),0.7)", lineHeight: 1.7, margin: "0 0 20px" }}>{teaser.intro}</p>
          )}
          {teaser.format === "guide" && teaser.firstSection && (
            <div style={{ position: "relative" }}>
              <GuideSection s={teaser.firstSection} />
              {teaser.nextHeadings.length > 0 && (
                <div aria-hidden style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 60, background: "linear-gradient(to bottom, transparent, var(--ep-bg, var(--ep-s1)))", pointerEvents: "none" }} />
              )}
            </div>
          )}
          {teaser.format === "checklist" && teaser.previewItems.length > 0 && <ChecklistPreview items={teaser.previewItems} />}
          <div
            style={{
              padding: "20px", borderRadius: 16, marginBottom: 20,
              background: "var(--ep-s3)", border: "1px solid rgba(var(--ep-line-rgb),0.25)",
            }}
          >
            <p style={{ fontSize: 13, fontWeight: 700, color: "var(--ep-ink)", margin: "0 0 10px" }}>
              {t("La suite du guide")}
            </p>
            {teaser.format === "guide" && teaser.nextHeadings.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {teaser.nextHeadings.map((heading, i) => (
                  <p key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--ep-muted)", margin: 0 }}>
                    <Check size={13} style={{ color: "var(--ep-accent)", flexShrink: 0 }} /> {heading}
                  </p>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 13, color: "var(--ep-muted)", lineHeight: 1.6, margin: 0 }}>
                {teaser.format === "checklist" && teaser.remaining > 0
                  ? <>{teaser.remaining}{" "}{t(teaser.remaining > 1 ? "autres points à cocher, un par un." : "autre point à cocher.")}</>
                  : t("La liste entière, à cocher point par point.")}
              </p>
            )}
          </div>
          <CaptureForm submit={submit} ctaLabel={t("Ouvrir ce guide")} />
        </div>
      )}
    </div>
  );
}
