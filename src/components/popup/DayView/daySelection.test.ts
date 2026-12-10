import { describe, it, expect } from "vitest";
import { FOLLOW_TODAY, formatDayHeading, resolveShownDay, selectDay } from "./daySelection";
import { createEmptyDailyRecord } from "../../../session/aggregator";
import type { DailyRecord } from "../../../session/types";

const day = (date: string, totalCo2: number): DailyRecord => {
  const record = createEmptyDailyRecord(date);
  return { ...record, totalCarbon: { ...record.totalCarbon, totalCo2 } };
};

const TODAY = day("2026-12-10", 38.7);
const DAYS = [day("2026-12-08", 74.2), day("2026-12-09", 95.1), TODAY];

describe("selectDay", () => {
  it("follows today when today's bar is chosen, so midnight moves the view along", () => {
    // Act
    const selection = selectDay("2026-12-10", "2026-12-10");

    // Assert
    expect(selection).toEqual(FOLLOW_TODAY);
  });

  it("pins a past day", () => {
    // Act
    const selection = selectDay("2026-12-08", "2026-12-10");

    // Assert
    expect(selection).toEqual({ followsToday: false, date: "2026-12-08" });
  });
});

describe("resolveShownDay", () => {
  it("shows today's live record by default", () => {
    // Act
    const shown = resolveShownDay(FOLLOW_TODAY, TODAY, DAYS);

    // Assert
    expect(shown).toEqual({ record: TODAY, isToday: true });
  });

  it("shows the stored record of a pinned past day", () => {
    // Act
    const shown = resolveShownDay({ followsToday: false, date: "2026-12-08" }, TODAY, DAYS);

    // Assert
    expect(shown.record.date).toBe("2026-12-08");
    expect(shown.record.totalCarbon.totalCo2).toBe(74.2);
    expect(shown.isToday).toBe(false);
  });

  it("falls back to today when the pinned day was purged meanwhile", () => {
    // Act
    const shown = resolveShownDay({ followsToday: false, date: "2026-12-01" }, TODAY, DAYS);

    // Assert — retention may drop a day while the panel is open
    expect(shown).toEqual({ record: TODAY, isToday: true });
  });

  it("treats a pinned date equal to today as today", () => {
    // Act — a selection taken yesterday, now that the stored today is that date
    const shown = resolveShownDay({ followsToday: false, date: "2026-12-10" }, TODAY, DAYS);

    // Assert
    expect(shown.isToday).toBe(true);
  });
});

describe("formatDayHeading", () => {
  it("writes the full weekday, day and month in each language", () => {
    // Act
    const english = formatDayHeading("2026-12-08", "en");
    const french = formatDayHeading("2026-12-08", "fr");

    // Assert — read in local time: a UTC parse would print the 7th west of Greenwich
    expect(english).toBe("Tuesday 8 December");
    expect(french).toBe("mardi 8 décembre");
  });
});
