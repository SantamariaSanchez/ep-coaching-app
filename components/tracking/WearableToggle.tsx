"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";

// « Bague ou montre » : un seul interrupteur. Allumé, le bilan ne demande
// plus rien de ce qu'elle mesure (sommeil, pas, fréquence cardiaque).
export default function WearableToggle({ value, onSet }: { value: boolean; onSet: (has: boolean) => Promise<{ error?: string }> }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [on, show] = useOptimistic(value);

  function toggle() {
    start(async () => {
      show(!value);
      const res = await onSet(!value);
      if (res.error) toast(t(res.error), { error: true });
      else router.refresh();
    });
  }

  return (
    <button type="button" role="switch" aria-checked={on} disabled={pending} onClick={toggle} className="ep-group-row" style={{ paddingInline: 2 }}>
      <span className="ep-group-text">
        <strong>{t("Bague ou montre")}</strong>
        <small>{t("Plus de sommeil ni de pas à remplir")}</small>
      </span>
      <span className="ep-switch" data-on={on || undefined} aria-hidden><i /></span>
    </button>
  );
}
