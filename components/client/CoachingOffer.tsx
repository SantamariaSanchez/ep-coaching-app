import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import type { Profile } from "@/utils/auth-client";
import { getActiveCoachesForDiscovery } from "@/utils/auth";
import { isCoachAcceptingNewClients, isOnWaitlist } from "@/utils/waitlist";
import { getReferralStats } from "@/utils/referrals";
import { POINTS } from "@/lib/gamification-types";
import { createAdminClient } from "@/lib/supabase-admin";
import { resolveBooking, type BookingCoach } from "@/lib/coach-booking";
import type { PicName } from "@/lib/pics";
import Pic from "@/components/ui/Pic";
import ReferralRow from "@/components/client/ReferralRow";
import WaitlistJoinButton from "@/components/client/WaitlistJoinButton";

// La page qui propose le coaching : une promesse, un bouton, puis ce qui
// répond aux doutes. Mêmes mots que le site (24/12/2026).
// Montrée aussi à la place d'une messagerie fermée : sans coach, « Coach »
// menait à « Démarre la conversation » au-dessus d'une zone bloquée (25/12/2026).
const WITH: { pic: PicName; title: string; sub: string }[] = [
  { pic: "haltere", title: "Ta séance est prête", sub: "Tu filmes une série, on te dit quoi corriger" },
  { pic: "bol", title: "Tu gardes ce que t'aimes", sub: "Le resto du samedi rentre dans le plan" },
  { pic: "messages", title: "Tu écris, on te répond", sub: "Ton coach, pas un robot" },
  { pic: "agenda", title: "Le plan bouge avec toi", sub: "Un point chaque semaine, on allège si ça déborde" },
];
const STEPS = [
  "On s'appelle 30 minutes. Tu racontes, on te dit franchement si on peut t'aider.",
  "Ton coach fait ton plan à partir de ta vraie semaine.",
  "Vous avancez ensemble, et à la fin tu sais faire sans nous.",
];
const ASK: [string, string][] = [
  ["Combien ça coûte ?", "On en parle pendant l'appel, une fois qu'on a compris où t'en es. L'appel est sans frais et tu décides après, tranquillement."],
  ["J'ai jamais fait de muscu", "C'est fait pour ça. On part de quelques machines simples, expliquées une par une."],
  ["Et si je rate une semaine ?", "On allège et tu reprends. Une semaine ratée, ça fait partie d'un suivi normal."],
  ["Je vais devoir tout peser ?", "Non. Tu peux noter ton repas en une phrase, ou juste cocher ce qui était prévu."],
];

export default async function CoachingOffer({ userId, profile, ask = false }: {
  userId: string;
  profile: Profile | null;
  /** Elle voulait écrire : on lui dit où poser sa question en attendant. */
  ask?: boolean;
}) {
  const coachId = profile?.coach_id;
  const [t, accepting, waiting, referral, booking, others] = await Promise.all([
    getT(),
    coachId ? isCoachAcceptingNewClients(coachId) : true,
    coachId ? isOnWaitlist(coachId, userId) : false,
    getReferralStats(userId),
    coachId ? createAdminClient().from("profiles").select("booking_url, full_name, is_platform_owner, is_ai_coach").eq("id", coachId).maybeSingle() : null,
    coachId ? [] : getActiveCoachesForDiscovery(),
  ]);
  const { url } = resolveBooking((booking?.data as BookingCoach | null) ?? null);
  const back = profile?.subscription_status === "canceled";

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <section className="ep-hero ep-offer">
        <Pic name="coeur" size={104} bare className="ep-hero-pic" />
        <div className="ep-hero-text">
          <span className="ep-hero-kicker">{back ? t("Contents de te revoir") : t("Coaching")}</span>
          <h1 className="ep-hero-title">{t("Construis un corps qui te ressemble.")}</h1>
          <span className="ep-hero-meta">{accepting ? t("30 min en visio, sans frais") : t("Complet pour le moment")}</span>
        </div>
        {accepting
          ? <a href={url} target="_blank" rel="noopener noreferrer" className="ep-hero-btn">{t("Réserver mon audit")}</a>
          : <WaitlistJoinButton alreadyOnWaitlist={waiting} />}
      </section>

      <div className="ep-who-cols">
        <div className="ep-stack">
          <div className="ep-sec">
            <div className="ep-sec-head"><h2>{t("Avec ton coach")}</h2></div>
            <ul className="ep-group" data-pics>
              {WITH.map((w) => (
                <li key={w.title} className="ep-group-row">
                  <Pic name={w.pic} size={44} />
                  <span className="ep-group-text"><strong>{t(w.title)}</strong><small>{t(w.sub)}</small></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="ep-stack">
          <div className="ep-sec">
            <div className="ep-sec-head"><h2>{t("Comment ça se passe")}</h2></div>
            <ol className="ep-steps">{STEPS.map((s) => <li key={s}>{t(s)}</li>)}</ol>
          </div>
          <div className="ep-sec">
            <div className="ep-sec-head"><h2>{t("Tes questions")}</h2></div>
            <div className="ep-group">
              {ASK.map(([q, a]) => (
                <details key={q} name="coaching" className="ep-ask">
                  <summary className="ep-group-row"><span className="ep-group-text"><strong>{t(q)}</strong></span><ChevronDown size={19} aria-hidden /></summary>
                  <p>{t(a)}</p>
                </details>
              ))}
            </div>
          </div>
          {(ask || others.length > 0) && (
            <div className="ep-group ep-sec">
              {ask && <Link href="/dashboard/client/communaute/questions" className="ep-group-row"><span className="ep-group-text"><strong>{t("Une question tout de suite ?")}</strong><small>{t("Pose-la à la communauté")}</small></span><ChevronRight size={18} className="ep-tile-chev" aria-hidden /></Link>}
              {others.length > 0 && <Link href="/dashboard/client/coachs" className="ep-group-row"><span className="ep-group-text"><strong>{t("Choisir un autre coach")}</strong></span><ChevronRight size={18} className="ep-tile-chev" aria-hidden /></Link>}
            </div>
          )}
          <div className="ep-group ep-sec" data-pics>
            <ReferralRow code={referral.code} friends={referral.referredCount} months={referral.rewardedCount} points={POINTS.referral} />
          </div>
        </div>
      </div>
    </div>
  );
}
