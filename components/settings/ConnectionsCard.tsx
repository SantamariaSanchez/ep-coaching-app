"use client";

import { Watch } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { Group, LinkRow } from "@/components/settings/SettingsKit";

// Montre, bague, téléphone : tout se relie sur une seule page.
export default function ConnectionsCard({ href }: { href: string }) {
  const t = useT();
  return <Group><LinkRow icon={Watch} title={t("Applis connectées")} href={href} /></Group>;
}
