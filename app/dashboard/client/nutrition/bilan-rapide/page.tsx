import Glyph from "@/components/ui/Glyph";
import { getT } from "@/lib/i18n-server";
import BackButton from "@/components/ui/BackButton";
import { todayInParis } from "@/lib/dates";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getUser, getProfile } from "@/utils/auth";
import { getNutritionProfile, getLast30DaysLogs, getAllFoods } from "@/utils/nutrition";
import NutritionBilanQuiz from "@/components/ui/NutritionBilanQuiz";
import { addFoodLog, createCustomFood } from "../actions";

export default async function BilanRapidePage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);

  // Le coach peut ouvrir son propre bilan rapide depuis /dashboard/coach/moi/nutrition —
  // /dashboard/client/nutrition (contrairement à cette page) redirige les coachs vers
  // /dashboard/coach, donc les liens de retour doivent pointer ailleurs pour eux.
  const backHref = profile?.role === "coach" ? "/dashboard/coach/moi/nutrition" : "/dashboard/client/nutrition";

  const today = todayInParis();

  const [nutritionProfile, historyLogs, allFoods] = await Promise.all([
    getNutritionProfile(user.id),
    getLast30DaysLogs(user.id),
    getAllFoods(),
  ]);

  return (
    <div className="px-5 py-8 max-w-lg mx-auto pb-24 md:pb-8 page-transition">
      {/* Back link */}
      <BackButton
        fallbackHref={backHref}
        expect={backHref}
        label={t("Retour nutrition")}
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors mb-6"
      />

      {/* Header */}
      <div className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
          {t("Nutrition")}
        </p>
        <h1 className="text-2xl font-semibold uppercase tracking-tight mb-2">
          <Glyph value="⚡" /> {t("Bilan rapide")}
        </h1>
        <p className="text-sm text-(--ep-muted) leading-relaxed">
          {t("Repas par repas, aliment par aliment. ~2 min, log automatique à la fin.")}
        </p>

        {!nutritionProfile?.calories_target && (
          <div className="bg-amber-900/20 border border-amber-700/30 rounded-xl px-4 py-3 mt-4">
            <p className="text-xs text-amber-400 font-semibold">
              {t("Aucun objectif calorique défini.")}{" "}
              <Link href={backHref} className="underline">
                {t("Définir mon objectif →")}
              </Link>
            </p>
          </div>
        )}
      </div>

      <NutritionBilanQuiz
        nutritionProfile={nutritionProfile}
        today={today}
        historyLogs={historyLogs}
        allFoods={allFoods}
        addFoodLog={addFoodLog}
        createCustomFood={createCustomFood}
      />
    </div>
  );
}
