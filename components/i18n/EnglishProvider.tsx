"use client";

// Chargé seulement quand l'appli est en anglais : le dictionnaire pèse 200 Ko.
import { EN } from "@/lib/i18n-en";
import { makeT } from "@/lib/i18n";
import { I18nContext } from "./I18nContext";

const value = { locale: "en" as const, t: makeT("en", EN) };

export default function EnglishProvider({ children }: { children: React.ReactNode }) {
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
