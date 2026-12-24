"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { toggleDirectoryVisible } from "@/app/dashboard/coach/profile/actions";
import { SwitchRow } from "@/components/settings/SettingsKit";
import { safeAction } from "@/lib/safe-action";

export default function PrivacyCard({ initialVisible }: { initialVisible: boolean }) {
  const t = useT();
  const toast = useToast();
  const [visible, setVisible] = useState(initialVisible);
  async function change(v: boolean) {
    setVisible(v);
    const res = await safeAction(() => toggleDirectoryVisible(v));
    if (res.error) { setVisible(!v); toast(t(res.error), { error: true }); }
  }
  return <SwitchRow icon={Eye} title={t("Visible dans l'annuaire des coachs")} on={visible} onChange={(v) => void change(v)} />;
}
