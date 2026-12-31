import { createAdminClient } from "@/lib/supabase-admin";
import { unstable_cache } from "next/cache";
import type { ScienceArticle } from "@/utils/science-types";

export const SCIENCE_TAG = "science-articles";

// La bibliothèque d'études, réservée aux coachs (24/12/2026) : une membre voit
// « Réponses » (lib/member-questions.ts), jamais une étude ni une source.
// Référence commune, lue avec le client admin et gardée 1 h ; toute écriture
// vide ce cache avec updateTag. Une étude résumée passe avant une étude brute.
export const getScienceArticles = unstable_cache(
  async (): Promise<ScienceArticle[]> => {
    try {
      const { data } = await createAdminClient()
        .from("science_articles")
        .select("id, pmid, title, title_fr, authors, journal, pub_date, article_type, topic, summary_fr, url")
        .order("pub_date", { ascending: false, nullsFirst: false });
      return (data as ScienceArticle[]) ?? [];
    } catch {
      return [];
    }
  },
  ["science-articles-v2"],
  { tags: [SCIENCE_TAG], revalidate: 3600 }
);
