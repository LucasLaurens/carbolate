import { createDefaultPreferences } from "../config/preferences";
import type { Preferences } from "../config/types";
import type { DailyRecord, DailyRecordsStore } from "../session/types";
import { StorageKey, isDayKey, toDateOfDayKey, toDayKey } from "./StorageKey";
import type { BrowsingDataStore, StorageData, StoredDay } from "./types";

type StoredItems = Record<string, unknown>;

const fail = (reject: (error: Error) => void): boolean => {
  if (!chrome.runtime.lastError) return false;
  reject(new Error(chrome.runtime.lastError.message));
  return true;
};

/** `null` reads every key: the only way to list days whose dates are not known in advance. */
const readItems = (keys: string[] | null): Promise<StoredItems> =>
  new Promise((resolve, reject) =>
    chrome.storage.local.get(keys, (result) => {
      if (!fail(reject)) resolve(result as StoredItems);
    }),
  );

const writeItems = (items: StoredItems): Promise<void> =>
  new Promise((resolve, reject) =>
    chrome.storage.local.set(items, () => {
      if (!fail(reject)) resolve();
    }),
  );

const removeItems = (keys: string[]): Promise<void> =>
  new Promise((resolve, reject) =>
    chrome.storage.local.remove(keys, () => {
      if (!fail(reject)) resolve();
    }),
  );

export const ChromeStorage: BrowsingDataStore = {
  readDay: async (date: string): Promise<StoredDay> => {
    const key = toDayKey(date);
    const record = (await readItems([key]))[key] as DailyRecord | undefined;
    return record === undefined ? { found: false } : { found: true, record };
  },

  writeDay: (record: DailyRecord): Promise<void> => writeItems({ [toDayKey(record.date)]: record }),

  /** O(k) over every stored key, preferences included. */
  readAllDays: async (): Promise<DailyRecordsStore> =>
    Object.fromEntries(
      Object.entries(await readItems(null))
        .filter(([key]) => isDayKey(key))
        .map(([key, record]) => [toDateOfDayKey(key), record as DailyRecord]),
    ),

  removeDays: (dates: readonly string[]): Promise<void> =>
    dates.length === 0 ? Promise.resolve() : removeItems(dates.map(toDayKey)),

  /**
   * A day already under its key wins over its legacy copy: if a previous run wrote
   * the days and died before removing `sessions`, visits recorded since then live
   * only under the day key.
   *
   * O(n) time and space, n = legacy days.
   */
  migrateLegacyStore: async (): Promise<void> => {
    const legacy = (await readItems([StorageKey.SESSIONS]))[StorageKey.SESSIONS] as
      | StorageData[StorageKey.SESSIONS]
      | undefined;
    if (legacy === undefined) return;

    const existing = await readItems(Object.keys(legacy).map(toDayKey));
    const missing = Object.entries(legacy).filter(([date]) => !(toDayKey(date) in existing));
    if (missing.length > 0) {
      await writeItems(
        Object.fromEntries(missing.map(([date, record]) => [toDayKey(date), record])),
      );
    }
    await removeItems([StorageKey.SESSIONS]);
  },

  getPreferences: async (): Promise<Preferences> => ({
    ...createDefaultPreferences(chrome.i18n.getUILanguage()),
    ...(((await readItems([StorageKey.PREFERENCES]))[StorageKey.PREFERENCES] as
      | Partial<Preferences>
      | undefined) ?? {}),
  }),

  setPreferences: (preferences: Preferences): Promise<void> =>
    writeItems({ [StorageKey.PREFERENCES]: preferences }),
};
