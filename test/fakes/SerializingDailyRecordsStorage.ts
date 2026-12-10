import type { DailyRecordsStorage, StoredDay } from "../../src/storage/types";
import type { DailyRecord, DailyRecordsStore } from "../../src/session/types";

/** What crossed the storage boundary since the last reset. */
export type StorageTraffic = {
  reads: number;
  writes: number;
  bytesRead: number;
  bytesWritten: number;
};

/**
 * A real storage that pays what `chrome.storage.local` pays: every read and every
 * write goes through serialisation, one entry per day, so a caller holding a
 * stored object never shares it with storage, and the bytes each call moves can
 * be counted.
 *
 * JSON is a floor, not the browser's exact cost: Chromium also writes LevelDB
 * and Firefox structured-clones into IndexedDB, both across a process boundary.
 */
export class SerializingDailyRecordsStorage implements DailyRecordsStorage {
  private serializedDays = new Map<string, string>();
  private traffic: StorageTraffic = { reads: 0, writes: 0, bytesRead: 0, bytesWritten: 0 };

  readDay(date: string): Promise<StoredDay> {
    const serialized = this.serializedDays.get(date);
    this.countRead(serialized?.length ?? 0);
    return Promise.resolve(
      serialized === undefined
        ? { found: false }
        : { found: true, record: JSON.parse(serialized) as DailyRecord },
    );
  }

  writeDay(record: DailyRecord): Promise<void> {
    const serialized = JSON.stringify(record);
    this.serializedDays.set(record.date, serialized);
    this.traffic = {
      ...this.traffic,
      writes: this.traffic.writes + 1,
      bytesWritten: this.traffic.bytesWritten + serialized.length,
    };
    return Promise.resolve();
  }

  readAllDays(): Promise<DailyRecordsStore> {
    const entries = [...this.serializedDays];
    this.countRead(entries.reduce((sum, [, serialized]) => sum + serialized.length, 0));
    return Promise.resolve(
      Object.fromEntries(entries.map(([date, serialized]) => [date, JSON.parse(serialized)])),
    );
  }

  removeDays(dates: readonly string[]): Promise<void> {
    dates.forEach((date) => this.serializedDays.delete(date));
    return Promise.resolve();
  }

  /** Holds no v2.0 store: there is nothing to migrate. */
  migrateLegacyStore(): Promise<void> {
    return Promise.resolve();
  }

  /** Replaces every stored day without counting it as traffic: fixtures, not behaviour. */
  seed(days: DailyRecordsStore): void {
    this.serializedDays = new Map(
      Object.entries(days).map(([date, record]) => [date, JSON.stringify(record)]),
    );
  }

  readTraffic(): StorageTraffic {
    return this.traffic;
  }

  resetTraffic(): void {
    this.traffic = { reads: 0, writes: 0, bytesRead: 0, bytesWritten: 0 };
  }

  readStoredBytes(): number {
    return [...this.serializedDays.values()].reduce(
      (sum, serialized) => sum + serialized.length,
      0,
    );
  }

  private countRead(bytes: number): void {
    this.traffic = {
      ...this.traffic,
      reads: this.traffic.reads + 1,
      bytesRead: this.traffic.bytesRead + bytes,
    };
  }
}
