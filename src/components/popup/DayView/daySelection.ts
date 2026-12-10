import type { DailyRecord } from "../../../session/types";
import type { Language } from "../../../i18n/types";
import { LOCALE } from "../../../i18n/format";

/**
 * Which day the view shows. "Follows today" is its own case rather than today's
 * date: a panel left open past midnight then moves to the new day, while a day
 * the user picked stays picked.
 */
export type DaySelection = { followsToday: true } | { followsToday: false; date: string };

export const FOLLOW_TODAY: DaySelection = { followsToday: true };

export type ShownDay = { record: DailyRecord; isToday: boolean };

/** O(1). */
export function selectDay(date: string, todayDate: string): DaySelection {
  return date === todayDate ? FOLLOW_TODAY : { followsToday: false, date };
}

/**
 * The record behind a selection. A pinned day missing from storage was purged
 * while the panel was open: the view returns to today rather than to a day it
 * can no longer show.
 *
 * O(n) time, O(1) space, n = stored days (seven at most on screen).
 */
export function resolveShownDay(
  selection: DaySelection,
  today: DailyRecord,
  days: readonly DailyRecord[],
): ShownDay {
  const showToday: ShownDay = { record: today, isToday: true };
  if (selection.followsToday || selection.date === today.date) return showToday;

  const pinned = days.find((record) => record.date === selection.date);
  return pinned === undefined ? showToday : { record: pinned, isToday: false };
}

/**
 * Parsed as local midnight: `new Date("2026-12-08")` is UTC midnight, which
 * prints the 7th anywhere west of Greenwich.
 */
export function formatDayHeading(date: string, language: Language): string {
  return new Intl.DateTimeFormat(LOCALE[language], {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${date}T00:00:00`));
}
