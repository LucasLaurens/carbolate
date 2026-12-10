import type { DailyRecordsStorage } from "../../src/storage/types";
import type { DailyRecordsStore } from "../../src/session/types";

/** What crossed the storage boundary since the last reset. */
export type StorageTraffic = {
  reads: number;
  writes: number;
  bytesRead: number;
  bytesWritten: number;
};

/**
 * A real storage that pays what `chrome.storage.local` pays: every read and every
 * write goes through serialisation, so a caller holding a stored object never
 * shares it with storage, and the bytes each call moves can be counted.
 *
 * JSON is a floor, not the browser's exact cost: Chromium also writes LevelDB
 * and Firefox structured-clones into IndexedDB, both across a process boundary.
 */
export class SerializingDailyRecordsStorage implements DailyRecordsStorage {
  private serialized = "{}";
  private traffic: StorageTraffic = { reads: 0, writes: 0, bytesRead: 0, bytesWritten: 0 };

  getSessions(): Promise<DailyRecordsStore> {
    this.traffic = {
      ...this.traffic,
      reads: this.traffic.reads + 1,
      bytesRead: this.traffic.bytesRead + this.serialized.length,
    };
    return Promise.resolve(JSON.parse(this.serialized) as DailyRecordsStore);
  }

  setSessions(sessions: DailyRecordsStore): Promise<void> {
    this.serialized = JSON.stringify(sessions);
    this.traffic = {
      ...this.traffic,
      writes: this.traffic.writes + 1,
      bytesWritten: this.traffic.bytesWritten + this.serialized.length,
    };
    return Promise.resolve();
  }

  /** Replaces the whole store without counting it as traffic: fixtures, not behaviour. */
  seed(sessions: DailyRecordsStore): void {
    this.serialized = JSON.stringify(sessions);
  }

  readTraffic(): StorageTraffic {
    return this.traffic;
  }

  resetTraffic(): void {
    this.traffic = { reads: 0, writes: 0, bytesRead: 0, bytesWritten: 0 };
  }

  readStoredBytes(): number {
    return this.serialized.length;
  }
}
