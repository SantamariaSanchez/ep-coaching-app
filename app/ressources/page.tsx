import type { Metadata } from "next";
import Link from "next/link";
import { Calculator, ChevronRight, Trophy, Users, type LucideIcon } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import { INSTAGRAM_URL } from "@/lib/brand-links";
import { getPublicVictories } from "@/utils/community";
import PublicTopBar from "@/components/public/PublicTopBar";
import NewsletterSignupForm from "@/components/newsletter/NewsletterSignupForm";

// Aucune liste de guides ici (règle d'Emmanuel, 23/12/2026) : un guide s'ouvre
// par son lien, reçu après un commentaire sous un reel, puis avec un email.
// Cette page reste pour les anciens liens et explique comment recevoir le sien.
const TITLE = "Recevoir un guide | EP Coaching";
const DESCRIPTION = "Chaque guide a un numéro, donné dans un reel. Tu le commentes et tu reçois le lien en message privé.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/ressources" },
  openGraph: { url: "/ressources", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default async function PublicRessourcesPage() {
  const [t, victories] = await Promise.all([getT(), getPublicVictories(1)]);
  const steps = [
    "Tu regardes le reel, il donne un numéro.",
    "Tu commentes ce numéro sous le reel.",
    "Tu reçois le lien en message privé, tu mets ton email et tu lis.",
  ];
  const links: { href: string; icon: LucideIcon; title: string; text: string }[] = [
    { href: "/outils", icon: Calculator, title: "Calculateurs gratuits", text: "Calories, macros, charge maximale (1RM)" },
    { href: "/coachs", icon: Users, title: "Trouve ton coach", text: "Annuaire des coachs, par spécialisation" },
    ...(victories.length > 0 ? [{ href: "/reussites", icon: Trophy, title: "Réussites des membres", text: "Ce qu'ils partagent, avec leur accord" }] : []),
  ];

  return (
    <>
      <PublicTopBar />
    <div className="page-transition" style={{ minHeight: "100vh", maxWidth: 480, margin: "0 auto", padding: "32px 20px 56px" }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.15, color: "var(--ep-strong)", margin: "0 0 20px" }}>
        {t("Chaque guide a son numéro")}
      </h1>
      <ol style={{ listStyle: "none", margin: "0 0 24px", padding: 0, display: "flex", flexDirection: "column", gap: 14 }}>
        {steps.map((step, i) => (
          <li key={step} style={{ display: "flex", gap: 12, alignItems: "flex-start", fontSize: 15, lineHeight: 1.5, color: "var(--ep-ink)" }}>
            <span aria-hidden style={{ flexShrink: 0, width: 24, height: 24, borderRadius: "50%", background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {i + 1}
            </span>
            {t(step)}
          </li>
        ))}
      </ol>
      <a href={INSTAGRAM_URL} target="_blank" rel="noopener" className="ep-btn-primary" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 48, textDecoration: "none" }}>
        {t("Voir les reels sur Instagram")}
      </a>
      <Link href="/diagnostic" className="ep-btn-secondary" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 48, marginTop: 10, textDecoration: "none" }}>
        {t("Trouver ce qui me bloque")}
      </Link>

      <div style={{ display: "flex", flexDirection: "column", gap: 10, margin: "32px 0 24px" }}>
        {links.map(({ href, icon: Icon, title, text }) => (
          <Link key={href} href={href} className="ep-card-flat" style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", textDecoration: "none" }}>
            <Icon size={18} aria-hidden style={{ color: "var(--ep-muted)", flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: "var(--ep-strong)" }}>{t(title)}</span>
              <span style={{ display: "block", fontSize: 13, color: "var(--ep-muted)" }}>{t(text)}</span>
            </span>
            <ChevronRight size={16} aria-hidden style={{ color: "var(--ep-muted)", flexShrink: 0 }} />
          </Link>
        ))}
      </div>
      <div className="ep-card-flat" style={{ padding: 16 }}>
        <NewsletterSignupForm source="ressources" />
      </div>
    </div>
    </>
  );
}
