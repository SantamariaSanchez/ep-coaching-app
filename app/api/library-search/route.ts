import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-guards";
import { getAllFoods } from "@/utils/nutrition";
import { getExerciseLibrary } from "@/utils/exercise-library";
import { getScienceArticles } from "@/utils/science";
import { articleHeadline } from "@/utils/science-types";
import { eatingSafetyLevel } from "@/lib/eating-safety";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { questionsFor, questionText } from "@/lib/member-questions";
import { getClientIntake } from "@/utils/client-intake";
import { RECIPES } from "@/lib/recipes-data";
import { getCommunityRecipes } from "@/utils/community-recipes";
import { cleanText, LIMITS } from "@/lib/sanitize";
import { enforceRateLimit, PRESETS } from "@/lib/rate-limit";
import { fuzzyMatch, fuzzyMatchAny } from "@/lib/fuzzy-search";

// Item 38 (chantier 50 idées) : recherche unique à travers les bibliothèques
// de contenu déjà existantes mais séparées (aliments, exercices,
// science, ressources) — appelée depuis la palette de commande (item 5). Les
// 4 premières lectures passent déjà par unstable_cache (item 1/4), donc
// filtrer ici ne recharge rien : c'est la même donnée déjà en mémoire, juste
// servie à travers un seul point d'entrée au lieu d'ouvrir plusieurs pages
// différentes. Les guides (lead magnets) n'y sont pas : ils s'ouvrent par
// leur lien et un email, jamais depuis l'appli (23/12/2026).
export interface LibrarySearchResult {
  key: string;
  label: string;
  category: "Aliment" | "Exercice" | "Question" | "Étude" | "Recette";
}

export async function GET(req: Request) {
  const guard = await requireAuth();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: 403 });

  const limited = await enforceRateLimit(
    `library-search:${guard.userId}`,
    PRESETS.expensiveRead.limit,
    PRESETS.expensiveRead.windowSeconds
  );
  if (limited) return limited;

  const isCoach = guard.role === "coach";
  const { searchParams } = new URL(req.url);
  const q = cleanText(searchParams.get("q"), LIMITS.searchQuery)?.toLowerCase().trim();
  if (!q || q.length < 2) return NextResponse.json({ results: [] });

  const [foods, exercises, articles, communityRecipes, intake, eating] = await Promise.all([
    getAllFoods(),
    getExerciseLibrary(),
    isCoach ? getScienceArticles() : [],
    getCommunityRecipes(),
    isCoach ? null : getClientIntake(guard.userId).catch(() => null),
    isCoach ? null : getEatingRelation(guard.userId),
  ]);
  // Recettes (item 38 étendu, 2026-09-18) : RECIPES (bibliothèque figée,
  // lib/recipes-data.ts) + les recettes communauté déjà chargées via
  // getCommunityRecipes ci-dessus — la plus grosse bibliothèque de contenu
  // de l'appli (10 500+ lignes), jusqu'ici absente de cette recherche unique
  // alors que les 5 autres catégories y sont. Recettes exclusives incluses
  // telles quelles : la page /recettes les affiche déjà verrouillées plutôt
  // que masquées, même logique ici.
  const recipes = [
    ...RECIPES.map((r) => ({ id: r.id, name: r.name })),
    ...communityRecipes.map((r) => ({ id: r.id, name: r.name })),
  ];

  // Retour direct 2026-09-16 : "qu'on trouve même si c'est mal écrit ou
  // approximatif" — fuzzyMatch tolère une faute de frappe/lettre manquante
  // en plus de la sous-chaîne exacte déjà en place (voir lib/fuzzy-search.ts).
  const results: LibrarySearchResult[] = [
    ...foods
      .filter((f) => fuzzyMatch(f.name, q))
      .slice(0, 5)
      .map((f) => ({ key: `food-${f.id}`, label: f.name, category: "Aliment" as const })),
    ...exercises
      .filter((e) => fuzzyMatch(e.name, q))
      .slice(0, 5)
      .map((e) => ({ key: `ex-${e.id}`, label: e.name, category: "Exercice" as const })),
    ...(isCoach
      ? articles
          .filter((a) => a.summary_fr && fuzzyMatchAny([a.title_fr, a.summary_fr, a.title], q))
          .slice(0, 5)
          .map((a) => ({ key: `sci-${a.id}`, label: articleHeadline(a), category: "Étude" as const }))
      : questionsFor(intake?.gender, eatingSafetyLevel(eating) === "stop").filter((x) => fuzzyMatchAny(questionText(x), q))
          .slice(0, 5)
          .map((x) => ({ key: `q-${x.id}`, label: x.q, category: "Question" as const }))),
    ...recipes
      .filter((r) => fuzzyMatch(r.name, q))
      .slice(0, 5)
      .map((r) => ({ key: `recipe-${r.id}`, label: r.name, category: "Recette" as const })),
  ];

  return NextResponse.json({ results: results.slice(0, 16) });
}
