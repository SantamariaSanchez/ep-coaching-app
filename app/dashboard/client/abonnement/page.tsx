import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import { getTotalPoints } from "@/lib/gamification";
import { POINTS } from "@/lib/gamification-types";
import { isCoachAcceptingNewClients, isOnWaitlist } from "@/utils/waitlist";
import { getReferralStats } from "@/utils/referrals";
import WaitlistJoinButton from "@/components/client/WaitlistJoinButton";
import ReferralCard from "@/components/client/ReferralCard";
import {
  PhoneCall,
  Dumbbell,
  Apple,
  HeartHandshake,
  GraduationCap,
  CheckCircle2,
  ArrowRight,
  UserCheck,
  Watch,
} from "lucide-react";
import PointsProgressCard from "@/components/ui/PointsProgressCard";
import { createAdminClient } from "@/lib/supabase-admin";
import { resolveBooking, type BookingCoach } from "@/lib/coach-booking";

const COACHING_PILLARS = [
  {
    icon: Dumbbell,
    title: "Entraînement sur-mesure",
    body: "Ton programme est construit par ton coach, pas généré. Séances, exercices, charges, progressions : tout est pensé pour toi et ajusté chaque semaine selon tes retours.",
  },
  {
    icon: Apple,
    title: "Nutrition qui colle à ta vie",
    body: "Fini les régimes impossibles. Ton plan alimentaire respecte tes préférences, ton planning et ta phase de progression (prise, perte ou maintenance).",
  },
  {
    icon: HeartHandshake,
    title: "Suivi humain, chaque semaine",
    body: "Bilans hebdomadaires, messagerie directe, check-ins photos, retours vidéo sur tes mouvements, appels live en groupe ou 1:1, accompagnement mindset. Quelqu'un qui connaît vraiment ta progression.",
  },
  {
    icon: Watch,
    title: "Bague Oura Ring offerte",
    body: "Ton sommeil, ta récupération et ta variabilité cardiaque connectés automatiquement à ton suivi. Aucune saisie manuelle, juste les bonnes décisions au bon moment.",
  },
  {
    icon: GraduationCap,
    title: "5 formations à venir",
    body: "Musculation, nutrition, training, entrepreneuriat, psychologie : environ 25h de contenu au total, en cours de tournage. Accessibles à vie une fois disponibles.",
  },
];

export const dynamic = "force-dynamic";

export default async function AbonnementPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach");

  const alreadySubscribed = isSubscribed(profile);
  const [points, coachAccepting, onWaitlist, referralStats] = await Promise.all([
    getTotalPoints(user.id),
    // Item 45 : le coach du membre est-il à capacité ? Non pertinent si
    // déjà client (alreadySubscribed) ou pas encore de coach assigné.
    !alreadySubscribed && profile?.coach_id ? isCoachAcceptingNewClients(profile.coach_id) : Promise.resolve(true),
    !alreadySubscribed && profile?.coach_id ? isOnWaitlist(profile.coach_id, user.id) : Promise.resolve(false),
    // Brainstorm "2 avatars" (2026-09-10) : le parrainage (ReferralCard,
    // Item 41) n'existait jusqu'ici que sur la page Profil, jamais mentionné
    // au moment précis où un membre gratuit se demande s'il peut se
    // permettre de payer — un mois offert par ami parrainé devenu client
    // est une alternative crédible, pas un simple gadget social.
    !alreadySubscribed ? getReferralStats(user.id) : Promise.resolve(null),
  ]);
  const showWaitlist = !alreadySubscribed && !coachAccepting;

  // Lien d'appel du coach de la cliente s'il l'a réglé, sinon la
  // préqualification EP Coaching (lib/coach-booking.ts).
  const { data: bookingCoach } = profile?.coach_id
    ? await createAdminClient().from("profiles").select("booking_url, full_name, is_platform_owner, is_ai_coach").eq("id", profile.coach_id).maybeSingle()
    : { data: null };
  const prequalificationUrl = resolveBooking((bookingCoach as BookingCoach | null) ?? null).url;

  return (
    <div
      className="page-transition"
      style={{ padding: "32px 20px 100px", maxWidth: 600, margin: "0 auto" }}
    >
      {/* Header */}
      <div className="animate-fade-up" style={{ marginBottom: 32 }}>
        <p
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "rgba(var(--ep-accent-rgb),0.55)",
            marginBottom: 4,
          }}
        >
          {t("Mon coaching")}
        </p>
        <h1
          style={{
            fontSize: 40,
            fontWeight: 900,
            letterSpacing: "-0.01em",
            color: "var(--ep-ink)",
            margin: "0 0 12px",
            lineHeight: 1.0,
            textTransform: "uppercase",
          }}
        >
          {t("Le coaching individuel")}
        </h1>
        <p
          style={{
            fontSize: 14,
            color: "rgba(var(--ep-ink-rgb),0.5)",
            lineHeight: 1.7,
            margin: "0 0 14px",
          }}
        >
          {t("Seulement pour un vrai coach humain en plus. Le reste de l'appli reste gratuit pendant tes 2 mois.")}
        </p>
        {/* Item 46 : distinct de "jamais été client" — quelqu'un qui vient de
            perdre l'accès mérite un message qui reconnaît ce qui s'est
            passé plutôt que le pitch marketing générique ci-dessous. */}
        {profile?.subscription_status === "canceled" && (
          <div style={{
            display: "flex", alignItems: "center", gap: 10,
            background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)",
            borderRadius: "var(--radius-lg)", padding: "12px 16px", marginBottom: 14,
          }}>
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--ep-warn)", fontWeight: 600, lineHeight: 1.5 }}>
              {t("Coaching arrêté. Les outils gratuits restent à toi. Réserve un appel pour reprendre.")}
            </p>
          </div>
        )}
        {!alreadySubscribed && (
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            fontSize: 11, fontWeight: 700, color: "var(--ep-ok)",
            border: "1px solid rgba(var(--ep-ok-rgb),0.3)", background: "rgba(var(--ep-ok-rgb),0.06)",
            borderRadius: 999, padding: "5px 12px",
          }}>
            <CheckCircle2 size={12} />{" "}{t("Aucune obligation, l'appel est gratuit et sans engagement")}
          </div>
        )}
      </div>

      {alreadySubscribed ? (
        /* Already a paying client */
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: "rgba(var(--ep-ok-rgb),0.07)",
            border: "1px solid rgba(var(--ep-ok-rgb),0.2)",
            borderRadius: "var(--radius-xl)",
            padding: "16px 20px",
            marginBottom: 28,
          }}
        >
          <CheckCircle2 size={18} style={{ color: "var(--ep-ok)", flexShrink: 0 }} />
          <div>
            <p
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: "var(--ep-ok)",
                margin: "0 0 2px",
              }}
            >
              {t("Tu es déjà client EP Coaching")}
            </p>
            <p style={{ fontSize: 11, color: "rgba(var(--ep-ok-rgb),0.6)", margin: 0 }}>
              {t("Tout le contenu est débloqué pour toi.")}
            </p>
          </div>
        </div>
      ) : (
        /* Main CTA block */
        <div
          className="ep-card-hero animate-fade-up"
          style={{
            padding: "28px 24px",
            marginBottom: 28,
            textAlign: "center",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: -50,
              right: -50,
              width: 180,
              height: 180,
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(var(--ep-accent-rgb),0.1) 0%, transparent 70%)",
              pointerEvents: "none",
            }}
          />
          <p
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "rgba(var(--ep-ink-rgb),0.35)",
              marginBottom: 10,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            {t("Prochaine étape")}
          </p>
          {showWaitlist ? (
            <>
              <h2 className="ep-h2" style={{ marginBottom: 12 }}>
                {t("Coaching complet pour le moment")}
              </h2>
              <p
                style={{
                  fontSize: 13,
                  color: "rgba(var(--ep-ink-rgb),0.45)",
                  lineHeight: 1.65,
                  margin: "0 0 24px",
                }}
              >
                {t("Pas de place pour l'instant. Rejoins la liste d'attente, ton coach te contacte dès qu'une place se libère.")}
              </p>
              <WaitlistJoinButton alreadyOnWaitlist={onWaitlist} />
            </>
          ) : (
            <>
              <h2
                className="ep-h2"
                style={{ marginBottom: 12 }}
              >
                {t("Un appel de 30 min pour voir si le coaching te correspond")}
              </h2>
              <p
                style={{
                  fontSize: 13,
                  color: "rgba(var(--ep-ink-rgb),0.45)",
                  lineHeight: 1.65,
                  margin: "0 0 24px",
                }}
              >
                {t("Pas de pression. On fait le point sur tes objectifs et tes blocages, puis on voit si l'accompagnement te convient.")}
              </p>
              <a
                href={prequalificationUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  background: "var(--ep-accent)",
                  color: "#fff",
                  padding: "14px 28px",
                  borderRadius: "var(--radius-lg)",
                  fontWeight: 800,
                  fontSize: 14,
                  letterSpacing: "0.02em",
                  textDecoration: "none",
                  boxShadow: "0 4px 24px rgba(var(--ep-accent-rgb),0.35)",
                }}
              >
                <PhoneCall size={16} />
                {t("Réserve ton audit stratégique offert")}
                <ArrowRight size={15} />
              </a>
            </>
          )}
        </div>
      )}

      {/* Ce qui change vraiment : coach humain, pas un algorithme */}
      <section
        className="animate-fade-up"
        style={{
          display: "flex",
          gap: 14,
          padding: "20px",
          marginBottom: 28,
          borderRadius: "var(--radius-xl)",
          background: "rgba(var(--ep-accent-rgb),0.05)",
          border: "1px solid rgba(var(--ep-accent-rgb),0.16)",
        }}
      >
        <div
          style={{
            width: 40, height: 40, borderRadius: 12, flexShrink: 0,
            background: "rgba(var(--ep-accent-rgb),0.12)", border: "1px solid rgba(var(--ep-accent-rgb),0.25)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >
          <UserCheck size={18} style={{ color: "var(--ep-accent)" }} strokeWidth={1.8} />
        </div>
        <div>
          <h2
            style={{
              fontSize: 15, fontWeight: 900, letterSpacing: "-0.02em",
              color: "var(--ep-ink)", margin: "0 0 6px",
            }}
          >
            {t("Ton coach, c'est moi. Pas un algorithme.")}
          </h2>
          <p style={{ fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.55)", lineHeight: 1.7, margin: 0 }}>
            {t("Je regarde ton programme, ton bilan et ta nutrition chaque semaine. J'ajuste ce qui marche pas. Tu me parles, je te réponds, moi, pas un bot. Aucun plan généré automatiquement.")}
          </p>
        </div>
      </section>

      {/* Coaching pillars */}
      <section style={{ marginBottom: 28 }}>
        <p
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "rgba(var(--ep-ink-rgb),0.22)",
            marginBottom: 14,
          }}
        >
          {t("Concrètement, ce que ça change au quotidien")}
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {COACHING_PILLARS.map(({ icon: Icon, title, body }, i) => (
            <div
              key={title}
              className="ep-card animate-fade-up"
              style={{ animationDelay: `${i * 60}ms`, padding: "18px 20px" }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 8,
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: "rgba(var(--ep-accent-rgb),0.1)",
                    border: "1px solid rgba(var(--ep-accent-rgb),0.18)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Icon size={16} style={{ color: "var(--ep-accent)" }} strokeWidth={1.8} />
                </div>
                <h3
                  style={{
                    fontSize: 13,
                    fontWeight: 800,
                    letterSpacing: "-0.02em",
                    color: "var(--ep-ink)",
                    margin: 0,
                  }}
                >
                  {title}
                </h3>
              </div>
              <p
                style={{
                  fontSize: 12,
                  color: "rgba(var(--ep-ink-rgb),0.5)",
                  lineHeight: 1.7,
                  margin: 0,
                  paddingLeft: 48,
                }}
              >
                {body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Second CTA for non-subscribed (masqué si liste d'attente, déjà proposée ci-dessus) */}
      {!alreadySubscribed && !showWaitlist && (
        <section style={{ marginBottom: 28 }}>
          <div
            style={{
              background: "rgba(var(--ep-accent-rgb),0.05)",
              border: "1px solid rgba(var(--ep-accent-rgb),0.18)",
              borderRadius: "var(--radius-xl)",
              padding: "22px 20px",
              textAlign: "center",
            }}
          >
            <p
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: "rgba(var(--ep-ink-rgb),0.5)",
                margin: "0 0 16px",
                lineHeight: 1.5,
              }}
            >
              {t("Prêt à arrêter de tâtonner seul ?")}
            </p>
            <a
              href={prequalificationUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                color: "var(--ep-accent)",
                padding: "12px 24px",
                borderRadius: "var(--radius-lg)",
                fontWeight: 800,
                fontSize: 13,
                letterSpacing: "0.02em",
                textDecoration: "none",
                border: "1.5px solid rgba(var(--ep-accent-rgb),0.4)",
              }}
            >
              <PhoneCall size={14} />
              {t("Réserve ton audit stratégique offert")}
            </a>
          </div>
        </section>
      )}

      {/* Parrainage — alternative crédible à payer soi-même pour qui hésite
          (brainstorm "2 avatars", 2026-09-10). Composant déjà construit
          pour la page Profil (Item 41), même props, aucun nouveau code de
          fetch ni de rendu. */}
      {!alreadySubscribed && referralStats && (
        <ReferralCard
          referralCode={referralStats.code}
          referredCount={referralStats.referredCount}
          rewardedCount={referralStats.rewardedCount}
          pointsPerReferral={POINTS.referral}
        />
      )}

      {/* Points / gamification */}
      <section>
        <p
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "rgba(var(--ep-ink-rgb),0.22)",
            marginBottom: 12,
          }}
        >
          {t("Ta progression dans l'app")}
        </p>
        <PointsProgressCard points={points} isSubscribed={alreadySubscribed} />
      </section>
    </div>
  );
}
