import type { Locale } from "../types";

export type PluralCategory = "one" | "few" | "many";

/** Slavic (ru) + simplified one/other for en, kk, zh. */
export function pluralCategory(locale: Locale, n: number): PluralCategory {
  const abs = Math.abs(Math.trunc(n));
  if (locale === "zh") return "many";
  if (locale === "en" || locale === "kk") {
    return abs === 1 ? "one" : "many";
  }
  const n100 = abs % 100;
  const n10 = n100 % 10;
  if (n100 >= 11 && n100 <= 14) return "many";
  if (n10 === 1) return "one";
  if (n10 >= 2 && n10 <= 4) return "few";
  return "many";
}
