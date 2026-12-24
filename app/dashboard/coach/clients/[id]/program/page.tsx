import { redirect } from "next/navigation";

// Un seul écran par sujet : l'onglet de la fiche. L'adresse reste pour les
// anciennes notifications et les favoris.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/dashboard/coach/clients/${id}?tab=programme`);
}
