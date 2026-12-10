import type { DailyRecordsStorage, StoredDay } from "../../src/storage/types";
import type { DailyRecord, DailyRecordsStore } from "../../src/session/types";

/**
 * A real storage that happens to keep its bytes in a variable, one entry per day
 * like the browser adapter. Concrete behaviour, not configured responses: writes
 * are readable, reads reflect writes, and nothing has to be told what to return.
 */
export class InMemoryDailyRecordsStorage implements DailyRecordsStorage {
  private days: DailyRecordsStore = {};
  /** What a v2.0 install left under its single key, until migrated. */
  private legacy: DailyRecordsStore | undefined;

  readDay(date: string): Promise<StoredDay> {
    const record = this.days[date];
    return Promise.resolve(record === undefined ? { found: false } : { found: true, record });
  }

  writeDay(record: DailyRecord): Promise<void> {
    this.days = { ...this.days, [record.date]: record };
    return Promise.resolve();
  }

  readAllDays(): Promise<DailyRecordsStore> {
    return Promise.resolve(this.days);
  }

  removeDays(dates: readonly string[]): Promise<void> {
    this.days = Object.fromEntries(
      Object.entries(this.days).filter(([date]) => !dates.includes(date)),
    );
    return Promise.resolve();
  }

  /** Same rule as the browser adapter: a day already under its own key wins. */
  migrateLegacyStore(): Promise<void> {
    if (this.legacy !== undefined) this.days = { ...this.legacy, ...this.days };
    this.legacy = undefined;
    return Promise.resolve();
  }

  /** Seeds a past day, so retention can be exercised without waiting a night. */
  seedDay(date: string, record: DailyRecord): void {
    this.days = { ...this.days, [date]: record };
  }

  /** Seeds the v2.0 single-key store the migration starts from. */
  seedLegacy(sessions: DailyRecordsStore): void {
    this.legacy = sessions;
  }

  dates(): string[] {
    return Object.keys(this.days).sort();
  }
}
