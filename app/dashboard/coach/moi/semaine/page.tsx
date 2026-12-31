import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import SemainePage from "@/lib/semaine-page";

// La semaine du coach sur son propre suivi, même écran que ses clientes.
export default async function CoachMoiSemainePage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client/semaine");
  return <SemainePage userId={user.id} basePath="/dashboard/coach/moi/semaine" week={(await searchParams).semaine} />;
}
