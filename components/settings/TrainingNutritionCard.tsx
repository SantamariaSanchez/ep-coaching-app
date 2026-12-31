"use client";

import { Timer, Gamepad2, Vibrate, Volume2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { setDeviceSetting, useDeviceSettings } from "@/lib/device-settings";
import { Group, PickRow, SwitchRow } from "@/components/settings/SettingsKit";

const REST = [0, 60, 120, 180, 240, 300, 360];

// Le minuteur vaut pour cet appareil.
export default function TrainingNutritionCard() {
  const t = useT();
  const device = useDeviceSettings();
  // Une ancienne valeur (90 s) reste choisie et visible.
  const values = [...new Set([...REST, device.restDefaultSeconds])].sort((a, b) => a - b);

  return (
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
        <SwitchRow icon={Gamepad2} title={t("Mini-jeux pendant le repos")} on={device.restGames} onChange={(v) => setDeviceSetting("restGames", v)} />
    </Group>
  );
}
