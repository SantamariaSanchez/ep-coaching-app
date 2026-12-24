"use client";

import { useEffect, useState } from "react";
import { Sparkles, Type } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { Group, PickRow, SwitchRow } from "@/components/settings/SettingsKit";
import { DEFAULT_ACCESSIBILITY, TEXT_SCALE_OPTIONS, readAccessibility, saveAccessibility, type AccessibilitySettings } from "@/lib/accessibility";

// Le zoom à deux doigts est coupé dans l'appli (viewport userScalable=false) :
// ce réglage est la seule façon d'agrandir pour une personne qui voit mal.
export default function AccessibilityCard() {
  const t = useT();
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_ACCESSIBILITY);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronisation unique avec localStorage après montage
    setSettings(readAccessibility());
  }, []);
  function update(patch: Partial<AccessibilitySettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveAccessibility(next);
  }
  return (
    <Group>
      <PickRow icon={Type} title={t("Taille du texte")} value={settings.textScale} options={TEXT_SCALE_OPTIONS} onChange={(v) => update({ textScale: v })} />
      <SwitchRow icon={Sparkles} title={t("Moins d'animations")} on={settings.reduceMotion} onChange={(v) => update({ reduceMotion: v })} />
    </Group>
  );
}
