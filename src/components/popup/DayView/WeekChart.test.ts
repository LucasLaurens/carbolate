import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WeekChart, TRACK_HEIGHT_PX } from "./WeekChart";
import { createEmptyDailyRecord } from "../../../session/aggregator";
import type { DailyRecord } from "../../../session/types";
import { getTranslations } from "../../../i18n";

const day = (date: string, totalCo2: number): DailyRecord => {
  const record = createEmptyDailyRecord(date);
  return { ...record, totalCarbon: { ...record.totalCarbon, totalCo2 } };
};

// The week reported in #60: Friday to Thursday, nothing on the weekend.
const TODAY = new Date("2026-12-10T18:00:00");
const WEEK = [
  day("2026-12-04", 50.5),
  day("2026-12-07", 69.3),
  day("2026-12-08", 74.2),
  day("2026-12-09", 95.1),
  day("2026-12-10", 38.7),
];

const renderWeek = (language: "en" | "fr"): string =>
  renderToStaticMarkup(
    createElement(WeekChart, { days: WEEK, today: TODAY, language, t: getTranslations(language) }),
  );

// A bar is the rounded-top block; the track around it carries a height too.
const readBarHeightsPx = (markup: string): number[] =>
  Array.from(
    markup.matchAll(/class="[^"]*\brounded-t\b[^"]*" style="height:(\d+(?:\.\d+)?)px/g),
    (match) => Number(match[1]),
  );

describe("WeekChart", () => {
  it("draws every measured day at a height proportional to its total", () => {
    // Arrange
    const tallest = 95.1;
    const expected = WEEK.map(
      (record) => (record.totalCarbon.totalCo2 / tallest) * TRACK_HEIGHT_PX,
    );

    // Act
    const heights = readBarHeightsPx(renderWeek("en"));

    // Assert — the three tallest days of #60 were all drawn at the same height
    expect(heights).toHaveLength(expected.length);
    heights.forEach((height, index) =>
      expect(Math.abs(height - expected[index])).toBeLessThanOrEqual(1),
    );
  });

  it("says that today is still running, in both languages", () => {
    // Act
    const english = renderWeek("en");
    const french = renderWeek("fr");

    // Assert
    expect(english).toContain("in progress");
    expect(french).toContain("en cours");
  });
});
