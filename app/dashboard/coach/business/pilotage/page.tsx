import { redirect } from "next/navigation";

/** Pilotage et Stratégie ne font plus qu'une page (24/12/2026). L'ancien lien y mène. */
export default function BusinessPilotagePage() {
  redirect("/dashboard/coach/business");
}
