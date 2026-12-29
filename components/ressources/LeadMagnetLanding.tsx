"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import Satin from "@/components/landing/Satin";
import { EPLogo } from "@/components/ui/EPLogo";
import { createClientSupabase } from "@/lib/supabase-client";
import type { LeadMagnet, GuideMagnet, ChecklistMagnet, QuizMagnet } from "@/lib/lead-magnets";
import type { GuideTeaser } from "@/lib/guide-access";
import { normalizeLeadPlatform, UUID_RE, type LeadOriginInput } from "@/lib/lead-origin";
import { readRememberedContact, rememberContact } from "@/lib/lead-contact";
import { guideBridge } from "@/lib/lead-magnet-bridge";
import { GUIDE_ANSWERED, GUIDE_ANSWERS, GUIDE_QUESTION, GUIDE_QUESTION_WHY, guideAnswer, type GuideAnswerKey } from "@/lib/guide-answer";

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

// ── Fin d'un guide ──

// Un membre déjà inscrit n'a aucune raison de se voir proposer un compte.
// Si elle a dit où elle en est, la fin lui répond à elle ; sinon elle nomme le
// problème suivant selon le sujet du guide.
function AppCta({ isLoggedIn, isCoach, category, answer }: { isLoggedIn: boolean; isCoach: boolean; category?: string | null; answer?: GuideAnswerKey | null }) {
  const t = useT();
  const said = guideAnswer(answer);
  const end = said ?? guideBridge(category);
  return (
    <aside className="gd-next">
      <Satin night />
      <h2>{isLoggedIn ? t("La suite est dans ton appli") : t(end.title)}</h2>
      {!isLoggedIn && <p>{t(end.text)}</p>}
      {isLoggedIn ? (
        <Link href={isCoach ? "/dashboard/coach" : "/dashboard/client"} className="gd-btn">{t("Ouvrir mon appli")}</Link>
      ) : said?.cta === "audit" ? (
        <>
          <Link href="/s/app/audit" prefetch={false} className="gd-btn">{t("Réserver l'audit")}</Link>
          <Link href="/auth/client" className="gd-alt">{t("Ou crée ton compte, 60 jours gratuits")}</Link>
        </>
      ) : said ? (
        <>
          <Link href="/auth/client" className="gd-btn">{t("Créer mon compte")}</Link>
          <Link href="/diagnostic" className="gd-alt">{t("Ou fais ton diagnostic")}</Link>
        </>
      ) : (
        <>
          <Link href="/diagnostic" className="gd-btn">{t("Faire mon diagnostic")}</Link>
          <Link href="/auth/client" className="gd-alt">{t("Ou crée ton compte, 60 jours gratuits")}</Link>
        </>
      )}
    </aside>
  );
}

// ── Où elle en est (1 tap, après l'email) ──

function WhereAreYou({ answer, onAnswer }: { answer: GuideAnswerKey | null; onAnswer: (key: GuideAnswerKey | null) => void }) {
  const t = useT();
  const said = guideAnswer(answer);
  if (said) {
    return (
      <div className="gd-said" role="status">
        <p><strong>{t(said.label)}</strong>{t(GUIDE_ANSWERED)}</p>
        <button type="button" onClick={() => onAnswer(null)}>{t("Changer")}</button>
      </div>
    );
  }
  return (
    <div className="gd-quiz gd-where">
      <h2>{t(GUIDE_QUESTION)}</h2>
      <p>{t(GUIDE_QUESTION_WHY)}</p>
      {GUIDE_ANSWERS.map((a) => <button key={a.key} type="button" onClick={() => onAnswer(a.key)}>{t(a.label)}<ChevronRight size={20} aria-hidden /></button>)}
    </div>
  );
}

// ── L'email, puis le paiement ──

type Submit = (email: string, newsletterOptIn: boolean) => Promise<{ error?: string; magnet?: LeadMagnet; toPay?: boolean }>;
type Pay = () => Promise<{ error?: string; payUrl?: string }>;

/** Étape 2 : son email est gardé, il reste à payer. */
function PayStep({ email, price, pay, onChange }: { email: string; price: string; pay: Pay; onChange: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Retour arrière depuis Stripe : le téléphone rend la page telle quelle, bouton occupé.
  useEffect(() => {
    const free = () => setBusy(false);
    window.addEventListener("pageshow", free);
    return () => window.removeEventListener("pageshow", free);
  }, []);
  async function go() {
    setBusy(true);
    setError(null);
    const res: Awaited<ReturnType<Pay>> = await pay().catch(() => ({ error: "Erreur inattendue, réessaie." }));
    if (res.payUrl) {
      window.location.assign(res.payUrl); // le bouton reste occupé jusqu'à Stripe
      return;
    }
    setBusy(false);
    setError(res.error ?? "Erreur inattendue, réessaie.");
  }
  return (
    <div className="gd-form">
      <div className="gd-said" role="status">
        <p><strong>{email}</strong>{t("Ton guide arrivera ici.")}</p>
        <button type="button" onClick={onChange}>{t("Changer")}</button>
      </div>
      {error && <p className="ep-auth-error" role="alert">{t(error)}</p>}
      <button type="button" disabled={busy} className="ep-btn-primary" onClick={go}>{busy ? t("Ouverture…") : t("Payer {prix}", { prix: price })}</button>
      <p className="gd-under">{t("Il s'ouvre tout de suite, et tu le reçois aussi par email.")} {t("Remboursé pendant 14 jours.")} <Link href="/legal/cgv">{t("Conditions de vente")}</Link></p>
    </div>
  );
}

function CaptureForm({ submit, ctaLabel, price }: { submit: Submit; ctaLabel: string; price: string | null }) {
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
    const res: Awaited<ReturnType<Submit>> = await submit(email, newsletter).catch(() => ({ error: "Erreur inattendue, réessaie." }));
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    rememberContact(email, readRememberedContact()?.phone ?? "");
  }

  return (
    <form onSubmit={handleSubmit} className="gd-form">
      <label className="ep-af">
        <span>{t("Ton email")}</span>
        <input type="email" name="email" required autoComplete="email" inputMode="email" autoCapitalize="none" enterKeyHint="go" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("ton@email.com")} />
      </label>
      {error && <p className="ep-auth-error" role="alert">{t(error)}</p>}
      <button type="submit" disabled={submitting} className="ep-btn-primary">{submitting ? t("Un instant…") : price ? t("Continuer") : ctaLabel}</button>
      <p className="gd-under">{price ? t("Ton email d'abord, puis le paiement de {prix}.", { prix: price }) : t("Il s'ouvre tout de suite, et tu le reçois aussi par email.")}</p>
      <label className="ep-auth-ok">
        <input type="checkbox" checked={newsletter} onChange={(e) => setNewsletter(e.target.checked)} />
        <span>{t("Je veux aussi la newsletter : 1 email court par jour, désinscription en 1 clic.")}</span>
      </label>
    </form>
  );
}

// ── Le haut ──

function Header({ magnet, keyword, price }: { magnet: GuideTeaser; keyword?: string; price?: string | null }) {
  const t = useT();
  // « Sujet : la promesse » : le sujet en grand, la suite en petit.
  const [main, ...rest] = magnet.title.split(" : ");
  const more = rest.join(" : ");
  return (
    <header className="gd-top">
      <Satin />
      <div className="gd-in">
        <Link href="/" className="gd-logo" aria-label={t("Accueil")}><EPLogo size="sm" showCoaching={false} /></Link>
        <h1 data-long={main.length > 46 || undefined}>{main}{more && <span>{more.charAt(0).toUpperCase()}{more.slice(1)}</span>}</h1>
        <p>{magnet.readTime}{price ? ` · ${price}` : ""}{keyword ? ` · #${keyword}` : ""}</p>
      </div>
    </header>
  );
}

// ── Guide ──

function GuideSection({ s }: { s: GuideMagnet["sections"][number] }) {
  return (
    <section>
      <h2>{s.heading}</h2>
      {s.paragraphs.map((p, j) => <p key={j}>{p}</p>)}
      {s.callout && <p className="gd-call">{s.callout}</p>}
      {s.actionSteps && s.actionSteps.length > 0 && <ol>{s.actionSteps.map((step, k) => <li key={k}>{step}</li>)}</ol>}
    </section>
  );
}

function GuideContent({ magnet }: { magnet: GuideMagnet }) {
  return (
    <div className="gd-text ep-selectable">
      <p className="gd-lead">{magnet.intro}</p>
      {magnet.sections.map((s, i) => <GuideSection key={i} s={s} />)}
      <p className="gd-end">{magnet.conclusion}</p>
    </div>
  );
}

// ── Checklist ──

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
    <div className="gd-text">
      <p className="gd-lead">{magnet.intro}</p>
      <div className="gd-bar" role="progressbar" aria-label={t("cochés")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={checked.size}>
        <i style={{ width: `${(checked.size / total) * 100}%` }} /><span>{checked.size}/{total}</span>
      </div>
      {magnet.groups.map((group, gi) => (
        <section key={gi}>
          {group.heading && <h2>{group.heading}</h2>}
          <div className="gd-checks">
            {group.items.map((item, ii) => {
              const key = `${gi}-${ii}`;
              return (
                <button key={key} type="button" aria-pressed={checked.has(key)} onClick={() => toggle(key)}>
                  <i aria-hidden><Check size={15} strokeWidth={2.8} /></i><span>{item}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <p className="gd-end">{magnet.conclusion}</p>
    </div>
  );
}

// ── Quiz ──────────────────────────────────────────────────────────────

function QuizFlow({
  teaser,
  full,
  submit,
  payStep,
  price,
  isLoggedIn,
  isCoach,
}: {
  teaser: Extract<GuideTeaser, { format: "quiz" }>;
  /** Le quiz avec ses résultats : seulement une fois l'email laissé. */
  full: QuizMagnet | null;
  submit: Submit;
  payStep: React.ReactNode;
  price: string | null;
  isLoggedIn: boolean;
  isCoach: boolean;
}) {
  const t = useT();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  // Ses réponses l'attendent au retour de Stripe : elle ne refait pas le quiz.
  const kept = `ep-quiz-${teaser.slug}`;
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(kept) ?? "[]") as unknown;
        if (cancelled || !Array.isArray(saved) || saved.length !== teaser.questions.length) return;
        setAnswers(saved.map(String));
        setStep(saved.length);
      } catch { /* rien de gardé : le quiz repart du début */ }
    });
    return () => { cancelled = true; };
  }, [kept, teaser.questions.length]);
  const finished = step >= teaser.questions.length;

  function selectAnswer(resultKey: string) {
    const next = [...answers, resultKey];
    setAnswers(next);
    try { sessionStorage.setItem(kept, JSON.stringify(next)); } catch { /* stockage refusé */ }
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
    return (
      <div className="gd-quiz">
        <div className="gd-bar"><i style={{ width: `${((step + 1) / teaser.questions.length) * 100}%` }} /><span>{step + 1}/{teaser.questions.length}</span></div>
        <h2>{q.question}</h2>
        {q.options.map((opt, i) => <button key={`${step}-${i}`} type="button" onClick={() => selectAnswer(opt.resultKey)}>{opt.label}<ChevronRight size={20} aria-hidden /></button>)}
      </div>
    );
  }

  if (!full) {
    return (
      <div className="gd-quiz">
        <h2>{t("Ton résultat est prêt.")}</h2>
        {payStep ?? <CaptureForm submit={submit} price={price} ctaLabel={t("Voir mon résultat")} />}
      </div>
    );
  }

  const result = computeResult(full);

  return (
    <>
      <div className="gd-text">
        <section>
          <h2>{result.title}</h2>
          <p>{result.description}</p>
        </section>
      </div>
      <AppCta isLoggedIn={isLoggedIn} isCoach={isCoach} category={teaser.category} />
    </>
  );
}

// ── Composant principal ───────────────────────────────────────────────

export default function LeadMagnetLanding({
  teaser,
  invite,
  price,
  submitLead,
  payGuide,
  openGuide,
  answerGuide,
}: {
  teaser: GuideTeaser;
  /** Code du lien reçu en DM, vérifié par la page. */
  invite: string | null;
  /** « 10 € », ou null pour le guide d'un autre coach (lib/guide-price.ts). */
  price: string | null;
  submitLead: (slug: string, email: string, phone: string, origin?: LeadOriginInput | null, newsletterOptIn?: boolean, invite?: string | null) => Promise<{ error?: string; magnet?: LeadMagnet; leadId?: string; toPay?: boolean }>;
  payGuide: (slug: string, leadId: string, invite?: string | null) => Promise<{ error?: string; payUrl?: string; lost?: boolean }>;
  openGuide: (slug: string, linkKey?: string | null) => Promise<{ magnet: LeadMagnet | null; isCoach: boolean }>;
  answerGuide: (leadId: string, key: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const { slug } = teaser;
  // null tant que ce guide précis n'a pas été ouvert par un email. Un compte
  // connecté n'y change rien (règle du 23/12/2026).
  const [full, setFull] = useState<LeadMagnet | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isCoach, setIsCoach] = useState(false);
  // Connu seulement juste après l'email : la question ne se repose pas à
  // chaque relecture du guide.
  const [leadId, setLeadId] = useState<string | null>(null);
  const [answer, setAnswer] = useState<GuideAnswerKey | null>(null);
  // Son email est gardé, le paiement reste à faire. Retrouvé si elle revient de Stripe.
  const [toPay, setToPay] = useState<{ id: string; email: string } | null>(null);
  const keptPay = `ep-guide-pay-${slug}`;

  // Page en cache, partagée entre visiteurs : tout ce qui est personnel se
  // décide ici, après l'affichage de l'aperçu.
  useEffect(() => {
    let cancelled = false;
    // Lu dès l'arrivée : le lien suivi et le referrer ne sont plus là après.
    captureLeadOrigin();
    const url = new URL(window.location.href);
    const linkKey = url.searchParams.get("cle");
    const bought = url.searchParams.get("achat");
    if (linkKey || bought) {
      // Retiré de la barre d'adresse : partager la page ne donne pas la clé.
      url.searchParams.delete("cle");
      url.searchParams.delete("achat");
      window.history.replaceState(window.history.state, "", url);
    }
    Promise.resolve().then(() => {
      try {
        const kept = JSON.parse(sessionStorage.getItem(`ep-guide-pay-${slug}`) ?? "null") as { id?: unknown; email?: unknown } | null;
        if (!cancelled && typeof kept?.id === "string" && typeof kept.email === "string") setToPay({ id: kept.id, email: kept.email });
      } catch { /* rien de gardé : on repart de l'email */ }
    });
    createClientSupabase().auth.getUser().then(({ data: { user } }) => {
      if (!cancelled) setIsLoggedIn(!!user);
    }).catch(() => {});
    openGuide(slug, linkKey).then((res) => {
      if (cancelled) return;
      setIsCoach(res.isCoach);
      if (res.magnet) setFull(res.magnet);
      // Elle vient de payer : la question « T'en es où ? » se pose une fois.
      if (res.magnet && bought && UUID_RE.test(bought)) setLeadId(bought);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug, openGuide]);

  const submit: Submit = async (email, newsletterOptIn) => {
    const res = await submitLead(slug, email, "", captureLeadOrigin(), newsletterOptIn, invite);
    if (res.magnet) setFull(res.magnet);
    if (res.toPay && res.leadId) keepPay({ id: res.leadId, email: email.trim() });
    else if (res.leadId) setLeadId(res.leadId);
    return res;
  };

  function keepPay(next: { id: string; email: string } | null) {
    setToPay(next);
    try {
      if (next) sessionStorage.setItem(keptPay, JSON.stringify(next));
      else sessionStorage.removeItem(keptPay);
    } catch { /* stockage refusé : l'étape reste en mémoire */ }
  }

  const pay: Pay = async () => {
    const res = await payGuide(slug, toPay?.id ?? "", invite);
    if (res.lost) keepPay(null);
    return res;
  };
  const payStep = toPay && price ? <PayStep email={toPay.email} price={price} pay={pay} onChange={() => keepPay(null)} /> : null;

  function say(key: GuideAnswerKey | null) {
    setAnswer(key);
    if (key && leadId) answerGuide(leadId, key).catch(() => {});
  }

  return (
    <div className="gd">
      <Header magnet={teaser} keyword={isCoach ? full?.keyword : undefined} price={full ? null : price} />
      <main className="gd-sheet">
        {teaser.format === "quiz" ? (
          <QuizFlow teaser={teaser} full={full?.format === "quiz" ? full : null} submit={submit} payStep={payStep} price={price} isLoggedIn={isLoggedIn} isCoach={isCoach} />
        ) : full ? (
          <>
            {leadId && !isLoggedIn && <WhereAreYou answer={answer} onAnswer={say} />}
            {full.format === "guide" && <GuideContent magnet={full} />}
            {full.format === "checklist" && <ChecklistContent magnet={full} />}
            <AppCta isLoggedIn={isLoggedIn} isCoach={isCoach} category={teaser.category} answer={answer} />
          </>
        ) : (
          <>
            {payStep ?? <CaptureForm submit={submit} price={price} ctaLabel={t("Ouvrir mon guide")} />}
            {/* Le début se lit avant l'email : on sait ce qu'on va ouvrir. */}
            <div className="gd-text gd-peek">
              {teaser.intro && <p className="gd-lead">{teaser.intro}</p>}
              {teaser.format === "guide" && teaser.firstSection && <GuideSection s={teaser.firstSection} />}
              {teaser.format === "checklist" && <ul>{teaser.previewItems.map((item) => <li key={item}>{item}</li>)}</ul>}
            </div>
            {teaser.format === "guide" && teaser.nextHeadings.length > 0 && (
              <div className="gd-text">
                <section>
                  <h2>{t("Ensuite, dans ton guide")}</h2>
                  <ul>{teaser.nextHeadings.map((h) => <li key={h}>{h}</li>)}</ul>
                </section>
              </div>
            )}
            <button type="button" className="ep-btn-primary gd-up" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); document.querySelector<HTMLInputElement>(".gd-form input[type=email]")?.focus({ preventScroll: true }); }}>{t("Ouvrir mon guide")}</button>
          </>
        )}
      </main>
    </div>
  );
}
