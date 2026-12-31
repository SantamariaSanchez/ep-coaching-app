import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getCommunityPostCount } from "@/utils/community";
import { POINTS } from "@/lib/gamification-types";
import { getReferralStats } from "@/utils/referrals";
import { resolveAvatarUrl } from "@/utils/avatar";
import ProfileHeader from "@/components/profile/ProfileHeader";
import ProfileEditor from "@/components/profile/ProfileEditor";
import ReferralRow from "@/components/client/ReferralRow";

export default async function ClientProfilePage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (!profile) redirect("/");
  if (profile.role === "coach") redirect("/dashboard/coach/profile");

  const [posts, avatar, referral] = await Promise.all([
    getCommunityPostCount(user.id),
    resolveAvatarUrl(profile.avatar_url),
    getReferralStats(user.id),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <ProfileHeader profile={profile} postCount={posts} avatarSrc={avatar} editable />
      <div className="ep-who-cols">
        <div className="ep-stack">
          <div className="ep-group" data-pics id="parrainage">
            <ReferralRow code={referral.code} friends={referral.referredCount} months={referral.rewardedCount} points={POINTS.referral} />
          </div>
        </div>
        <ProfileEditor fullName={profile.full_name ?? ""} phone={profile.phone} bio={profile.bio} instagramHandle={profile.instagram_handle} />
      </div>
    </div>
  );
}
