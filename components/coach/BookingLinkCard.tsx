"use client";

import { useRouter } from "next/navigation";
import { CalendarCheck } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { TextRow } from "@/components/settings/SettingsKit";
import { updateBookingUrl } from "@/app/dashboard/coach/profile/actions";
import { safeAction } from "@/lib/safe-action";

export default function BookingLinkCard({ initialLink }: { initialLink: string | null }) {
  const t = useT();
  const router = useRouter();
  return (
    <TextRow
      icon={CalendarCheck}
      title={t("Lien pour réserver un appel")}
      type="url"
      value={initialLink ?? ""}
      side={initialLink ? initialLink.replace(/^https:\/\/(www\.)?/, "") : t("Celui de l'appli")}
      placeholder="https://calendly.com/..."
      hint={t("Vide : le formulaire de l'appli.")}
      onSave={async (v) => { const res = await safeAction(() => updateBookingUrl(v)); if (!res.error) router.refresh(); return res.error; }}
    />
  );
}
