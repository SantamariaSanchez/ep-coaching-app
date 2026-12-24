import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getCommunityPostsPage } from "@/utils/community";
import CommunityFeed from "@/components/community/CommunityFeed";

export default async function CoachVictoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ share?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client/communaute/victoires");

  const [{ posts, nextCursor }, { share }] = await Promise.all([
    getCommunityPostsPage("victory", undefined, undefined, user.id),
    searchParams,
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <CommunityFeed
        type="victory"
        initialPosts={posts}
        initialNextCursor={nextCursor}
        isCoach={true}
        isPlatformOwner={profile?.is_platform_owner ?? false}
        currentUserId={user.id}
        initialShareText={share}
      />
    </div>
  );
}
