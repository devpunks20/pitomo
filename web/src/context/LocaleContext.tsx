import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getStoredUser, setStoredUser } from "../auth";
import { t, tCount, type TranslationKey } from "../i18n/translations";
import { updateProfile } from "../api/profileApi";
import type { Locale } from "../types";

const LOCALE_KEY = "pitomo-locale";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => Promise<void>;
  tr: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  trCount: (baseKey: string, count: number) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

function readStoredLocale(): Locale {
  const user = getStoredUser();
  if (user?.locale && isLocale(user.locale)) return user.locale;
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem(LOCALE_KEY);
    if (raw && isLocale(raw)) return raw;
  }
  return "ru";
}

function isLocale(v: string): v is Locale {
  return v === "ru" || v === "en" || v === "kk" || v === "zh";
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readStoredLocale);

  const setLocale = useCallback(async (next: Locale) => {
    setLocaleState(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(LOCALE_KEY, next);
    }
    const user = getStoredUser();
    if (user) {
      const updated = { ...user, locale: next };
      setStoredUser(updated);
      try {
        await updateProfile({ locale: next });
      } catch {
        /* localStorage fallback */
      }
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const tr = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => t(locale, key, vars),
    [locale],
  );
  const trCount = useCallback((baseKey: string, count: number) => tCount(locale, baseKey, count), [locale]);

  const value = useMemo(() => ({ locale, setLocale, tr, trCount }), [locale, setLocale, tr, trCount]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used within LocaleProvider");
  return ctx;
}
