"use client";

import dynamic from "next/dynamic";
import { useContext, useEffect } from "react";
import { type Locale, type Translator } from "@/lib/i18n";
import { I18nContext } from "./I18nContext";

const EnglishProvider = dynamic(() => import("./EnglishProvider"));

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  // Le layout racine reste statique (pages publiques en français) : la
  // langue réelle de l'espace connecté est posée ici pour les lecteurs
  // d'écran et la correction orthographique du clavier.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  // En français, le contexte par défaut suffit.
  return locale === "en" ? <EnglishProvider>{children}</EnglishProvider> : <>{children}</>;
}

/** Traducteur de l'interface : `const t = useT(); t("Aujourd'hui")`. */
export function useT(): Translator {
  return useContext(I18nContext).t;
}

export function useLocale(): Locale {
  return useContext(I18nContext).locale;
}
