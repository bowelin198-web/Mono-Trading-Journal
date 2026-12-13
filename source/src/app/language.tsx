"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { translate } from "@/lib/translations";

type Language = "zh" | "en";
type LanguageContext = { language: Language; t: (text: string) => string; toggle: () => void };
const Context = createContext<LanguageContext | null>(null);
const storageKey = "mono-journal-language";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("zh");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === "en" || saved === "zh") setLanguage(saved);
    } catch { /* Language switching still works if storage is unavailable. */ }
  }, []);
  useEffect(() => {
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";
    document.title = language === "en" ? "MONO · Trading Journal" : "MONO · 交易手记";
  }, [language]);
  const t = useCallback((text: string) => translate(text, language), [language]);
  const toggle = useCallback(() => {
    setLanguage(previous => {
      const next = previous === "zh" ? "en" : "zh";
      try { localStorage.setItem(storageKey, next); } catch { /* Optional preference storage. */ }
      return next;
    });
  }, []);
  const context = useMemo(() => ({ language, t, toggle }), [language, t, toggle]);
  return <Context.Provider value={context}>{children}</Context.Provider>;
}

export function useLanguage() {
  const context = useContext(Context);
  if (!context) throw new Error("LanguageProvider is required");
  return context;
}

export function LanguageToggle() {
  const { language, toggle } = useLanguage();
  return <Button type="button" variant="outline" onClick={toggle} className="language-toggle"
    aria-label={language === "zh" ? "Switch to English" : "切换为中文"}>
    <Languages size={14} aria-hidden="true" />
    <span lang="zh-CN" className={language === "zh" ? "selected-language" : ""}>中文</span>
    <span aria-hidden="true">/</span>
    <span lang="en" className={language === "en" ? "selected-language" : ""}>EN</span>
  </Button>;
}
