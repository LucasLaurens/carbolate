import type { Language } from "./types";

/** The locale behind each panel language: Intl does the notation, never a table of ours. */
export const LOCALE: Record<Language, string> = { en: "en-GB", fr: "fr-FR" };

const NBSP = " ";

const formatFixed = (value: number, digits: number, language: Language): string =>
  new Intl.NumberFormat(LOCALE[language], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);

/**
 * Grams of CO₂, without the unit: one decimal from ten grams, two from one, three
 * below, so a light day never reads as zero. O(1).
 */
export function formatCo2(value: number, language: Language): string {
  if (value >= 10) return formatFixed(value, 1, language);
  if (value >= 1) return formatFixed(value, 2, language);
  return formatFixed(value, 3, language);
}

/** A count, thousands grouped. O(1). */
export const formatInteger = (value: number, language: Language): string =>
  formatFixed(value, 0, language);

/** Megabytes, hours, kilometres: one decimal. O(1). */
export const formatOneDecimal = (value: number, language: Language): string =>
  formatFixed(value, 1, language);

/** A share between 0 and 1, as a whole percentage in the language's notation. O(1). */
export const formatPercent = (ratio: number, language: Language): string =>
  new Intl.NumberFormat(LOCALE[language], { style: "percent", maximumFractionDigits: 0 }).format(
    ratio,
  );

/** A no-break space, so a narrow column never wraps the unit away from its number. O(1). */
export const joinUnit = (value: string, unit: string): string => `${value}${NBSP}${unit}`;

/** A stored `YYYY-MM-DD`, read in local time, as a short named day. O(1). */
export const formatShortDate = (date: string, language: Language): string =>
  new Intl.DateTimeFormat(LOCALE[language], {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${date}T00:00:00`));
