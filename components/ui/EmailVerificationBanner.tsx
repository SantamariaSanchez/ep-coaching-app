"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { MailWarning, X } from "lucide-react";
import { resendVerificationEmail } from "@/app/actions/email-verification";

// Bandeau discret affiché tant que l'email n'est pas confirmé. Volontairement
// non bloquant : le compte reste pleinement utilisable, on ne réintroduit
// aucune friction dans l'inscription en 30 secondes.
export default function EmailVerificationBanner({ email }: { email: string | null }) {
  const t = useT();
  const [hidden, setHidden] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (hidden) return null;

  async function resend() {
    setSending(true);
    setError(null);
    const res = await resendVerificationEmail();
    setSending(false);
    if (res.error) setError(res.error);
    else setSent(true);
  }

  return (
    <div
      className="flex items-center gap-3 px-4 py-2.5 bg-(--ep-s1) border-b border-(--ep-line)/35"
      style={{ boxShadow: "inset 0 -12px 24px -20px rgba(var(--ep-accent-rgb),0.55)" }}
    >
      <MailWarning size={15} className="text-(--ep-accent) flex-shrink-0" strokeWidth={2} />
      <p className="text-[12px] text-(--ep-ink)/70 leading-snug flex-1 m-0">
        {sent ? (
          <>{t("Email envoyé")}{email ? ` à ${email}` : ""}{t(". Pense à regarder tes spams.")}</>
        ) : (
          <>
            {t("Confirme ton adresse email pour sécuriser ton compte.")}
            <span className="hidden sm:inline text-(--ep-muted)">
              {" "}
              {t("C'est ce qui te permet de le récupérer si tu perds ton mot de passe.")}
            </span>
          </>
        )}
      </p>

      {!sent && (
        <button
          onClick={resend}
          disabled={sending}
          className="flex-shrink-0 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-ink) disabled:opacity-50 transition-colors"
        >
          {sending ? t("Envoi…") : t("Renvoyer")}
        </button>
      )}

      <button
        onClick={() => setHidden(true)}
        aria-label={t("Masquer")}
        className="flex-shrink-0 text-(--ep-muted) hover:text-(--ep-strong) transition-colors"
      >
        <X size={14} />
      </button>

      {error && (
        <span className="text-[11px] text-red-400 flex-shrink-0">{t(error)}</span>
      )}
    </div>
  );
}
