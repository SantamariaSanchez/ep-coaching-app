"use client";

import { useT } from "@/components/i18n/I18nProvider";
import Link from "next/link";
import { LifeBuoy, FileText, ShieldCheck, ScrollText, ChevronRight } from "lucide-react";

const LINKS = [
  { label: "Assistance", href: "/support", icon: LifeBuoy },
  { label: "Conditions d'utilisation", href: "/legal/cgu", icon: FileText },
  { label: "Conditions de vente", href: "/legal/cgv", icon: ScrollText },
  { label: "Politique de confidentialité", href: "/legal/confidentialite", icon: ShieldCheck },
];

export default function LegalLinksCard() {
  const t = useT();
  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-5 mb-4">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
        {t("Assistance & légal")}
      </p>
      <div className="space-y-0.5">
        {LINKS.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center justify-between py-2.5 border-b border-(--ep-line)/10 last:border-0 group"
          >
            <span className="flex items-center gap-2.5 text-sm text-(--ep-strong) font-medium">
              <Icon size={14} className="text-(--ep-muted)" />
              {t(label)}
            </span>
            <ChevronRight size={13} className="text-(--ep-muted) group-hover:text-(--ep-ink)/50 transition-colors" />
          </Link>
        ))}
      </div>
    </div>
  );
}
