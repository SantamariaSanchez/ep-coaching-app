"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check, Mail, Phone, ChevronRight, Sparkles, ArrowRight, Clock, Zap,
  type LucideIcon,
} from "lucide-react";
import { createClientSupabase } from "@/lib/supabase-client";
import type { LeadMagnet, LeadMagnetSummary, GuideMagnet, ChecklistMagnet, QuizMagnet } from "@/lib/lead-magnets";
import { getMagnetIcon } from "@/components/ressources/lead-magnet-icons";
import { normalizeLeadPlatform, UUID_RE, type LeadOriginInput } from "@/lib/lead-origin";
import { readRememberedContact, rememberContact } from "@/lib/lead-contact";
import { guideBridge } from "@/lib/lead-magnet-bridge";
import { checklistPreview } from "@/lib/checklist-preview";

const UNLOCK_PREFIX = "ep-unlocked-";
function readUnlocked(slug: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(UNLOCK_PREFIX + slug) === "1";
  } catch {
    return false;
  }
}

function markUnlocked(slug: string) {
  try {
    localStorage.setItem(UNLOCK_PREFIX + slug, "1");
  } catch {
    // stockage indisponible, tant pis, le déblocage reste valable pour cette session
  }
}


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
          <p style={{ fontSize: 15, fontWeight: 900, color: "var(--ep-ink)", margin: "0 0 6px" }}>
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
          <p style={{ fontSize: 15, fontWeight: 900, color: "var(--ep-ink)", margin: "0 0 6px" }}>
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

// ── Continue ta lecture (suggestions, une fois débloqué) ──────────────────

function RelatedMagnets({ items }: { items: LeadMagnetSummary[] }) {
  const t = useT();
  if (items.length === 0) return null;
  return (
    <div style={{ marginTop: 20 }}>
      <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ep-muted)", marginBottom: 10 }}>
        {t("Continue ta lecture")}
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {items.map((m) => {
          const Icon = getMagnetIcon(m.icon);
          return (
            <Link
              key={m.slug}
              href={`/ressources/${m.slug}`}
              className="ep-card"
              style={{
                display: "flex", alignItems: "center", gap: 12, padding: "12px 14px",
                textDecoration: "none",
              }}
            >
              <div
                style={{
                  width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                  background: "rgba(var(--ep-ink-rgb),0.06)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}
              >
                <Icon size={16} style={{ color: "var(--ep-accent)" }} strokeWidth={1.8} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "var(--ep-ink)", lineHeight: 1.3 }}>{m.title}</p>
              </div>
              <ChevronRight size={15} style={{ color: "var(--ep-muted)", flexShrink: 0 }} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// ── Formulaire de capture email / téléphone ───────────────────────────────

function CaptureForm({
  slug,
  submitLead,
  onUnlocked,
  ctaLabel,
}: {
  slug: string;
  submitLead: (slug: string, email: string, phone: string, newsletterOptIn?: boolean) => Promise<{ error?: string }>;
  onUnlocked: () => void;
  ctaLabel: string;
}) {
  const t = useT();
  // Pré-rempli si ce visiteur a déjà laissé son contact sur un guide
  // précédent (voir CONTACT_KEY plus haut) : il n'a alors qu'à valider,
  // jamais à retaper depuis zéro. Lazy initializer, jamais recalculé au
  // re-render.
  const [email, setEmail] = useState(() => readRememberedContact()?.email ?? "");
  const [phone, setPhone] = useState(() => readRememberedContact()?.phone ?? "");
  // Un seul champ à l'arrivée : l'email. Le numéro s'ouvre à la demande.
  const [showPhone, setShowPhone] = useState(() => !!readRememberedContact()?.phone);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Consentement newsletter distinct du guide (chantier Notion 48) : décoché
  // par défaut, jamais déduit du téléchargement.
  const [newsletter, setNewsletter] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await submitLead(slug, email, phone, newsletter);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    rememberContact(email, phone);
    markUnlocked(slug);
    onUnlocked();
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ position: "relative" }}>
        <Mail size={14} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--ep-muted)" }} />
        <input
          type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none" enterKeyHint="go"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("Ton email")} aria-label={t("Ton email")}
          className="ep-input"
          style={{ paddingLeft: 38 }}
        />
      </div>
      {showPhone ? (
        <div style={{ position: "relative" }}>
          <Phone size={14} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--ep-muted)" }} />
          <input
            type="tel" name="tel" autoComplete="tel" inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t("Ou ton numéro (optionnel si email rempli)")} aria-label={t("Ou ton numéro (optionnel si email rempli)")}
            className="ep-input"
            style={{ paddingLeft: 38 }}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowPhone(true)}
          style={{ alignSelf: "flex-start", minHeight: 44, padding: "0 2px", background: "none", border: "none", fontSize: 12, color: "rgba(var(--ep-ink-rgb),0.6)", textDecoration: "underline", cursor: "pointer" }}
        >
          {t("Je préfère laisser mon numéro")}
        </button>
      )}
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

function Header({ magnet, Icon, showKeyword }: { magnet: LeadMagnet; Icon: LucideIcon; showKeyword: boolean }) {
  const t = useT();
  return (
    <div style={{ marginBottom: 28 }}>
      {/* Fil d'Ariane visible, le même que le JSON-LD BreadcrumbList. */}
      <nav aria-label={t("Fil d'Ariane")} style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 12, fontWeight: 600, marginBottom: 16 }}>
        <Link href="/" style={{ color: "var(--ep-muted)", textDecoration: "none", padding: "6px 0" }}>{t("Accueil")}</Link>
        <span aria-hidden style={{ color: "var(--ep-muted)", padding: "6px 0" }}>/</span>
        <Link href="/ressources" style={{ color: "var(--ep-accent)", textDecoration: "none", padding: "6px 0" }}>{t("Guides")}</Link>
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
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: "rgba(var(--ep-accent-rgb),0.65)" }}>
            {magnet.category}
          </span>
          <p style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "var(--ep-muted)", margin: "2px 0 0" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Clock size={10} /> {magnet.readTime}
            </span>
            {/* Code CTA reels (voir LeadMagnetsExplorer) — réservé aux
                coachs (déterminé côté client, cette page est mise en cache
                ISR et partagée entre visiteurs, un rôle ne peut pas être
                figé dans le HTML pré-rendu). */}
            {showKeyword && <span style={{ fontVariantNumeric: "tabular-nums" }}>#{magnet.keyword}</span>}
          </p>
        </div>
      </div>
      <h1 style={{ fontSize: 26, fontWeight: 900, color: "var(--ep-ink)", lineHeight: 1.2, letterSpacing: "-0.01em", margin: "0 0 10px" }}>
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
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "var(--ep-ink)", marginBottom: 8 }}>{s.heading}</h2>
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
                      background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontSize: 11, fontWeight: 800,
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
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ep-muted)" }}>
          {checked.size} / {total}{" "}{t("cochés")}
        </span>
        <div style={{ width: 100, height: 5, borderRadius: 3, background: "rgba(var(--ep-accent-rgb),0.12)", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${(checked.size / total) * 100}%`, background: "var(--ep-accent)", transition: "width 0.3s" }} />
        </div>
      </div>

      {magnet.groups.map((group, gi) => (
        <div key={gi} style={{ marginBottom: 18 }}>
          {group.heading && (
            <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(var(--ep-accent-rgb),0.6)", marginBottom: 8 }}>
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
  magnet,
  submitLead,
  skipCapture,
  isCoach,
  relatedMagnets,
}: {
  magnet: QuizMagnet;
  submitLead: (slug: string, email: string, phone: string, newsletterOptIn?: boolean) => Promise<{ error?: string }>;
  // true dès qu'un compte est détecté (voir le composant principal) : un
  // membre de l'appli n'a jamais besoin de laisser email/téléphone, seul un
  // lead qui ne l'est pas encore doit passer par ce formulaire.
  skipCapture: boolean;
  isCoach: boolean;
  relatedMagnets: LeadMagnetSummary[];
}) {
  const t = useT();
  const [step, setStep] = useState(0);
  const [storedUnlock, setStoredUnlock] = useState(false);
  const [autoUnlocking, setAutoUnlocking] = useState(false);
  const unlocked = skipCapture || storedUnlock;

  // localStorage n'existe pas côté serveur : lire un déblocage déjà acquis
  // pendant le rendu produirait un mismatch d'hydratation (même compromis
  // assumé ailleurs dans l'appli pour ce genre de lecture, ex. DashboardNav).
  useEffect(() => {
    let cancelled = false;
    // Hors du corps synchrone de l'effet (règle react-hooks/set-state-in-effect).
    Promise.resolve().then(() => { if (!cancelled) setStoredUnlock(readUnlocked(magnet.slug)); });
    return () => { cancelled = true; };
  }, [magnet.slug]);
  const [answers, setAnswers] = useState<string[]>([]);

  const finished = step >= magnet.questions.length;

  // Même déblocage silencieux que la page guide/checklist (voir CONTACT_KEY) :
  // seulement une fois le quiz terminé, jamais avant, pas la peine de
  // deviner si ce visiteur ira au bout.
  useEffect(() => {
    if (!finished || unlocked) return;
    const remembered = readRememberedContact();
    if (!remembered) return;
    let cancelled = false;
    Promise.resolve().then(() => { if (!cancelled) setAutoUnlocking(true); });
    submitLead(magnet.slug, remembered.email, remembered.phone).then((res) => {
      if (cancelled) return;
      setAutoUnlocking(false);
      if (!res.error) {
        markUnlocked(magnet.slug);
        setStoredUnlock(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [finished, unlocked, magnet.slug, submitLead]);

  function selectAnswer(resultKey: string) {
    const next = [...answers, resultKey];
    setAnswers(next);
    setStep((s) => s + 1);
  }

  function computeResult(): QuizMagnet["outcomes"][number] {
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
    const q = magnet.questions[step];
    const progress = Math.round(((step + 1) / magnet.questions.length) * 100);
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ep-muted)" }}>
            {t("Question")}{" "}{step + 1} / {magnet.questions.length}
          </span>
        </div>
        <div style={{ height: 5, borderRadius: 3, background: "rgba(var(--ep-accent-rgb),0.12)", overflow: "hidden", marginBottom: 20 }}>
          <div style={{ height: "100%", width: `${progress}%`, background: "var(--ep-accent)", transition: "width 0.3s" }} />
        </div>
        <p style={{ fontSize: 16, fontWeight: 800, color: "var(--ep-ink)", marginBottom: 16, lineHeight: 1.4 }}>{q.question}</p>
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

  const result = computeResult();

  if (!unlocked) {
    if (autoUnlocking) {
      return (
        <p style={{ fontSize: 13, color: "var(--ep-muted)", textAlign: "center", padding: "24px 0" }}>
          {t("Déblocage en cours...")}
        </p>
      );
    }
    return (
      <div>
        <div
          style={{
            textAlign: "center", padding: "28px 20px", borderRadius: 16, marginBottom: 20,
            background: "rgba(var(--ep-accent-rgb),0.08)", border: "1px dashed rgba(var(--ep-accent-rgb),0.3)",
          }}
        >
          <Sparkles size={22} style={{ color: "var(--ep-accent)", marginBottom: 10 }} />
          <p style={{ fontSize: 15, fontWeight: 900, color: "var(--ep-ink)", margin: "0 0 6px" }}>{t("Ton résultat est prêt.")}</p>
          <p style={{ fontSize: 12.5, color: "var(--ep-muted)", margin: 0 }}>
            {t("Laisse ton email ou ton numéro pour le débloquer.")}
          </p>
        </div>
        <CaptureForm slug={magnet.slug} submitLead={submitLead} onUnlocked={() => setStoredUnlock(true)} ctaLabel={t("Voir mon résultat")} />
      </div>
    );
  }

  return (
    <div>
      <div
        style={{
          padding: "24px 20px", borderRadius: 16, marginBottom: 8,
          background: "var(--ep-s1)",
          border: "1px solid rgba(var(--ep-accent-rgb),0.25)",
        }}
      >
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: "rgba(var(--ep-accent-rgb),0.65)" }}>
          {t("Ton résultat")}
        </span>
        <p style={{ fontSize: 19, fontWeight: 900, color: "var(--ep-ink)", margin: "6px 0 10px" }}>{result.title}</p>
        <p style={{ fontSize: 13.5, color: "rgba(var(--ep-ink-rgb),0.65)", lineHeight: 1.7, margin: 0 }}>{result.description}</p>
      </div>
      <AppCta isLoggedIn={skipCapture} isCoach={isCoach} category={magnet.category} />
      <RelatedMagnets items={relatedMagnets} />
    </div>
  );
}

// ── Composant principal ───────────────────────────────────────────────

export default function LeadMagnetLanding({
  magnet,
  submitLead,
  relatedMagnets = [],
}: {
  magnet: LeadMagnet;
  submitLead: (slug: string, email: string, phone: string, origin?: LeadOriginInput | null, newsletterOptIn?: boolean) => Promise<{ error?: string }>;
  relatedMagnets?: LeadMagnetSummary[];
}) {
  const t = useT();
  const Icon = getMagnetIcon(magnet.icon);
  // Lu dès l'arrivée (pas seulement à l'envoi) : le lien suivi et le
  // referrer sont gardés même si le visiteur passe d'abord par un autre guide.
  useEffect(() => {
    captureLeadOrigin();
  }, []);
  const submitLeadWithOrigin = useCallback(
    (slug: string, email: string, phone: string, newsletterOptIn?: boolean) => submitLead(slug, email, phone, captureLeadOrigin(), newsletterOptIn),
    [submitLead]
  );
  const [storedUnlock, setStoredUnlock] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isCoach, setIsCoach] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [autoUnlocking, setAutoUnlocking] = useState(false);

  // Cette page est mise en cache (ISR, voir app/ressources/[slug]/page.tsx)
  // et donc partagée entre visiteurs : le statut de connexion ne peut pas
  // être décidé côté serveur sous peine de figer le compte du premier
  // visiteur dans le HTML pré-rendu pour tout le monde. On le détermine ici,
  // côté client, une fois la page hydratée (même compromis que pour la
  // lecture localStorage juste en dessous : léger flash possible, jamais de
  // contenu erroné affiché à un mauvais visiteur).
  // Un membre déjà inscrit (client comme coach) n'a jamais besoin de
  // laisser email/téléphone pour débloquer un contenu : ce formulaire n'a
  // de sens que pour un lead qui ne l'est pas encore. Voir aussi le rôle
  // pour le code CTA reels (Header) et le libellé du CTA final (AppCta),
  // tous deux réservés/adaptés aux membres.
  useEffect(() => {
    let cancelled = false;
    const sb = createClientSupabase();
    sb.auth.getUser().then(({ data: { user } }) => {
      if (cancelled) return;
      if (!user) {
        setStoredUnlock(readUnlocked(magnet.slug));
        setAuthChecked(true);
        return;
      }
      setIsLoggedIn(true);
      setAuthChecked(true);
      sb.from("profiles").select("role").eq("id", user.id).single().then(({ data }) => {
        if (!cancelled) setIsCoach((data as { role?: string } | null)?.role === "coach");
      });
    });
    return () => {
      cancelled = true;
    };
  }, [magnet.slug]);

  // Débloque en silence un guide jamais vu si ce visiteur a déjà laissé son
  // contact sur un autre guide (voir CONTACT_KEY) : `authChecked` attend que
  // l'effet ci-dessus ait vraiment tranché membre/anonyme et lu le
  // déblocage propre à CE slug, pour ne jamais soumettre inutilement pour
  // quelqu'un déjà connecté ou déjà débloqué. `submitLead` reste appelé
  // normalement (même ligne `leads` par guide qu'un déblocage manuel),
  // seule l'interaction humaine disparaît.
  useEffect(() => {
    if (!authChecked || isLoggedIn || storedUnlock) return;
    const remembered = readRememberedContact();
    if (!remembered) return;
    let cancelled = false;
    Promise.resolve().then(() => { if (!cancelled) setAutoUnlocking(true); });
    submitLeadWithOrigin(magnet.slug, remembered.email, remembered.phone).then((res) => {
      if (cancelled) return;
      setAutoUnlocking(false);
      if (!res.error) {
        markUnlocked(magnet.slug);
        setStoredUnlock(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authChecked, isLoggedIn, storedUnlock, magnet.slug, submitLeadWithOrigin]);

  const unlocked = isLoggedIn || storedUnlock;
  const preview = magnet.format === "checklist" ? checklistPreview(magnet.groups) : null;

  if (magnet.format === "quiz") {
    return (
      <div className="page-transition" style={{ padding: "32px 20px 80px", maxWidth: 600, margin: "0 auto" }}>
        <Header magnet={magnet} Icon={Icon} showKeyword={isCoach} />
        <QuizFlow magnet={magnet} submitLead={submitLeadWithOrigin} skipCapture={isLoggedIn} isCoach={isCoach} relatedMagnets={relatedMagnets} />
      </div>
    );
  }

  return (
    <div className="page-transition" style={{ padding: "32px 20px 80px", maxWidth: 600, margin: "0 auto" }}>
      <Header magnet={magnet} Icon={Icon} showKeyword={isCoach} />

      {unlocked ? (
        <>
          {magnet.format === "guide" ? <GuideContent magnet={magnet} /> : <ChecklistContent magnet={magnet} />}
          <AppCta isLoggedIn={isLoggedIn} isCoach={isCoach} category={magnet.category} />
          <RelatedMagnets items={relatedMagnets} />
        </>
      ) : autoUnlocking ? (
        // Contact déjà connu (voir CONTACT_KEY) : pas la peine de montrer le
        // formulaire pour un aller-retour qui va se résoudre en un instant,
        // juste un état d'attente bref plutôt qu'un flash visuel du
        // formulaire suivi immédiatement de son remplacement.
        <p style={{ fontSize: 13, color: "var(--ep-muted)", textAlign: "center", padding: "24px 0" }}>
          {t("Déblocage en cours...")}
        </p>
      ) : (
        <div>
          {/* Introduction visible par tous (visiteur comme moteur de
              recherche, même HTML, aucun contenu caché aux uns ou aux
              autres) : sans elle, la page n'offrait qu'un titre et une
              accroche, trop peu pour être indexée (SEO 2026-10-14). */}
          {magnet.intro && (
            <p style={{ fontSize: 14, color: "rgba(var(--ep-ink-rgb),0.7)", lineHeight: 1.7, margin: "0 0 20px" }}>{magnet.intro}</p>
          )}
          {/* Aperçu (26/11) : la première partie se lit en entier avant
              l'email. Quelqu'un à qui on a promis le guide en DM voyait
              un mur de formulaire : 0 lead sur toutes les visites. */}
          {magnet.format === "guide" && magnet.sections[0] && (
            <div style={{ position: "relative" }}>
              <GuideSection s={magnet.sections[0]} />
              {magnet.sections.length > 1 && (
                <div aria-hidden style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 60, background: "linear-gradient(to bottom, transparent, var(--ep-bg, var(--ep-s1)))", pointerEvents: "none" }} />
              )}
            </div>
          )}
          {preview && <ChecklistPreview items={preview.items} />}
          <div
            style={{
              padding: "20px", borderRadius: 16, marginBottom: 20,
              background: "var(--ep-s3)", border: "1px solid rgba(var(--ep-line-rgb),0.25)",
            }}
          >
            <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ep-muted)", marginBottom: 10 }}>
              {magnet.format === "guide" && magnet.sections.length > 1 ? `${t("La suite, gratuite")} : ${magnet.sections.length - 1} ${magnet.sections.length - 1 > 1 ? t("parties") : t("partie")}` : t("Ce que tu vas trouver dedans")}
            </p>
            {magnet.format === "guide" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {magnet.sections.slice(1).map((s, i) => (
                  <p key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--ep-muted)", margin: 0 }}>
                    <Check size={13} style={{ color: "var(--ep-accent)", flexShrink: 0 }} /> {s.heading}
                  </p>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 13, color: "var(--ep-muted)", lineHeight: 1.6, margin: 0 }}>
                {preview && preview.remaining > 0
                  ? <>{preview.remaining}{" "}{t(preview.remaining > 1 ? "autres points à cocher, un par un." : "autre point à cocher.")}</>
                  : t("La liste entière, à cocher point par point.")}
              </p>
            )}
          </div>
          <CaptureForm slug={magnet.slug} submitLead={submitLeadWithOrigin} onUnlocked={() => setStoredUnlock(true)} ctaLabel={magnet.format === "guide" && magnet.sections.length > 1 ? t("Lire la suite gratuitement") : preview ? t("Voir toute la liste gratuitement") : t("Débloquer gratuitement")} />
          {/* Maillage interne même avant déblocage : chaque guide mène à
              d'autres guides du même thème (SEO 2026-10-14). */}
          <RelatedMagnets items={relatedMagnets} />
        </div>
      )}
    </div>
  );
}
