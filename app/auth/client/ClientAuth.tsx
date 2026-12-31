"use client";

import { Suspense, useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requestPasswordReset } from "@/app/auth/password-reset-action";
import FirstSession from "@/components/auth/FirstSession";
import AuthError from "@/components/auth/AuthError";
import NextField from "@/components/auth/NextField";
import SocialAuthButtons from "@/components/auth/SocialAuthButtons";
import { useT } from "@/components/i18n/I18nProvider";
import Satin from "@/components/landing/Satin";
import { EPLogo } from "@/components/ui/EPLogo";
import PasswordInput from "@/components/ui/PasswordInput";
import type { SessionLine } from "@/lib/first-session";
import { ARRIVAL_DRAFT, loadDraft } from "@/lib/onboarding-draft";
import { loginClient } from "./actions";
import SignupFlow from "./SignupFlow";

const HAS_ACCOUNT = "ep-has-account";
const BARE: React.CSSProperties = {};

function Login({ onSignup }: { onSignup: () => void }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(loginClient, null);
  const [email, setEmail] = useState("");
  const [forgot, setForgot] = useState(false);
  const [reset, setReset] = useState<"idle" | "sending" | "sent">("idle");

  async function sendReset() {
    if (!email.trim()) return;
    setReset("sending");
    await requestPasswordReset(email.trim()).catch(() => {});
    setReset("sent");
  }

  return (
    <>
      <form action={formAction} onSubmit={() => { try { localStorage.setItem(HAS_ACCOUNT, "1"); } catch { /* navigation privée */ } }}>
        <NextField />
        <label className="ep-af">
          <span>{t("Email")}</span>
          <input name="email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" required placeholder={t("ton@email.com")} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {forgot ? (
          reset === "sent" ? (
            <p className="ep-auth-fine" role="status">{t("Si un compte existe avec cet email, un lien de réinitialisation vient d'être envoyé.")}</p>
          ) : (
            <button type="button" className="ep-btn-primary" onClick={sendReset} disabled={reset === "sending" || !email.trim()}>{reset === "sending" ? t("Envoi...") : t("Envoyer le lien")}</button>
          )
        ) : (
          <>
            <label className="ep-af">
              <span>{t("Mot de passe")}</span>
              <PasswordInput name="password" required placeholder="••••••••" inputStyle={BARE} autoComplete="current-password" />
            </label>
            {state?.error && <AuthError attempt={state}>{state.error}</AuthError>}
            <button type="submit" disabled={pending} className="ep-btn-primary">{pending ? t("Connexion…") : t("Me connecter")}</button>
          </>
        )}
      </form>
      <button type="button" className="ep-auth-link" onClick={() => { setForgot(!forgot); setReset("idle"); }}>{forgot ? t("Retour à la connexion") : t("Mot de passe oublié ?")}</button>
      <button type="button" className="ep-auth-link" onClick={onSignup}>{t("Nouveau ici ?")} <b>{t("Créer mon compte")}</b></button>
    </>
  );
}

export default function ClientAuth({ login, sample }: { login: boolean; sample: { salle: SessionLine[]; maison: SessionLine[] } }) {
  const t = useT();
  const [tab, setTab] = useState<"inscription" | "connexion">(login ? "connexion" : "inscription");
  const [created, setCreated] = useState(false);
  // Programme composé sur l'accueil (components/landing/TryProgram.tsx) : ses choix l'attendent ici.
  const [kept, setKept] = useState<string | null>(null);

  // Un appareil qui s'est déjà connecté ouvre la connexion.
  useEffect(() => {
    const { seances, lieu } = loadDraft(ARRIVAL_DRAFT)?.answers ?? {};
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique du stockage local au montage
    if (typeof seances === "string" && lieu) setKept(seances);
    try {
      if (localStorage.getItem(HAS_ACCOUNT) === "1") setTab("connexion");
    } catch { /* navigation privée */ }
  }, []);

  const title = created ? t("Ton espace est prêt.") : tab === "connexion" ? t("Te revoilà.") : kept ? t("Ton programme est gardé.") : t("Ta première séance ressemble à ça.");
  const sub = created ? t("Tu commences solo, ou avec quelqu'un ?") : tab === "connexion" ? null : kept ? t("{n} séances par semaine. Crée ton compte, et il t'attend dedans. 60 jours gratuits, sans carte bancaire.").replace("{n}", kept) : t("Quelques questions et l'appli la règle sur toi. 60 jours gratuits, sans carte bancaire.");

  return (
    <div className="ep-auth">
      <div className="ep-auth-top">
        <Satin />
        <Link href="/" className="ep-auth-back" aria-label={t("Retour")}><ChevronLeft size={24} /></Link>
        <div style={{ width: "fit-content" }}><EPLogo size="md" showCoaching={false} /></div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
        {!created && tab === "inscription" && !kept && <FirstSession sample={sample} />}
      </div>
      <main className="ep-auth-body">
        {!created && (
          <SocialAuthButtons
            role="client"
            separator
            note={
              <p className="ep-auth-fine" style={{ marginTop: 10, textAlign: "center" }}>
                {t("En continuant, tu acceptes les")} <Link href="/legal/cgu">{t("CGU")}</Link> {t("et la")} <Link href="/legal/confidentialite">{t("politique de confidentialité")}</Link>.
              </p>
            }
          />
        )}
        {tab === "connexion" ? (
          <Login onSignup={() => setTab("inscription")} />
        ) : (
          <Suspense fallback={null}>
            <SignupFlow onLoginClick={() => setTab("connexion")} onCreated={() => setCreated(true)} />
          </Suspense>
        )}
      </main>
    </div>
  );
}
