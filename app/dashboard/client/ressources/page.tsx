import { redirect } from "next/navigation";

// Aucun guide dans l'appli, même sur demande (Emmanuel, 25/12/2026) : un guide
// s'ouvre seulement avec le lien envoyé en DM. Une question se pose dans Questions.
export default function ClientRessourcesPage() {
  redirect("/dashboard/client/communaute/questions");
}
