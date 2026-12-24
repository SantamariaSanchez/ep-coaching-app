import { redirect } from "next/navigation";

// Anciennes adresses (recherche, actualite, bibliotheque, etudes) : une seule page depuis le 24/12/2026.
export default function OldScienceTab() {
  redirect("/dashboard/client/science");
}
