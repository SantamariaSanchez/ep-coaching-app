import { getT } from "@/lib/i18n-server";
import { redirect, notFound } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getCommunityPostCount } from "@/utils/community";
import { getTotalPoints } from "@/lib/gamification";
import ProfileHeader from "@/components/profile/ProfileHeader";
import { resolveAvatarUrl } from "@/utils/avatar";
import BackButton from "@/components/ui/BackButton";

export default async function ClientPublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const { id } = await params;
  if (id === user.id) redirect("/dashboard/client/profile");

  const profile = await getProfile(id);
  if (!profile) notFound();

  const [postCount, points, avatarSrc] = await Promise.all([
    getCommunityPostCount(id),
    profile.role === "client" ? getTotalPoints(id) : Promise.resolve(undefined),
    resolveAvatarUrl(profile.avatar_url),
  ]);

  return (
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <BackButton fallbackHref="/dashboard/client/communaute/victoires" />

      <div className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
          {t("Communauté")}
        </p>
        <h1 className="text-3xl font-semibold uppercase tracking-tight">{t("Profil")}</h1>
      </div>

      <ProfileHeader profile={profile} postCount={postCount} points={points} avatarSrc={avatarSrc} />
    </div>
  );
}
