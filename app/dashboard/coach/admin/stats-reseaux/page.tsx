import { redirect } from "next/navigation";

// « Ce qui marche » a été retiré le 23/12/2026 (demande d'Emmanuel : chaque
// réseau a déjà son tableau de bord). Les anciens liens ouvrent le Studio.
export default function RemovedStatsPage() {
  redirect("/dashboard/coach/studio");
}
