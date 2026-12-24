"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages, Home, Vibrate, SlidersHorizontal, Trophy } from "lucide-react";
import { LOCALES, type Locale } from "@/lib/i18n";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { setLocaleAction } from "@/app/actions/user-settings";
import { setDeviceSetting, useDeviceSettings } from "@/lib/device-settings";
import { Group, LinkRow, PickRow, SwitchRow } from "@/components/settings/SettingsKit";
import { safeAction } from "@/lib/safe-action";

const START_PAGES: Record<"coach" | "client", { value: string; label: string }[]> = {
  client: [
    { value: "", label: "Aujourd'hui" },
    { value: "program", label: "Programme" },
    { value: "logbook", label: "Logbook" },
    { value: "nutrition", label: "Nutrition" },
    { value: "performances", label: "Performances" },
    { value: "messages", label: "Messages" },
  ],
  coach: [
    { value: "", label: "Tableau de bord" },
    { value: "clients", label: "Clients" },
    { value: "messages", label: "Messages" },
    { value: "studio", label: "Studio" },
    { value: "moi/programme", label: "Programme" },
    { value: "moi/nutrition", label: "Nutrition" },
  ],
};

// Langue, page d'ouverture, vibrations. Côté cliente, « Mon appli » et ses
// disciplines sont dans la rubrique « Toi ».
export default function LanguageDisplayCard({ space }: { space: "coach" | "client" }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const device = useDeviceSettings();
  const [, startTransition] = useTransition();
  const [lang, setLang] = useState<Locale>(locale);

  function changeLocale(next: Locale) {
    const previous = lang;
    setLang(next);
    startTransition(async () => {
      const result = await safeAction(() => setLocaleAction(next));
      // Échec (refus ou coupure) : la puce revient sur la langue réellement
      // enregistrée au lieu d'afficher un choix jamais pris en compte.
      if (result.error) setLang(previous);
      router.refresh();
    });
  }

  return (
    <Group>
      <PickRow icon={Languages} title={t("Langue")} value={lang} onChange={changeLocale} options={LOCALES.map((l) => ({ value: l.value, label: l.native }))} />
      <PickRow icon={Home} title={t("Page d'ouverture")} value={device.startPage} onChange={(v) => setDeviceSetting("startPage", v)} options={START_PAGES[space]} />
      <SwitchRow icon={Vibrate} title={t("Vibrations")} on={device.haptics} onChange={(v) => setDeviceSetting("haptics", v)} />
      {space === "coach" && <LinkRow icon={SlidersHorizontal} title={t("Mon appli")} href="/dashboard/coach/mon-appli" />}
      {space === "coach" && <LinkRow icon={Trophy} title={t("Mes disciplines")} href="/dashboard/coach/moi/performances" />}
    </Group>
  );
}
