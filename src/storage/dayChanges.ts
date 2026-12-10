import { normalizeDailyRecord } from "../session/legacy";
import type { DailyRecord } from "../session/types";
import { isDayKey, toDateOfDayKey } from "./StorageKey";

/** What `storage.onChanged` hands over for one key: no `newValue` when it was removed. */
export type StoredChange = { newValue?: unknown };

/**
 * The panel's days with a `storage.onChanged` batch applied: each changed day
 * taken from the event itself, a removed one dropped, anything else ignored.
 *
 * The event already carries the day a write stored. Reading storage again after
 * every write re-read the whole history, once per flush, for as long as the panel
 * stays open. See docs/decisions/2026-12-10-stockage-par-jour.md
 *
 * O(n log n + v) time, O(n) space — n = days held, v = visits of the changed days.
 */
export function applyDayChanges(
  days: readonly DailyRecord[],
  changes: Record<string, StoredChange>,
): DailyRecord[] {
  const byDate = new Map(days.map((record) => [record.date, record]));
  for (const [key, change] of Object.entries(changes)) {
    if (!isDayKey(key)) continue;
    const date = toDateOfDayKey(key);
    if (change.newValue === undefined) byDate.delete(date);
    else byDate.set(date, normalizeDailyRecord(change.newValue as DailyRecord));
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
