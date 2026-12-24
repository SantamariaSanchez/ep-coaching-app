"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Apple, CalendarCheck, Flag, SlidersHorizontal, Target, TrendingUp, Trophy, type LucideIcon } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { PREFERENCE_QUESTIONS, type MemberPreferences } from "@/lib/personalization";
import { saveMemberPreferences } from "@/app/onboarding/actions";
import { Group, LinkRow, PickRow } from "@/components/settings/SettingsKit";
import { safeAction } from "@/lib/safe-action";

const ROW: Record<string, { label: string; icon: LucideIcon }> = {
  primary_goal: { label: "Objectif", icon: Target },
  experience_level: { label: "Niveau", icon: TrendingUp },
  training_frequency: { label: "Séances par semaine", icon: CalendarCheck },
  tracks_nutrition: { label: "Je note ce que je mange", icon: Apple },
  biggest_obstacle: { label: "Ce qui me freine", icon: Flag },
};
const ORDER = Object.keys(ROW);

/** Ce qui règle son accueil et ses messages. Un objectif change : il se change ici. */
export default function PreferencesCard({ initialPreferences }: { initialPreferences: MemberPreferences | null }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [answers, setAnswers] = useState<Partial<Record<string, string | null>>>((initialPreferences ?? {}) as Record<string, string | null>);

  async function save(key: string, value: string) {
    const before = answers[key] ?? null;
    setAnswers((a) => ({ ...a, [key]: value }));
    const res = await safeAction(() => saveMemberPreferences({ [key]: value } as Partial<MemberPreferences>));
    if (res.error) { setAnswers((a) => ({ ...a, [key]: before })); toast(t(res.error), { error: true }); return; }
    router.refresh();
  }

  return (
    <>
      <Group>
        {[...PREFERENCE_QUESTIONS].sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key)).map((q) => (
          <PickRow key={q.key} icon={ROW[q.key].icon} title={t(ROW[q.key].label)} value={answers[q.key] ?? ""} options={q.options as { value: string; label: string }[]} onChange={(v) => void save(q.key, v)} />
        ))}
      </Group>
      <Group>
        <LinkRow icon={SlidersHorizontal} title={t("Mon appli")} href="/dashboard/client/mon-appli" />
        <LinkRow icon={Trophy} title={t("Mes disciplines")} href="/dashboard/client/performances" />
      </Group>
    </>
  );
}
