import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getClientIntake, intakeComplete } from "@/utils/client-intake";
import { getAvailableSlotsForCoach } from "@/utils/live-events";
import { createAdminClient } from "@/lib/supabase-admin";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { knownAnswers } from "@/lib/onboarding-map";
import ClientOnboardingIntake from "@/components/onboarding/ClientOnboardingIntake";

function sentRecently(at: string | null | undefined): boolean {
  return !!at && Date.now() - new Date(at).getTime() < 60 * 60 * 1000;
}

export default async function OnboardingIntakePage() {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (!profile) redirect("/");
  if (profile.role === "coach") redirect("/dashboard/coach");

  // Déjà rempli : on ne repasse pas dessus (le coach peut toujours corriger
  // depuis la fiche). Une fiche commencée ailleurs (taille, salle) ne compte pas.
  const existing = await getClientIntake(user.id);
  // Juste après l'envoi, la page se recharge toute seule : elle doit rester sur
  // la réservation de l'appel, pas filer sur l'accueil.
  const done = intakeComplete(existing);
  if (done && (!profile.coach_id || !sentRecently(existing?.updated_at))) redirect("/dashboard/client");

  const [relation, coach, slots] = await Promise.all([
    getEatingRelation(user.id),
    profile.coach_id
      ? createAdminClient().from("profiles").select("full_name, is_ai_coach").eq("id", profile.coach_id).maybeSingle().then(({ data }) => data)
      : null,
    profile.coach_id ? getAvailableSlotsForCoach(profile.coach_id).catch(() => []) : [],
  ]);
  const human = coach && !coach.is_ai_coach;

  return (
    <ClientOnboardingIntake
      done={done}
      known={knownAnswers({
        fullName: profile.full_name, weight: profile.weight_start, relation, checkinDay: profile.checkin_day,
        intake: existing as unknown as Record<string, unknown> | null,
      })}
      coachId={human ? profile.coach_id : null}
      coachName={human ? ((coach.full_name as string | null) ?? "").trim().split(/\s+/)[0] || null : null}
      slots={human ? slots : []}
    />
  );
}
