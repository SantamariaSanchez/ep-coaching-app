import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { getT } from "@/lib/i18n-server";

// Blocs signature de l'accueil (2026-12-10, « inspire-toi de Canva, Notion,
// Spotify, Boursobank… mais garde ton identité ») :
// - QuickActions : la rangée d'actions rondes des applis bancaires, juste
//   sous l'en-tête. Les quatre gestes du quotidien, à un pouce.
// - ExploreShelf : l'étagère horizontale façon Spotify / Netflix. Chaque
//   carte a une « pochette » en dégradé de la palette EP (rose, bordeaux,
//   noir profond) et le losange du logo, jamais une photo de banque d'images.

export type QuickActionItem = { href: string; label: string; icon: LucideIcon; primary?: boolean };

export async function QuickActions({ items }: { items: QuickActionItem[] }) {
  const t = await getT();
  return (
    <nav aria-label={t("Actions rapides")} className="ep-quick-actions animate-fade-up">
      {items.map(({ href, label, icon: Icon, primary }) => (
        <Link key={href} href={href} className="ep-quick-action" data-primary={primary ? "true" : undefined}>
          <span className="ep-quick-action-disc" aria-hidden>
            <Icon size={22} strokeWidth={primary ? 2.2 : 1.8} />
          </span>
          <span className="ep-quick-action-label">{t(label)}</span>
        </Link>
      ))}
    </nav>
  );
}

// Pochettes : dégradés construits sur la charte (#FDC4C4, #E01E1E, #890404,
// #270101, #0D0000). Chaque carte en prend une à tour de rôle.
const COVERS = [
  "linear-gradient(150deg, #FDC4C4 0%, #E9A3A8 38%, #890404 100%)",
  "linear-gradient(160deg, #3A0B0E 0%, #890404 55%, #E01E1E 100%)",
  "linear-gradient(140deg, #270101 0%, #5A1A22 50%, #FDC4C4 120%)",
  "linear-gradient(170deg, #F5EDED 0%, #FDC4C4 45%, #C9787F 100%)",
  "linear-gradient(135deg, #0D0000 0%, #3A0B0E 45%, #B00202 100%)",
];
// Texte lisible sur chaque pochette (clair sur les sombres, noir sur les roses).
const COVER_INK = ["#270101", "#F5EDED", "#F5EDED", "#270101", "#F5EDED"];

export type ShelfItem = { href: string; title: string; desc?: string; icon: LucideIcon; locked?: boolean };

export async function ExploreShelf({ title, items, seeAllHref }: { title: string; items: ShelfItem[]; seeAllHref?: string }) {
  const t = await getT();
  if (items.length === 0) return null;
  return (
    <section className="animate-fade-up stagger-3" style={{ marginBottom: 22 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 10 }}>
        <h2 className="ep-shelf-title">{t(title)}</h2>
        {seeAllHref && (
          <Link href={seeAllHref} style={{ fontSize: 13, fontWeight: 700, color: "rgba(var(--ep-ink-rgb),0.55)", textDecoration: "none", padding: "8px 0" }}>
            {t("Tout voir")}
          </Link>
        )}
      </div>
      <div className="ep-shelf no-scrollbar">
        {items.map(({ href, title: itemTitle, desc, icon: Icon, locked }, i) => {
          const ink = COVER_INK[i % COVERS.length];
          return (
            <Link key={href} href={href} className="ep-shelf-card" aria-label={t(itemTitle)}>
              <span className="ep-shelf-cover" style={{ background: COVERS[i % COVERS.length], color: ink }} aria-hidden>
                <Icon className="ep-shelf-icon" size={92} strokeWidth={1.25} />
                <span className="ep-shelf-cover-title">{t(itemTitle)}</span>
                <span className="ep-shelf-diamond" style={{ background: ink }} />
                {locked && <span className="ep-shelf-lock">{t("Coaching")}</span>}
              </span>
              {desc && <span className="ep-shelf-desc">{t(desc)}</span>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
