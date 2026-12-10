/**
 * Single home for the `chrome.storage.local` keys.
 *
 * `SESSIONS` is the **legacy** single key that held every daily record up to
 * v2.0 — "sessions" meant daily records, see docs/glossary.md. It is only read
 * once more, by the migration that splits it into one key per day.
 * See docs/decisions/2026-12-10-stockage-par-jour.md
 */
export enum StorageKey {
  SESSIONS = "sessions",
  PREFERENCES = "preferences",
}

const DAY_KEY_PREFIX = "day:";

/** O(1). */
export const toDayKey = (date: string): string => `${DAY_KEY_PREFIX}${date}`;

/** O(1). */
export const isDayKey = (key: string): boolean => key.startsWith(DAY_KEY_PREFIX);

/** O(1). */
export const toDateOfDayKey = (key: string): string => key.slice(DAY_KEY_PREFIX.length);

/** Whether a `storage.onChanged` batch touched a stored day. O(k), k = changed keys. */
export const hasDayChange = (changes: Record<string, unknown>): boolean =>
  Object.keys(changes).some(isDayKey);
