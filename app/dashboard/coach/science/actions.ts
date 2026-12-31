"use server";

import { updateTag, revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase-admin";
import { requirePlatformOwner } from "@/lib/auth-guards";
import { SCIENCE_TAG } from "@/utils/science";
import type { ScienceArticleType } from "@/utils/science-types";

// La bibliothèque est commune à tous les coachs : la remplir, la corriger ou en
// supprimer une étude est réservé au fondateur.

function revalidateScience() {
  updateTag(SCIENCE_TAG);
  revalidatePath("/dashboard/coach/science");
}

interface ArticleText {
  titleFr: string;
  summaryFr: string;
  topic: string;
  articleType: ScienceArticleType;
}

export interface ImportArticleInput extends ArticleText {
  pmid: string;
  doi: string | null;
  title: string;
  authors: string;
  journal: string;
  pubDate: string | null;
  url: string;
  pmcId: string | null;
}

/** Une étude trouvée sur PubMed rejoint la bibliothèque, avec son résumé en français. */
export async function importArticle(input: ImportArticleInput): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };
  if (!input.topic) return { error: "Choisis un thème." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("science_articles").upsert(
      {
        pmid: input.pmid,
        doi: input.doi,
        title: input.title,
        title_fr: input.titleFr.trim() || null,
        abstract: null,
        authors: input.authors,
        journal: input.journal,
        pub_date: input.pubDate,
        article_type: input.articleType,
        topic: input.topic,
        summary_fr: input.summaryFr.trim() || null,
        url: input.url,
        pmc_id: input.pmcId,
        is_actualite: true,
        is_auto: false,
        created_by: guard.userId,
      },
      { onConflict: "pmid" }
    );
    if (error) return { error: "Erreur lors de l'ajout." };

    revalidateScience();
    return {};
  } catch (e) {
    console.error("importArticle error:", e);
    return { error: "Erreur inattendue." };
  }
}

/** Titre, résumé, sujet et type d'une étude : la recherche du matin les ajoute sans résumé. */
export async function updateArticle(id: string, input: ArticleText): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };
  if (!input.topic) return { error: "Choisis un thème." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("science_articles")
      .update({
        title_fr: input.titleFr.trim() || null,
        summary_fr: input.summaryFr.trim() || null,
        article_type: input.articleType,
        topic: input.topic,
      })
      .eq("id", id);
    if (error) return { error: "Erreur lors de la mise à jour." };

    revalidateScience();
    return {};
  } catch (e) {
    console.error("updateArticle error:", e);
    return { error: "Erreur inattendue." };
  }
}

export async function deleteArticle(id: string): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("science_articles").delete().eq("id", id);
    if (error) return { error: "Erreur lors de la suppression." };

    revalidateScience();
    return {};
  } catch (e) {
    console.error("deleteArticle error:", e);
    return { error: "Erreur inattendue." };
  }
}
