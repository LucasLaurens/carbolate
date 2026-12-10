import type { DailyRecord, DailyRecordsStore } from "../session/types";
import type { Preferences } from "../config/types";
import type { StorageKey } from "./StorageKey";

export type StorageData = {
  /** Legacy, read once by the migration: every day under one key, up to v2.0. */
  [StorageKey.SESSIONS]: DailyRecordsStore;
  [StorageKey.PREFERENCES]: Preferences;
};

/** One day as storage holds it, in whatever shape the version that wrote it used. */
export type StoredDay = { found: true; record: DailyRecord } | { found: false };

/**
 * The measurement half of the storage — all the metrics store may touch.
 * One key per day: recording a visit moves that day's bytes, never the history's.
 */
export interface DailyRecordsStorage {
  readDay(date: string): Promise<StoredDay>;
  writeDay(record: DailyRecord): Promise<void>;
  /** Every stored day, keyed by date. */
  readAllDays(): Promise<DailyRecordsStore>;
  removeDays(dates: readonly string[]): Promise<void>;
  /** Splits the legacy single key into day keys, keeping any day key already there. Idempotent. */
  migrateLegacyStore(): Promise<void>;
}

/** The preferences half — all the panel's settings need. */
export interface PreferencesStorage {
  getPreferences(): Promise<Preferences>;
  setPreferences(preferences: Preferences): Promise<void>;
}

export interface BrowsingDataStore extends DailyRecordsStorage, PreferencesStorage {}
