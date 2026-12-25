import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { canWriteCoach } from "@/utils/coach-writing";
import { getCommunityPostsPage } from "@/utils/community";
import CommunityFeed from "@/components/community/CommunityFeed";

export default async function ClientVictoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ share?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/communaute/victoires");

  const [{ posts, nextCursor }, { share }, canWrite] = await Promise.all([
    getCommunityPostsPage("victory", undefined, undefined, user.id),
    searchParams,
    canWriteCoach(profile),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <CommunityFeed
        type="victory"
        initialPosts={posts}
        initialNextCursor={nextCursor}
        isCoach={false}
        canWriteCoach={canWrite}
        currentUserId={user.id}
        initialShareText={share}
      />
    </div>
  );
}
