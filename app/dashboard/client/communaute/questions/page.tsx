import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getCommunityPostsPage } from "@/utils/community";
import CommunityFeed from "@/components/community/CommunityFeed";

export default async function ClientQuestionsPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/communaute/questions");

  const { posts, nextCursor } = await getCommunityPostsPage("question", undefined, undefined, user.id);

  return (
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <h1 className="sr-only">{t("Questions")}</h1>

      <CommunityFeed
        type="question"
        initialPosts={posts}
        initialNextCursor={nextCursor}
        isCoach={false}
        currentUserId={user.id}
      />
    </div>
  );
}
