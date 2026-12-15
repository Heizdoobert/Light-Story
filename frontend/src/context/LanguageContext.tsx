"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { TRANSLATIONS, Language } from "@/lib/i18n/translations";

export type { Language };

type LanguageContextType = {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, fallback?: string) => string;
};

const LanguageContext = createContext<LanguageContextType>({
  language: "VI",
  setLanguage: () => {},
  t: (key, fallback) => fallback ?? key,
});

export const LanguageProvider: React.FC<{
  children: React.ReactNode;
  initialLanguage?: Language;
}> = ({ children, initialLanguage }) => {
  const [language, setLanguageState] = useState<Language>(
    () => initialLanguage ?? "VI",
  );

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("lightstory_language", lang);
    document.cookie = `lightstory-language=${lang}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.lang = lang.toLowerCase();
    document.documentElement.dataset.lang = lang;
  };

  useEffect(() => {
    const ds = document.documentElement.dataset.lang;
    let preferred: Language;
    if (ds === "EN" || ds === "VI") {
      preferred = ds;
    } else {
      const saved = localStorage.getItem("lightstory_language");
      if (saved === "EN" || saved === "VI") {
        preferred = saved;
      } else {
        preferred = navigator.language?.toLowerCase().startsWith("en")
          ? "EN"
          : "VI";
      }
    }
    if (preferred !== language) {
      setLanguage(preferred);
    }
  }, []);

  const t = (key: string, fallback?: string): string => {
    return TRANSLATIONS[language]?.[key] ?? TRANSLATIONS["EN"]?.[key] ?? fallback ?? key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
