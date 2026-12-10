import type { DailyRecordsStorage, StoredDay } from "../../src/storage/types";
import type { DailyRecord, DailyRecordsStore } from "../../src/session/types";

/**
 * A real storage with a real ceiling: it keeps its bytes in a variable and
 * refuses a write that would not fit, the way `chrome.storage.local` refuses one
 * past its quota. The limit is a number of bytes across every stored day, not a
 * flag to flip — a full store is reached by writing too much, exactly as in
 * production.
 */
export class QuotaLimitedDailyRecordsStorage implements DailyRecordsStorage {
  private days: DailyRecordsStore = {};

  constructor(private readonly quotaBytes: number) {}

  readDay(date: string): Promise<StoredDay> {
    const record = this.days[date];
    return Promise.resolve(record === undefined ? { found: false } : { found: true, record });
  }

  writeDay(record: DailyRecord): Promise<void> {
    const next = { ...this.days, [record.date]: record };
    const size = JSON.stringify(next).length;
    if (size > this.quotaBytes) {
      return Promise.reject(
        new Error(`QUOTA_BYTES quota exceeded: ${size} > ${this.quotaBytes} bytes`),
      );
    }
    this.days = next;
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

  /** Holds no v2.0 store: there is nothing to migrate. */
  migrateLegacyStore(): Promise<void> {
    return Promise.resolve();
  }

  dates(): string[] {
    return Object.keys(this.days).sort();
  }

  countVisits(date: string): number {
    return this.days[date]?.visits.length ?? 0;
  }
}
