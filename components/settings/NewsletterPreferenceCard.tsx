"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useTransition } from "react";
import { Mail, Check } from "lucide-react";
import { subscribeToNewsletter, setMarketingEmailsEnabled } from "@/app/actions/newsletter";
import { safeAction } from "@/lib/safe-action";

// Newsletter (2026-09-10) : inscription depuis l'appli pour un membre qui
// avait décoché la case au signup. Depuis le 15/12 : interrupteur « Relances
// et suggestions par email », même préférence que le lien « Ne plus recevoir
// ces emails » présent en pied des emails (page /desinscription).
export default function NewsletterPreferenceCard({
  initialSubscribed,
  initialMarketingEnabled = true,
}: {
  initialSubscribed: boolean;
  /** Emails d'information (newsletter, relances, suggestions). Faux = désinscrit. */
  initialMarketingEnabled?: boolean;
}) {
  const t = useT();
  const [subscribed, setSubscribed] = useState(initialSubscribed);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [marketingEnabled, setMarketingEnabled] = useState(initialMarketingEnabled);

  function toggleMarketing() {
    const next = !marketingEnabled;
    setError(null);
    setMarketingEnabled(next);
    startTransition(async () => {
      const result = await safeAction(() => setMarketingEmailsEnabled(next));
      if (result.error) {
        setMarketingEnabled(!next);
        setError(result.error);
      }
    });
  }

  function subscribe() {
    setError(null);
    startTransition(async () => {
      const result = await safeAction(() => subscribeToNewsletter());
      if (result.error) setError(result.error);
      else setSubscribed(true);
    });
  }

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-5 mb-4">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
        <Mail size={12} />{" "}{t("Newsletter")}
      </p>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-(--ep-strong)">{t("EP Coaching par email")}</p>
          <p className="text-[11px] text-(--ep-muted) mt-0.5 leading-relaxed">
            {t("Conseils entraînement, nutrition, mindset. Désinscription en un clic à tout moment depuis n'importe quel email reçu.")}
          </p>
        </div>
        {subscribed ? (
          <span className="flex items-center gap-1.5 flex-shrink-0 text-[11px] font-semibold text-green-400">
            <Check size={13} />{" "}{t("Inscrit")}
          </span>
        ) : (
          <button
            type="button"
            onClick={subscribe}
            disabled={isPending}
            className="flex-shrink-0 text-[11px] font-semibold uppercase tracking-wider text-(--ep-accent) border border-(--ep-accent)/40 rounded-lg px-3 py-2 disabled:opacity-50"
          >
            {isPending ? "..." : t("S'inscrire")}
          </button>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 mt-4 pt-4 border-t border-(--ep-line)/15">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-(--ep-strong)">{t("Relances et suggestions par email")}</p>
          <p className="text-[11px] text-(--ep-muted) mt-0.5 leading-relaxed">
            {t("Newsletter, rappels quand tu décroches, guides conseillés. Les emails de sécurité et d'abonnement arrivent toujours.")}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={marketingEnabled}
          aria-label={t("Relances et suggestions par email")}
          onClick={toggleMarketing}
          disabled={isPending}
          className={`relative flex-shrink-0 w-11 h-6 rounded-full transition-colors disabled:opacity-50 ${marketingEnabled ? "bg-(--ep-accent)" : "bg-(--ep-line)/40"}`}
        >
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${marketingEnabled ? "translate-x-5" : ""}`} />
        </button>
      </div>
      {error && <p className="text-[11px] text-(--ep-pink) mt-2">{t(error)}</p>}
    </div>
  );
}
