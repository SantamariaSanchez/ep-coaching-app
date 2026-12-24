import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import SemainePage from "@/lib/semaine-page";

// Ouverte à tous les membres, gratuits compris : rien ici n'a besoin d'un coach.
export default async function ClientSemainePage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/moi/semaine");
  return <SemainePage userId={user.id} basePath="/dashboard/client/semaine" week={(await searchParams).semaine} invite={!isSubscribed(profile)} />;
}
