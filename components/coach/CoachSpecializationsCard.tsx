"use client";

import { useState } from "react";
import { Tags } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { PickRow } from "@/components/settings/SettingsKit";
import { updateSpecializations } from "@/app/dashboard/coach/profile/actions";
import { COACH_SPECIALIZATIONS } from "@/lib/coach-specializations";
import { safeAction } from "@/lib/safe-action";

/** Ce qui permet de trouver le bon coach dans l'annuaire. Rien coché : généraliste. */
export default function CoachSpecializationsCard({ initialSpecializations }: { initialSpecializations: string[] }) {
  const t = useT();
  const toast = useToast();
  const [picked, setPicked] = useState(initialSpecializations);
  async function toggle(tag: string) {
    const before = picked;
    const next = picked.includes(tag) ? picked.filter((x) => x !== tag) : [...picked, tag];
    setPicked(next);
    const res = await safeAction(() => updateSpecializations(next));
    if (res.error) { setPicked(before); toast(t(res.error), { error: true }); }
  }
  return <PickRow icon={Tags} title={t("Spécialités")} values={picked} options={COACH_SPECIALIZATIONS.map((s) => ({ value: s as string, label: s as string }))} onChange={(v) => void toggle(v)} />;
}
