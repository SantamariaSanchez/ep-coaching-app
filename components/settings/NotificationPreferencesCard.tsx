"use client";

import { useState } from "react";
import { HeartHandshake, MessagesSquare, type LucideIcon } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { CATEGORY_META, MUTABLE_CATEGORIES, type NotificationCategory } from "@/lib/notification-preferences";
import { setNotificationCategoryMuted } from "@/app/actions/notification-preferences";
import { Group, SwitchRow } from "@/components/settings/SettingsKit";
import { safeAction } from "@/lib/safe-action";

const ICONS: Partial<Record<NotificationCategory, LucideIcon>> = { coaching: HeartHandshake, communaute: MessagesSquare };

/** Ce qui passe dans les notifications. L'autorisation du téléphone est dans PermissionsCard. */
export default function NotificationPreferencesCard({ initialMuted, coach = false }: { initialMuted: NotificationCategory[]; coach?: boolean }) {
  const t = useT();
  const toast = useToast();
  const [muted, setMuted] = useState<ReadonlySet<NotificationCategory>>(new Set(initialMuted));

  async function change(c: NotificationCategory, on: boolean) {
    const set = (off: boolean) => setMuted((m) => { const n = new Set(m); if (off) n.add(c); else n.delete(c); return n; });
    set(!on);
    const res = await safeAction(() => setNotificationCategoryMuted(c, !on));
    if (res.error) { set(on); toast(t(res.error), { error: true }); }
  }

  return (
    <Group>
      {MUTABLE_CATEGORIES.map((c) => <SwitchRow key={c} icon={ICONS[c] ?? MessagesSquare} title={t(CATEGORY_META[c].label)} hint={t((coach && CATEGORY_META[c].coachDescription) || CATEGORY_META[c].description)} on={!muted.has(c)} onChange={(v) => void change(c, v)} />)}
    </Group>
  );
}
