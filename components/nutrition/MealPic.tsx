"use client";

import Pic from "@/components/ui/Pic";
import { useDiet } from "@/components/nutrition/QuietFood";
import { mealPic } from "@/lib/pics";

/** La photo d'un repas, selon son moment et ce que la personne mange. */
export default function MealPic({ label = null, time = null, size }: { label?: string | null; time?: string | null; size: number }) {
  return <Pic name={mealPic(label, time, useDiet())} size={size} />;
}
