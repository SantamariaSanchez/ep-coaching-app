import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { MindsetPage } from "@/lib/mindset-page";

export const dynamic = "force-dynamic";

export default async function CoachMindsetPage() {
  const user = await getUser();
  if (!user) redirect("/auth/coach");
  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") redirect("/dashboard/client");
  return <MindsetPage userId={user.id} />;
}
