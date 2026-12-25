"use client";

import { createContext, useContext } from "react";

// Relation à la nourriture signalée (« actuellement » ou « je ne sais pas ») :
// la membre note ses repas, mais aucun écran ne lui montre de calories ni de
// protéines, glucides et lipides. Posé une fois par app/dashboard/layout.tsx.
// Son coach, lui, voit tout. Gardé par lib/__tests__/quiet-food.test.ts.
const QuietFood = createContext(false);

// Son régime : les photos de ses repas le suivent (pas de saumon pour une vegan).
const Diet = createContext<string | null>(null);

export function QuietFoodProvider({ quiet, diet = null, children }: { quiet: boolean; diet?: string | null; children: React.ReactNode }) {
  return <QuietFood.Provider value={quiet}><Diet.Provider value={diet}>{children}</Diet.Provider></QuietFood.Provider>;
}

export const useDiet = () => useContext(Diet);

export const useQuietFood = () => useContext(QuietFood);
