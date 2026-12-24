import { redirect } from "next/navigation";
import { HeartHandshake, Settings, Star } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import { getCommunityPostCount } from "@/utils/community";
import { getTotalPoints } from "@/lib/gamification";
import { POINTS } from "@/lib/gamification-types";
import { getReferralStats } from "@/utils/referrals";
import { resolveAvatarUrl } from "@/utils/avatar";
import ProfileHeader from "@/components/profile/ProfileHeader";
import ProfileEditor from "@/components/profile/ProfileEditor";
import RankRow from "@/components/client/RankRow";
import ReferralRow from "@/components/client/ReferralRow";
import { Group, LinkRow } from "@/components/settings/SettingsRows";

export default async function ClientProfilePage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (!profile) redirect("/");
  if (profile.role === "coach") redirect("/dashboard/coach/profile");

  const [t, posts, points, avatar, referral] = await Promise.all([
    getT(),
    getCommunityPostCount(user.id),
    getTotalPoints(user.id),
    resolveAvatarUrl(profile.avatar_url),
    getReferralStats(user.id),
  ]);
  const coached = isSubscribed(profile);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <ProfileHeader profile={profile} postCount={posts} avatarSrc={avatar} editable />
      <div className="ep-who-cols">
        <div className="ep-stack">
          <div className="ep-group" data-pics id="parrainage">
            <RankRow points={points} />
            <ReferralRow code={referral.code} friends={referral.referredCount} months={referral.rewardedCount} points={POINTS.referral} />
          </div>
          <Group>
            {coached
              ? <LinkRow icon={HeartHandshake} title={t("Mon coach")} href="/dashboard/client/coach" />
              : <LinkRow icon={Star} title={t("Me faire accompagner")} href="/dashboard/client/abonnement" />}
            <LinkRow icon={Settings} title={t("Paramètres")} href="/dashboard/client/parametres" />
          </Group>
        </div>
        <ProfileEditor fullName={profile.full_name ?? ""} phone={profile.phone} bio={profile.bio} instagramHandle={profile.instagram_handle} />
      </div>
    </div>
  );
}
