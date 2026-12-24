import { redirect } from "next/navigation";

// L'ancien écran « Aujourd'hui » faisait double emploi avec l'accueil. L'adresse
// reste ouverte pour les raccourcis déjà posés sur les téléphones.
export default function AujourdhuiPage() {
  redirect("/dashboard/client");
}
