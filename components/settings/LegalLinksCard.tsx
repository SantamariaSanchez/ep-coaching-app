"use client";

import { FileText, LifeBuoy, ScrollText, ShieldCheck } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { Group, LinkRow } from "@/components/settings/SettingsKit";

const LINKS = [
  { label: "Assistance", href: "/support", icon: LifeBuoy },
  { label: "Conditions d'utilisation", href: "/legal/cgu", icon: FileText },
  { label: "Conditions de vente", href: "/legal/cgv", icon: ScrollText },
  { label: "Politique de confidentialité", href: "/legal/confidentialite", icon: ShieldCheck },
];

export default function LegalLinksCard() {
  const t = useT();
  return <Group>{LINKS.map(({ label, href, icon }) => <LinkRow key={href} icon={icon} title={t(label)} href={href} />)}</Group>;
}
