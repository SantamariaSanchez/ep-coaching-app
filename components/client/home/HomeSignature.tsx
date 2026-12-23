import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { getT } from "@/lib/i18n-server";

// Quatre raccourcis choisis d'après le profil (lib/home-actions.ts), sans
// ceux que l'écran montre déjà (séance, repas, bilan).

export type QuickActionItem = { href: string; label: string; icon: LucideIcon };

export async function QuickActions({ items }: { items: QuickActionItem[] }) {
  const t = await getT();
  if (items.length === 0) return null;
  return (
    <nav aria-label={t("Raccourcis")} className="ep-shortcuts animate-fade-up stagger-3" style={{ gridTemplateColumns: `repeat(${Math.min(4, items.length)}, minmax(0, 1fr))` }}>
      {items.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className="ep-shortcut">
          <Icon size={22} strokeWidth={1.9} aria-hidden />
          <span>{t(label)}</span>
        </Link>
      ))}
    </nav>
  );
}
