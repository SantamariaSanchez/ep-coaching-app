"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { EPLogo } from "@/components/ui/EPLogo";
import PasswordInput from "@/components/ui/PasswordInput";
import { createClientSupabase } from "@/lib/supabase-client";
import { isPasswordPwned, PWNED_PASSWORD_MESSAGE } from "@/lib/pwned-password";

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--ep-s2)",
  border: "1px solid rgba(var(--ep-ink-rgb),0.16)",
  borderRadius: 12,
  color: "var(--ep-ink)",
  padding: "14px 16px",
  fontFamily: "var(--font-inter,'Inter'),system-ui,sans-serif",
  fontWeight: 500,
  fontSize: 14,
  outline: "none",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 14,
  fontWeight: 600,
  color: "var(--ep-ink)",
  marginBottom: 7,
};

// Page atteinte après avoir cliqué sur le lien reçu par email (via
// /auth/callback?next=/auth/reset-password, qui échange déjà le code contre
// une session) — jusqu'ici il n'existait aucune page pour saisir le nouveau
// mot de passe, le lien connectait l'utilisateur sans rien lui permettre de
// changer.
export default function ResetPasswordPage() {
  const t = useT();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("8 caractères minimum.");
      return;
    }
    setSubmitting(true);
    setError(null);

    // Vérification anti mot de passe fuité : seul le préfixe du SHA1 quitte le
    // navigateur, jamais le mot de passe (voir lib/pwned-password.ts).
    if (await isPasswordPwned(password)) {
      setSubmitting(false);
      setError(PWNED_PASSWORD_MESSAGE);
      return;
    }

    const supabase = createClientSupabase();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (updateError) {
      setError("Impossible de mettre à jour le mot de passe. Le lien a peut-être expiré, redemande-en un.");
      return;
    }
    setDone(true);
    setTimeout(() => {
      router.push("/dashboard/client");
      router.refresh();
    }, 1500);
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 20px",
      }}
    >
      <div style={{ width: "100%", maxWidth: 420 }}>
        <div className="animate-fade-up" style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
            <EPLogo size="md" showCoaching />
          </div>
        </div>

        {done ? (
          <div style={{ textAlign: "center" }}>
            <CheckCircle2 size={40} style={{ color: "var(--ep-ok)", margin: "0 auto 14px" }} />
            <p style={{ color: "var(--ep-ink)", fontSize: 15, fontWeight: 600 }}>{t("Mot de passe mis à jour.")}</p>
            <p style={{ color: "var(--ep-muted)", fontSize: 13, marginTop: 6 }}>{t("Redirection...")}</p>
          </div>
        ) : (
          <>
            <h2 style={{ fontWeight: 600, fontSize: 20, color: "var(--ep-ink)", letterSpacing: "-0.03em", margin: "0 0 20px", textAlign: "center" }}>
              {t("Choisis un nouveau mot de passe")}
            </h2>
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                {/* Un seul champ : l'œil montre ce qui est tapé, le retaper
                    n'apprend rien de plus. */}
                <label htmlFor="new-password" style={labelStyle}>{t("Nouveau mot de passe")}</label>
                <PasswordInput
                  id="new-password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  inputStyle={inputStyle}
                  autoComplete="new-password"
                  required
                />
                <p style={{ fontSize: 13, margin: "8px 0 0", color: password.length >= 8 ? "var(--ep-ok)" : "var(--ep-muted)" }}>
                  {t("8 caractères minimum.")}
                </p>
              </div>

              {error && (
                <div style={{
                  display: "flex", alignItems: "center", gap: 10, padding: "12px 16px",
                  background: "rgba(var(--ep-accent-rgb),0.08)", border: "1px solid rgba(var(--ep-accent-rgb),0.25)", borderRadius: 8,
                }}>
                  <span style={{ color: "var(--ep-accent)", flexShrink: 0 }}><Glyph value="⚠" /></span>
                  <p style={{ fontSize: 13, color: "var(--ep-pink)", margin: 0, fontWeight: 500 }}>{t(error)}</p>
                </div>
              )}

              <button type="submit" disabled={submitting} className="ep-btn-primary" style={{ width: "100%", minHeight: 50 }}>
                {submitting ? t("Enregistrement...") : t("Enregistrer le mot de passe")}
              </button>
            </form>

            <Link
              href="/"
              style={{
                display: "block", width: "100%", textAlign: "center",
                marginTop: 8, lineHeight: "44px", color: "var(--ep-muted)", fontSize: 14, fontWeight: 600, textDecoration: "none",
              }}
            >
              {t("Retour à l'accueil")}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
