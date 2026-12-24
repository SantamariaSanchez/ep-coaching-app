"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { setLeaderboardVisible } from "@/app/actions/privacy";
import { Group, SwitchRow } from "@/components/settings/SettingsKit";
import { safeAction } from "@/lib/safe-action";

/** Masquée, elle garde ses points et sa place : les autres ne la voient plus. */
export default function MemberPrivacyCard({ initialVisible }: { initialVisible: boolean }) {
  const t = useT();
  const toast = useToast();
  const [visible, setVisible] = useState(initialVisible);
  async function change(v: boolean) {
    setVisible(v);
    const res = await safeAction(() => setLeaderboardVisible(v));
    if (res.error) { setVisible(!v); toast(t(res.error), { error: true }); }
  }
  return <Group><SwitchRow icon={Trophy} title={t("Visible dans le classement")} hint={t("Ton prénom, ta photo et tes points")} on={visible} onChange={(v) => void change(v)} /></Group>;
}
