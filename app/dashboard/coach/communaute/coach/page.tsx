import { redirect } from "next/navigation";
import { getUser, getProfile, getAllMessageableMembers } from "@/utils/auth";
import { getCoachPosts, getCoachPostViewCounts } from "@/utils/coach-posts";
import CoachPostsManager from "@/components/ui/CoachPostsManager";
import { createCoachPost, updateCoachPost, deleteCoachPost } from "./actions";

export const dynamic = "force-dynamic";

export default async function CoachPostsPage() {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") redirect("/dashboard/client");

  const [posts, members] = await Promise.all([
    getCoachPosts(profile.id),
    getAllMessageableMembers(profile.id),
  ]);
  const viewCounts = await getCoachPostViewCounts(posts.map((p) => p.id));

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <CoachPostsManager
        posts={posts}
        viewCounts={viewCounts}
        totalMembers={members.length}
        createCoachPost={createCoachPost}
        updateCoachPost={updateCoachPost}
        deleteCoachPost={deleteCoachPost}
      />
    </div>
  );
}
