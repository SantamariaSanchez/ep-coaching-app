"use client";

import { useRouter } from "next/navigation";
import { HeartHandshake, LogOut } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { ActionRow, LinkRow, TextRow } from "@/components/settings/SettingsKit";
import { joinPersonalCoach, leavePersonalCoach } from "@/app/dashboard/coach/profile/actions";
import { safeAction } from "@/lib/safe-action";

/** Un coach peut être suivi par un autre : il entre son code d'invitation. */
export default function PersonalCoachCard({ linkedCoachName }: { linkedCoachName: string | null }) {
  const t = useT();
  const toast = useToast();
  const ask = useConfirm();
  const router = useRouter();
  if (!linkedCoachName) {
    return <TextRow icon={HeartHandshake} title={t("Mon propre coach")} value="" placeholder={t("Code d'invitation")} hint={t("Le code que ton coach t'a donné.")} action="Rejoindre" onSave={async (v) => { const res = await safeAction(() => joinPersonalCoach(v)); if (!res.error) router.refresh(); return res.error; }} />;
  }
  return (
    <>
      <LinkRow icon={HeartHandshake} title={t("Mon propre coach")} side={linkedCoachName} href="/dashboard/client" />
      <ActionRow
        icon={LogOut}
        title={t("Quitter ce coach")}
        danger
        onClick={() => void (async () => {
          if (!(await ask(t("Quitter ce coach ?"), { danger: true, confirmLabel: t("Quitter") }))) return;
          const res = await safeAction(() => leavePersonalCoach());
          if (res.error) toast(t(res.error), { error: true }); else router.refresh();
        })()}
      />
    </>
  );
}
