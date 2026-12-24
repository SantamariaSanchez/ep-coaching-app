import { NextResponse } from "next/server";
import { getAppearanceAction } from "@/app/actions/user-settings";
import { getNotesPeek } from "@/lib/notes-peek";
import { getPantryAction } from "@/app/actions/pantry";
import { getMealChecks } from "@/app/dashboard/client/nutrition/meal-check-actions";
import { getTrackerDay } from "@/app/dashboard/client/nutrition/tracker-actions";
import { getAgendaMealTimes } from "@/app/dashboard/client/agenda/actions";

export const dynamic = "force-dynamic";

// Lectures faites au chargement d'une page. En GET plutôt qu'en Server Action :
// elles partent en parallèle, ne bloquent pas un changement d'onglet et ne
// vident pas la mémoire des pages (lib/fresh-nav.ts). Chaque fonction vérifie
// elle-même la personne connectée.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const get = (k: string) => q.get(k) ?? "";
  const run = {
    checks: () => getMealChecks(get("from"), get("to")),
    mealTimes: () => getAgendaMealTimes(get("date")),
    day: () => getTrackerDay(get("date")),
    appearance: () => getAppearanceAction(),
    pantry: () => getPantryAction(),
    notes: () => getNotesPeek(get("topic"), get("self") === "1"),
  }[get("what")];
  if (!run) return NextResponse.json({ error: "Inconnu" }, { status: 400 });
  return NextResponse.json(await run(), { headers: { "Cache-Control": "private, no-store" } });
}
