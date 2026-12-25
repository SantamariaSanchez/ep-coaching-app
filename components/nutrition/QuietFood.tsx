"use client";

import { createContext, useContext } from "react";

// Relation à la nourriture signalée (« actuellement » ou « je ne sais pas ») :
// la membre note ses repas, mais aucun écran ne lui montre de calories ni de
// protéines, glucides et lipides. Posé une fois par app/dashboard/layout.tsx.
// Son coach, lui, voit tout. Gardé par lib/__tests__/quiet-food.test.ts.
const QuietFood = createContext(false);

export function QuietFoodProvider({ quiet, children }: { quiet: boolean; children: React.ReactNode }) {
  return <QuietFood.Provider value={quiet}>{children}</QuietFood.Provider>;
}

export const useQuietFood = () => useContext(QuietFood);
