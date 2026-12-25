"use client";

import { createContext } from "react";
import { makeT, type Locale, type Translator } from "@/lib/i18n";

export const I18nContext = createContext<{ locale: Locale; t: Translator }>({ locale: "fr", t: makeT("fr") });
