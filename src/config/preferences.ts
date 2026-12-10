import type { Language } from "../i18n/types";
import type { Preferences } from "./types";

/**
 * A week, not a day: with one day kept the week chart, and the day detail it
 * opens, never appeared to a new user. See docs/decisions/2026-12-10-preferences-par-defaut.md
 */
const DEFAULT_RETENTION_DAYS = 7;

/** French for any French-speaking browser; English, the only other language shipped, otherwise. O(1). */
export function resolveDefaultLanguage(uiLanguage: string): Language {
  return uiLanguage.toLowerCase().split("-")[0] === "fr" ? "fr" : "en";
}

/**
 * What applies while the user has saved nothing. Built from the browser's own
 * language (`chrome.i18n.getUILanguage()`, read by the caller) rather than fixed
 * to English. Single source of truth: storage, panel and background all merge
 * over it.
 */
export const createDefaultPreferences = (uiLanguage: string): Preferences => ({
  retentionDays: DEFAULT_RETENTION_DAYS,
  autoExportBeforeReset: false,
  language: resolveDefaultLanguage(uiLanguage),
});
