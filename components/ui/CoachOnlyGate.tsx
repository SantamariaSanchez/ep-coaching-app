import Link from "next/link";
import { PhoneCall } from "lucide-react";

import { createAdminClient } from "@/lib/supabase-admin";
import { getT } from "@/lib/i18n-server";
import { DEFAULT_BOOKING_URL, resolveBooking, type BookingCoach } from "@/lib/coach-booking";

// Le bouton mène au lien d'appel du coach de la cliente (Paramètres du
// coach), sinon à la préqualification EP Coaching (lib/coach-booking.ts).
async function bookingFor(coachId: string | null | undefined) {
  if (!coachId) return resolveBooking(null);
  try {
    const { data } = await createAdminClient()
      .from("profiles").select("booking_url, full_name, is_platform_owner, is_ai_coach").eq("id", coachId).maybeSingle();
    return resolveBooking((data as BookingCoach | null) ?? null);
  } catch {
    return resolveBooking(null);
  }
}

// Remplace un ancien redirect() silencieux vers /abonnement : l'onglet reste
// visible et cliquable dans la nav, et au clic la personne comprend tout de
// suite pourquoi elle est bloquée au lieu d'atterrir sans explication sur
// une autre page.
export default async function CoachOnlyGate({
  icon: Icon,
  title,
  coachId,
}: {
  icon: React.ElementType;
  title: string;
  coachId?: string | null;
}) {
  const [booking, t] = await Promise.all([bookingFor(coachId), getT()]);
  return (
    <div style={{ position: "relative", minHeight: "70vh" }}>
      {/* Fond flouté suggérant le contenu, purement décoratif */}
      <div
        aria-hidden
        style={{ filter: "blur(14px)", opacity: 0.35, padding: "32px 20px", userSelect: "none", pointerEvents: "none" }}
      >
        <div style={{ height: 22, width: "60%", background: "rgba(var(--ep-ink-rgb),0.15)", borderRadius: 6, marginBottom: 20 }} />
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            style={{ height: 64, background: "rgba(var(--ep-accent-rgb),0.08)", border: "1px solid rgba(var(--ep-accent-rgb),0.15)", borderRadius: 14, marginBottom: 12 }}
          />
        ))}
      </div>

      {/* Modale centree */}
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div
          style={{
            maxWidth: 340, width: "100%", textAlign: "center",
            background: "rgba(var(--ep-s1-rgb),0.95)", border: "1px solid rgba(var(--ep-accent-rgb),0.3)",
            borderRadius: 20, padding: "32px 24px",
            boxShadow: "0 20px 60px rgba(var(--ep-shade-rgb),0.5)",
          }}
        >
          <div
            style={{
              width: 52, height: 52, borderRadius: 16, margin: "0 auto 16px",
              background: "rgba(var(--ep-accent-rgb),0.12)", border: "1px solid rgba(var(--ep-accent-rgb),0.3)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <Icon size={24} style={{ color: "var(--ep-accent)" }} strokeWidth={1.8} />
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--ep-ink)", margin: "0 0 8px" }}>
            {t(title)}
          </h2>
          <p style={{ fontSize: 13, color: "var(--ep-muted)", lineHeight: 1.6, margin: "0 0 22px" }}>
            {t("Cette section est réservée aux membres coaching. Tu veux en discuter avec {who} ?", { who: t(booking.withWho) })}
          </p>
          <a
            href={booking.url}
            target="_blank"
            rel="noopener noreferrer"
            className="ep-btn-primary"
            style={{ width: "100%", height: 48, fontSize: 13, textDecoration: "none" }}
          >
            <PhoneCall size={16} />
            {t(booking.url === DEFAULT_BOOKING_URL ? "Réserve ton Audit Stratégique" : "Réserve ton appel")}
          </a>
          {/* Brainstorm "2 avatars" (2026-09-10) : avant ce lien, cette
              modale ne proposait que l'appel externe, sans jamais montrer
              /dashboard/client/abonnement — la page qui explique pourtant
              déjà concrètement ce que ça change (COACHING_PILLARS) et
              affiche l'alternative parrainage. Un palier intermédiaire,
              moins engageant qu'un appel tout de suite. */}
          <Link
            href="/dashboard/client/abonnement"
            style={{ display: "block", marginTop: 12, fontSize: 12, color: "var(--ep-muted)", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 2 }}
          >
            {t("Voir ce que ça change concrètement")}
          </Link>
          <Link
            href="/dashboard/client"
            style={{ display: "block", marginTop: 14, fontSize: 12, color: "var(--ep-muted)", fontWeight: 600, textDecoration: "none" }}
          >
            {t("Retour à l'accueil")}
          </Link>
        </div>
      </div>
    </div>
  );
}
