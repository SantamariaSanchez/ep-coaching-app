import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { canWriteCoach } from "@/utils/coach-writing";
import { getCommunityPostsPage } from "@/utils/community";
import CommunityFeed from "@/components/community/CommunityFeed";

export default async function ClientQuestionsPage() {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/communaute/questions");

  const [{ posts, nextCursor }, canWrite] = await Promise.all([
    getCommunityPostsPage("question", undefined, undefined, user.id),
    canWriteCoach(profile),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <CommunityFeed
        type="question"
        initialPosts={posts}
        initialNextCursor={nextCursor}
        isCoach={false}
        canWriteCoach={canWrite}
        currentUserId={user.id}
      />
    </div>
  );
}
