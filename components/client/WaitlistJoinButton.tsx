"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { joinWaitlist } from "@/app/dashboard/client/abonnement/actions";
import { safeAction } from "@/lib/safe-action";

/** Le coach est complet : un geste, et il est prévenu dès qu'une place s'ouvre. */
export default function WaitlistJoinButton({ alreadyOnWaitlist }: { alreadyOnWaitlist: boolean }) {
  const t = useT();
  const toast = useToast();
  const [joined, setJoined] = useState(alreadyOnWaitlist);
  async function join() {
    setJoined(true);
    const res = await safeAction(() => joinWaitlist(""));
    if (res.error) { setJoined(false); toast(t(res.error), { error: true }); }
  }
  return (
    <button type="button" className="ep-hero-btn" disabled={joined} onClick={() => void join()}>
      {joined ? <><Check size={20} aria-hidden /> {t("Tu es prévenue dès qu'une place s'ouvre")}</> : t("Me prévenir")}
    </button>
  );
}
