"use client";

import { useState } from "react";
import { ShoppingBasket, Timer, Vibrate, Volume2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { setDeviceSetting, useDeviceSettings } from "@/lib/device-settings";
import { setPantryAutoAction } from "@/app/actions/user-settings";
import { Group, PickRow, SwitchRow } from "@/components/settings/SettingsKit";
import { safeAction } from "@/lib/safe-action";

const REST = [0, 60, 120, 180, 240, 300, 360];

// Le minuteur vaut pour cet appareil, le stock suit le compte.
export default function TrainingNutritionCard({ initialPantryAuto }: { initialPantryAuto: boolean }) {
  const t = useT();
  const toast = useToast();
  const device = useDeviceSettings();
  const [pantryAuto, setPantryAuto] = useState(initialPantryAuto);

  async function changePantry(v: boolean) {
    setPantryAuto(v);
    const res = await safeAction(() => setPantryAutoAction(v));
    if (res.error) { setPantryAuto(!v); toast(t(res.error), { error: true }); }
  }
  // Une ancienne valeur (90 s) reste choisie et visible.
  const values = [...new Set([...REST, device.restDefaultSeconds])].sort((a, b) => a - b);

  return (
    <>
      <Group>
        <PickRow
          icon={Timer}
          title={t("Repos par défaut")}
          value={device.restDefaultSeconds}
          onChange={(v) => setDeviceSetting("restDefaultSeconds", v)}
          options={values.map((s) => ({ value: s, label: s === 0 ? "Selon l'effort" : s % 60 ? `${s} s` : `${s / 60} min` }))}
        />
        <SwitchRow icon={Volume2} title={t("Son en fin de repos")} on={device.restSound} onChange={(v) => setDeviceSetting("restSound", v)} />
        <SwitchRow icon={Vibrate} title={t("Vibration en fin de repos")} on={device.restVibration} onChange={(v) => setDeviceSetting("restVibration", v)} />
      </Group>
      <Group>
        <SwitchRow icon={ShoppingBasket} title={t("Mon stock baisse tout seul")} hint={t("Quand tu notes un repas")} on={pantryAuto} onChange={(v) => void changePantry(v)} />
      </Group>
    </>
  );
}
