import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile, getAllMessageableMembers } from "@/utils/auth";
import { getCoachPosts, getCoachPostViewCounts } from "@/utils/coach-posts";
import CoachPostsManager from "@/components/ui/CoachPostsManager";
import { createCoachPost, updateCoachPost, deleteCoachPost } from "./actions";

export const dynamic = "force-dynamic";

export default async function CoachPostsPage() {
  const t = await getT();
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
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <h1 className="sr-only">{t("Mot du coach")}</h1>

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
