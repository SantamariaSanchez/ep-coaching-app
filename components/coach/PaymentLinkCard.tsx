"use client";

import { useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { TextRow } from "@/components/settings/SettingsKit";
import { updateExternalPaymentLink } from "@/app/dashboard/coach/profile/actions";
import { safeAction } from "@/lib/safe-action";

export default function PaymentLinkCard({ initialLink }: { initialLink: string | null }) {
  const t = useT();
  const router = useRouter();
  return (
    <TextRow
      icon={CreditCard}
      title={t("Lien de paiement")}
      type="url"
      value={initialLink ?? ""}
      side={(initialLink ?? "").replace(/^https:\/\/(www\.)?/, "")}
      placeholder="https://buy.stripe.com/..."
      onSave={async (v) => { const res = await safeAction(() => updateExternalPaymentLink(v)); if (!res.error) router.refresh(); return res.error; }}
    />
  );
}
