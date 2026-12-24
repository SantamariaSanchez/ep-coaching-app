import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getCoachFinanceEntries, getCoachFinanceSettings } from "@/lib/coach-finance";
import { todayInParis } from "@/lib/dates";
import CoachFinanceTracker from "@/components/coach/CoachFinanceTracker";

// Ce que le coach gagne et dépense pour SON activité. Différent de
// /dashboard/coach/finance (abonnements de la plateforme) et de
// lib/coach-billing.ts (ce que le coach paye à la plateforme). Le premier
// paiement d'un client arrive tout seul depuis Stripe
// (lib/coach-finance-stripe-import.ts), le reste s'ajoute à la main ou par
// le relevé de banque.
export default async function CoachComptaPage() {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (!profile || profile.role === "client") redirect("/dashboard/client");

  const [entries, settings] = await Promise.all([getCoachFinanceEntries(user.id), getCoachFinanceSettings(user.id)]);
  return <CoachFinanceTracker initialEntries={entries} settings={settings} today={todayInParis()} />;
}
