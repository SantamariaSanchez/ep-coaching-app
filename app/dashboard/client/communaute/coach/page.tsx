import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile } from "@/utils/auth";
import { getCoachPosts, getViewedPostIds, recordCoachPostView } from "@/utils/coach-posts";
import { timeAgo } from "@/lib/time-ago";
import Pic from "@/components/ui/Pic";

export const dynamic = "force-dynamic";

export default async function ClientCoachPostsPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  const coachId = profile?.role === "coach" ? profile.id : profile?.coach_id;
  const [t, posts] = await Promise.all([getT(), coachId ? getCoachPosts(coachId) : []]);
  // Lu avant de marquer comme vu, sinon plus rien ne ressortirait comme nouveau.
  const seen = await getViewedPostIds(user.id, posts.map((p) => p.id));
  await Promise.all(posts.filter((p) => !seen.has(p.id)).map((p) => recordCoachPostView(user.id, p.id)));

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <div className="ep-page-head"><h1 className="ep-page-title">{t("Annonces")}</h1></div>
      {posts.length === 0 ? (
        <div className="ep-empty"><Pic name="messages" size={104} bare /><strong>{t("Rien de neuf")}</strong><p style={{ margin: 0, color: "var(--ep-muted)" }}>{t("Les annonces de ton coach arrivent ici.")}</p></div>
      ) : (
        <div className="ep-feed">
          {posts.map((p) => (
            <article key={p.id}>
              <h2>{p.title}{!seen.has(p.id) && <i aria-label={t("Nouveau")} />}</h2>
              <p>{p.content}</p>
              <small>{timeAgo(p.created_at)}</small>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
