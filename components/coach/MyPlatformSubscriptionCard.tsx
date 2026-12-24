"use client";

import { BadgeCheck } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import type { CoachBillingInfo } from "@/lib/coach-billing";

const STATUS: Record<string, string> = {
  trialing: "Essai gratuit", active: "Actif", past_due: "Paiement en retard", unpaid: "Impayé",
  canceled: "Annulé", incomplete: "Incomplet", erreur: "Erreur Stripe",
};
const day = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

/** Lecture seule : la résiliation passe par Stripe ou par le fondateur. */
export default function MyPlatformSubscriptionCard({ billing }: { billing: CoachBillingInfo | null }) {
  const t = useT();
  const status = billing?.status ? STATUS[billing.status] : null;
  const hint = !billing || !status ? t("Pas encore de paiement enregistré.")
    : billing.status === "trialing" && billing.trialEnd ? `${t("Jusqu'au")} ${day(billing.trialEnd)}`
    : billing.status === "active" && billing.currentPeriodEnd ? `${billing.amount != null ? `${billing.amount} €, ` : ""}${t("prochain prélèvement le")} ${day(billing.currentPeriodEnd)}`
    : undefined;
  return (
    <div className="ep-group-row">
      <BadgeCheck size={21} strokeWidth={1.8} aria-hidden />
      <span className="ep-group-text"><strong>{t("Mon abonnement")}</strong>{hint && <small>{hint}</small>}</span>
      {status && <span className="ep-group-side">{t(status)}</span>}
    </div>
  );
}
