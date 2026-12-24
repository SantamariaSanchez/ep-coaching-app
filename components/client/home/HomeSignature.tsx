import Link from "next/link";
import Pic from "@/components/ui/Pic";
import type { PicName } from "@/lib/pics";
import { getT } from "@/lib/i18n-server";

// Raccourcis ronds et illustrés, qu'on fait défiler du doigt. Choisis d'après
// le profil (lib/home-actions.ts), sans ceux que l'écran montre déjà.

export type QuickActionItem = { href: string; label: string; pic: PicName };

export async function QuickActions({ items, title }: { items: QuickActionItem[]; title?: string }) {
  const t = await getT();
  if (items.length === 0) return null;
  return (
    <section className="ep-sec animate-fade-up stagger-3">
      {title && <div className="ep-sec-head"><h2>{t(title)}</h2></div>}
      <nav aria-label={t(title ?? "Raccourcis")} className="ep-rounds" data-no-swipe>
        {items.map(({ href, label, pic }) => (
          <Link key={href} href={href}>
            <Pic name={pic} size={72} round />
            <span>{t(label)}</span>
          </Link>
        ))}
      </nav>
    </section>
  );
}
