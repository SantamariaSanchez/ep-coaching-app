import { createServerSupabase } from "@/lib/supabase-server";
import { todayInParis } from "@/lib/dates";
import { getT } from "@/lib/i18n-server";
import { yearCard, yearToShow, type YearSession } from "@/lib/year-card";
import { yearCardImage } from "@/lib/year-card-image";
import { getUser } from "@/utils/auth";

export const dynamic = "force-dynamic";

/** La carte « Mon année » de la personne connectée, et d'elle seule. */
export async function GET() {
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  const year = yearToShow(todayInParis());
  if (!year) return new Response(null, { status: 404 });

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("sessions")
    .select("session_date, session_sets(exercise_name, weight_kg, reps_actual)")
    .eq("client_id", user.id)
    .eq("is_completed", true)
    .gte("session_date", `${year}-01-01`)
    .lte("session_date", `${year}-12-31`)
    .order("session_date")
    .limit(400);
  if (error) return new Response(null, { status: 502 });

  const card = yearCard(year, (data ?? []).map((s): YearSession => ({ session_date: s.session_date, sets: s.session_sets ?? [] })));
  if (!card) return new Response(null, { status: 404 });
  return yearCardImage(card, await getT());
}
