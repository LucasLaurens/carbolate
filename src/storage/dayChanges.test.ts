import { describe, it, expect } from "vitest";
import { applyDayChanges } from "./dayChanges";
import { StorageKey, toDayKey } from "./StorageKey";
import { createEmptyDailyRecord } from "../session/aggregator";
import type { DailyRecord } from "../session/types";

const day = (date: string, totalCo2: number): DailyRecord => {
  const record = createEmptyDailyRecord(date);
  const visit = {
    tabId: 1,
    url: "https://example.com/",
    domain: "example.com",
    meta: { date: 0, observedFrom: 0 },
    metrics: record.totalMetrics,
    carbon: { ...record.totalCarbon, networkCo2: totalCo2, totalCo2 },
  };
  return { ...record, visits: [visit], totalCarbon: visit.carbon };
};

const DAYS = [day("2026-12-08", 74.2), day("2026-12-10", 30)];

describe("applyDayChanges", () => {
  it("takes the day a write just stored, without reading storage again", () => {
    // Act
    const next = applyDayChanges(DAYS, {
      [toDayKey("2026-12-10")]: { newValue: day("2026-12-10", 38.7) },
    });

    // Assert
    expect(next.map((record) => record.totalCarbon.totalCo2)).toEqual([74.2, 38.7]);
  });

  it("files a new day in date order", () => {
    // Act
    const next = applyDayChanges(DAYS, {
      [toDayKey("2026-12-09")]: { newValue: day("2026-12-09", 95.1) },
    });

    // Assert
    expect(next.map((record) => record.date)).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
  });

  it("drops a day the retention removed", () => {
    // Act — a removal carries no new value
    const next = applyDayChanges(DAYS, { [toDayKey("2026-12-08")]: {} });

    // Assert
    expect(next.map((record) => record.date)).toEqual(["2026-12-10"]);
  });

  it("ignores everything that is not a stored day", () => {
    // Act
    const next = applyDayChanges(DAYS, { [StorageKey.PREFERENCES]: { newValue: {} } });

    // Assert
    expect(next).toEqual(DAYS);
  });

  it("hands the day over in today's shape, totals rebuilt from its visits", () => {
    // Arrange — a stored total that disagrees with its one visit
    const stored = { ...day("2026-12-10", 38.7), totalCarbon: day("2026-12-10", 999).totalCarbon };

    // Act
    const [, today] = applyDayChanges(DAYS, { [toDayKey("2026-12-10")]: { newValue: stored } });

    // Assert
    expect(today.totalCarbon.totalCo2).toBe(38.7);
  });

  it("returns a new list and leaves the one it was given alone", () => {
    // Arrange
    const before = JSON.stringify(DAYS);

    // Act
    applyDayChanges(DAYS, { [toDayKey("2026-12-11")]: { newValue: day("2026-12-11", 1) } });

    // Assert
    expect(JSON.stringify(DAYS)).toBe(before);
  });
});
