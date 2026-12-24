"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";

// Montre, bague, téléphone : tout se relie sur une seule page.
export default function ConnectionsCard({ href }: { href: string }) {
  const t = useT();
  return (
    <Link href={href} className="ep-tile ep-tile-row mb-4">
      <Pic name="telephone" size={48} />
      <span className="ep-tile-text"><strong>{t("Applis connectées")}</strong></span>
      <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
    </Link>
  );
}
