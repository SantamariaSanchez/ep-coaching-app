"use client";

import Glyph from "@/components/ui/Glyph";
import { requestPasswordReset } from "@/app/auth/password-reset-action";
import { useT } from "@/components/i18n/I18nProvider";
import NextField from "@/components/auth/NextField";
import { useActionState, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Shield } from "lucide-react";
import { EPLogo } from "@/components/ui/EPLogo";
import SocialAuthButtons from "@/components/auth/SocialAuthButtons";
import PasswordInput from "@/components/ui/PasswordInput";
import { loginCoach } from "./actions";
import { useIsIOSApp } from "@/lib/use-native";
import CoachSignupFlow from "./CoachSignupFlow";

function ForgotPassword({ initialEmail, onDone }: { initialEmail: string; onDone: () => void }) {
  const tr = useT();
  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function send() {
    if (!email.trim()) return;
    setSending(true);
    await requestPasswordReset(email.trim()).catch(() => {});
    setSending(false);
    setSent(true);
  }

  return (
    <div style={{
      padding: "14px 16px", borderRadius: 8,
      background: "rgba(var(--ep-ink-rgb),0.03)", border: "1px solid rgba(var(--ep-ink-rgb),0.08)",
    }}>
      {sent ? (
        <p style={{ fontSize: 13, color: "var(--ep-ink)", margin: 0 }}>
          {tr("Si un compte existe avec cet email, un lien de réinitialisation vient d'être envoyé.")}
        </p>
      ) : (
        <>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            placeholder={tr("ton@email.com")} aria-label={tr("ton@email.com")}
            className="ep-input"
            style={{ marginBottom: 10 }}
          />
          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              onClick={send}
              disabled={sending}
              style={{
                flex: 1, height: 40, borderRadius: 8, border: "none",
                background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontWeight: 700, fontSize: 12,
                textTransform: "uppercase", letterSpacing: "0.05em", cursor: "pointer",
              }}
            >
              {sending ? tr("Envoi...") : tr("Envoyer le lien")}
            </button>
            <button
              type="button"
              onClick={onDone}
              style={{ background: "none", border: "none", color: "var(--ep-muted)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
            >
              {tr("Annuler")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function CoachLoginPage() {
  const tr = useT();
  const [state, formAction, pending] = useActionState(loginCoach, null);
  const [email, setEmail] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);
  const [tabChoice, setTab] = useState<"connexion" | "inscription">("inscription");
  // Appli iOS : l'abonnement coach (achat numérique) se prend sur le site,
  // l'appli ne propose que la connexion (règles App Store).
  const iosApp = useIsIOSApp();
  const tab = iosApp ? "connexion" : tabChoice;

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 20px",
        position: "relative",
        zIndex: 1,
      }}
    >
      <div style={{ width: "100%", maxWidth: 400 }}>
        {/* Back link */}
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            color: "var(--ep-muted)",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 600,
            minHeight: 44,
            paddingRight: 12,
            marginBottom: 8,
          }}
        >
          <ChevronLeft size={18} />
          {tr("Retour")}
        </Link>

        {/* Auth card */}
        <div className="ep-auth-card animate-scale-in" style={{ padding: "36px 28px" }}>
          {/* Logo */}
          <div className="animate-fade-up ep-logo-glow" style={{ display: "flex", justifyContent: "center", marginBottom: 24 }}>
            <EPLogo size="md" showCoaching />
          </div>

          {/* Header */}
          <div className="animate-fade-up stagger-2" style={{ textAlign: "center", marginBottom: 32 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
              <Shield size={12} style={{ color: "rgba(var(--ep-accent-rgb),0.65)" }} strokeWidth={2} />
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase", color: "rgba(var(--ep-accent-rgb),0.65)" }}>
                {tr("Espace professionnel")}
              </span>
            </div>
            <h1
              style={{
                fontFamily: "var(--font-inter,'Inter'),system-ui,sans-serif",
                fontWeight: 700,
                fontSize: 26,
                letterSpacing: "-0.05em",
                color: "var(--ep-ink)",
                margin: 0,
                lineHeight: 1.1,
              }}
            >
              {tr("Espace Coach")}
            </h1>
          </div>

          {/* Tabs */}
          <div className="animate-fade-up stagger-2" style={{ display: iosApp ? "none" : "flex", gap: 8, marginBottom: 24 }}>
            {(["inscription", "connexion"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                style={{
                  flex: 1, height: 38, borderRadius: 8, cursor: "pointer",
                  border: `1px solid ${tab === t ? "rgba(var(--ep-accent-rgb),0.5)" : "rgba(var(--ep-ink-rgb),0.12)"}`,
                  background: tab === t ? "rgba(var(--ep-accent-rgb),0.14)" : "transparent",
                  color: tab === t ? "var(--ep-ink)" : "var(--ep-muted)",
                  fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em",
                }}
              >
                {t === "connexion" ? tr("Connexion") : tr("Devenir coach")}
              </button>
            ))}
          </div>

          <div style={{ marginBottom: 18 }}>
            <SocialAuthButtons role="coach" separator />
            {tab === "inscription" && (
              <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--ep-muted)", textAlign: "center" }}>
                {tr("Avec Google ou Apple, ton espace coach s'ouvre en accès gratuit.")}
              </p>
            )}
          </div>

          {tab === "inscription" ? (
            <div className="animate-fade-up stagger-3">
              <CoachSignupFlow />
            </div>
          ) : (
          <form
            action={formAction}
            className="animate-fade-up stagger-3"
            style={{ display: "flex", flexDirection: "column", gap: 18 }}
          >
            <NextField />
            <div>
              <label style={{
                display: "block",
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: "rgba(var(--ep-accent-rgb),0.75)",
                marginBottom: 8,
              }}>
                {tr("Email")}
              </label>
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder={tr("ton@email.com")} aria-label={tr("ton@email.com")}
                className="ep-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label style={{
                display: "block",
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: "rgba(var(--ep-accent-rgb),0.75)",
                marginBottom: 8,
              }}>
                {tr("Mot de passe")}
              </label>
              <PasswordInput
                name="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="ep-input"
              />
              <button
                type="button"
                onClick={() => setForgotOpen((v) => !v)}
                style={{
                  display: "block", marginTop: 8, background: "none", border: "none",
                  color: "var(--ep-muted)", fontSize: 11, fontWeight: 600, cursor: "pointer", padding: 0,
                }}
              >
                {tr("Mot de passe oublié ?")}
              </button>
            </div>

            {forgotOpen && <ForgotPassword initialEmail={email} onDone={() => setForgotOpen(false)} />}

            {state?.error && (
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "12px 16px",
                background: "rgba(var(--ep-accent-rgb),0.08)",
                border: "1px solid rgba(var(--ep-accent-rgb),0.25)",
                borderRadius: 10,
              }}>
                <span style={{ color: "var(--ep-accent)", flexShrink: 0 }}><Glyph value="⚠" /></span>
                <p style={{ fontSize: 13, color: "var(--ep-pink)", margin: 0, fontWeight: 500 }}>
                  {state.error}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={pending}
              className="ep-btn-primary"
              style={{ width: "100%", height: 50, fontSize: 13, marginTop: 4 }}
            >
              {pending ? tr("Connexion…") : tr("SE CONNECTER")}
            </button>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
