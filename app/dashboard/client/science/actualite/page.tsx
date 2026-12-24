import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getScienceArticles, getScienceCounts } from "@/utils/science";
import { FlaskConical } from "lucide-react";
import ScienceSubNav from "@/components/science/ScienceSubNav";
import ArticleListView from "@/components/science/ArticleListView";
import { deleteArticle } from "@/app/dashboard/client/science/actions";

export const dynamic = "force-dynamic";

export default async function ClientScienceActualitePage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/science/actualite");

  const [articles, counts] = await Promise.all([
    getScienceArticles({ actualiteOnly: true }),
    getScienceCounts(profile?.coach_id ?? ""),
  ]);

  return (
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <div className="mb-2">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
          {t("Contenu")}
        </p>
        <h1 className="text-3xl font-semibold uppercase tracking-tight flex items-center gap-3">
          <FlaskConical size={26} className="text-(--ep-accent)" strokeWidth={1.8} />
          {t("Science")}
        </h1>
      </div>

      <ScienceSubNav base="/dashboard/client/science" counts={counts} />

      <ArticleListView
        articles={articles}
        isCoach={false}
        emptyLabel={t("Aucune actualité scientifique pour l'instant.")}
        deleteArticle={deleteArticle}
      />
    </div>
  );
}
