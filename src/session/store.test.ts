import { describe, it, expect, beforeEach } from "vitest";
import { createMetricsStore } from "./store";
import type { MetricsStore, PageVisit } from "./types";
import { createEmptyDailyRecord } from "./aggregator";
import { KEEP_EVERYTHING } from "../config/retention";
import { InMemoryDailyRecordsStorage } from "../../test/fakes/InMemoryDailyRecordsStorage";
import { QuotaLimitedDailyRecordsStorage } from "../../test/fakes/QuotaLimitedDailyRecordsStorage";
import { SerializingDailyRecordsStorage } from "../../test/fakes/SerializingDailyRecordsStorage";
import type { DailyRecord, DailyRecordsStore } from "./types";
import { FixedClock } from "../../test/fakes/FixedClock";

const TODAY = "2026-08-21";
const A_WEEK = 7;
const KEEP_TODAY_ONLY = 1;

/** Eight consecutive days ending today — enough to catch a window one day too wide. */
const SEEDED_DAYS = [
  "2026-08-14",
  "2026-08-15",
  "2026-08-16",
  "2026-08-17",
  "2026-08-18",
  "2026-08-19",
  "2026-08-20",
  TODAY,
];

let storage: InMemoryDailyRecordsStorage;
let store: MetricsStore;

beforeEach(() => {
  storage = new InMemoryDailyRecordsStorage();
  SEEDED_DAYS.forEach((date) => storage.seedDay(date, createEmptyDailyRecord(date)));
  store = createMetricsStore(storage, new FixedClock(TODAY));
});

describe("clearPastDays", () => {
  it("keeps exactly seven days for a rolling week", async () => {
    // Act
    await store.clearPastDays(A_WEEK);

    // Assert — the cutoff day itself used to survive, making the window eight days
    expect(storage.dates()).toEqual(SEEDED_DAYS.slice(1));
  });

  it("keeps exactly one day for a one-day window", async () => {
    // Act
    await store.clearPastDays(KEEP_TODAY_ONLY);

    // Assert
    expect(storage.dates()).toEqual([TODAY]);
  });

  it("drops nothing when everything is kept", async () => {
    // Act
    await store.clearPastDays(KEEP_EVERYTHING);

    // Assert
    expect(storage.dates()).toEqual(SEEDED_DAYS);
  });

  it("keeps the current day even when the window leaves no room for it", async () => {
    // Act
    await store.clearPastDays(0);

    // Assert
    expect(storage.dates()).toEqual([TODAY]);
  });
});

const visit = (overrides: Partial<PageVisit> = {}): PageVisit => ({
  tabId: 1,
  url: "https://example.com/page",
  domain: "example.com",
  metrics: {
    requestCount: 12,
    thirdPartyRequests: 3,
    totalResourceSize: 1.5,
    pageLoadDurationSec: 2.4,
    visibleDurationSec: 12,
    cachedPageWeight: 0.8,
  },
  meta: { date: new Date(`${TODAY}T10:00:00`).getTime(), observedFrom: 1 },
  carbon: {
    networkCo2: 0.26,
    deviceCo2: 0.002,
    screenCo2: 0.001,
    totalCo2: 0.263,
    avoidedCo2: 0.14,
  },
  ...overrides,
});

/** Room for one visit of the shape above, and not for two. */
const ONE_VISIT_QUOTA = 700;

describe("a storage that refuses the write", () => {
  let full: QuotaLimitedDailyRecordsStorage;
  let limited: MetricsStore;

  beforeEach(() => {
    full = new QuotaLimitedDailyRecordsStorage(ONE_VISIT_QUOTA);
    limited = createMetricsStore(full, new FixedClock(TODAY));
  });

  it("hands the refusal to its caller instead of losing it", async () => {
    // Arrange — the first visit fits
    await limited.recordPageVisit(visit({ tabId: 1 }));

    // Act & Assert — the second does not, and the caller is told so
    await expect(limited.recordPageVisit(visit({ tabId: 2 }))).rejects.toThrow(/quota/i);
  });

  it("keeps accepting writes after one was refused", async () => {
    // Arrange
    await limited.recordPageVisit(visit({ tabId: 1 }));
    await expect(limited.recordPageVisit(visit({ tabId: 2 }))).rejects.toThrow(/quota/i);

    // Act — the same visit again: an upsert, so the store still holds one
    await limited.recordPageVisit(
      visit({ tabId: 1, metrics: { ...visit().metrics, requestCount: 99 } }),
    );

    // Assert — a refused write must not stall the queue behind it
    expect(full.countVisits(TODAY)).toBe(1);
    expect((await limited.getDailyRecord()).visits[0].metrics.requestCount).toBe(99);
  });
});

/** `count` past days before today, each holding `visitsPerDay` visits. */
const buildHistory = (count: number, visitsPerDay: number): DailyRecordsStore => {
  const visits = Array.from({ length: visitsPerDay }, (_, tabId) => visit({ tabId }));
  const todayMs = new Date(`${TODAY}T12:00:00`).getTime();
  return Object.fromEntries(
    Array.from({ length: count }, (_, offset) => {
      const date = new Date(todayMs - (offset + 1) * 86_400_000).toLocaleDateString("sv");
      const record: DailyRecord = { ...createEmptyDailyRecord(date), visits };
      return [date, record];
    }),
  );
};

describe("what a write costs", () => {
  const measureVisitWrite = async (pastDays: number) => {
    const serializing = new SerializingDailyRecordsStorage();
    serializing.seed(buildHistory(pastDays, 50));
    const measured = createMetricsStore(serializing, new FixedClock(TODAY));
    await measured.recordPageVisit(visit({ tabId: 1 }));
    serializing.resetTraffic();
    await measured.recordPageVisit(visit({ tabId: 2 }));
    return serializing.readTraffic();
  };

  it("reads and writes only the day it records into, whatever the history", async () => {
    // Act
    const shortHistory = await measureVisitWrite(3);
    const longHistory = await measureVisitWrite(300);

    // Assert — one year kept used to make every visit cost one year of bytes
    expect(longHistory).toEqual(shortHistory);
  });

  it("reads only today for the badge", async () => {
    // Arrange
    const serializing = new SerializingDailyRecordsStorage();
    serializing.seed(buildHistory(300, 50));
    const measured = createMetricsStore(serializing, new FixedClock(TODAY));
    await measured.recordPageVisit(visit());
    serializing.resetTraffic();

    // Act
    await measured.getDailyRecord();

    // Assert
    const traffic = serializing.readTraffic();
    expect(traffic.reads).toBe(1);
    expect(traffic.bytesRead).toBeLessThan(2_000);
  });
});

describe("migrateLegacyRecords", () => {
  it("lands before any write queued after it, so no visit is filed on an empty day", async () => {
    // Arrange — an installed v2.0 store: everything under the single legacy key
    const legacy = new InMemoryDailyRecordsStorage();
    legacy.seedLegacy({
      "2026-08-20": { ...createEmptyDailyRecord("2026-08-20"), visits: [visit({ tabId: 7 })] },
      [TODAY]: { ...createEmptyDailyRecord(TODAY), visits: [visit({ tabId: 8 })] },
    });
    const migrating = createMetricsStore(legacy, new FixedClock(TODAY));

    // Act — not awaited: the background fires it at start, and messages may already be queued
    const migration = migrating.migrateLegacyRecords();
    const write = migrating.recordPageVisit(visit({ tabId: 9 }));
    await Promise.all([migration, write]);

    // Assert
    expect(legacy.dates()).toEqual(["2026-08-20", TODAY]);
    const today = await migrating.getDailyRecord();
    expect(today.visits.map((each) => each.tabId)).toEqual([8, 9]);
  });
});
