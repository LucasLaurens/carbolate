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

const renderWeek = (language: "en" | "fr", selectedDate = "2026-12-10"): string =>
  renderToStaticMarkup(
    createElement(WeekChart, {
      days: WEEK,
      today: TODAY,
      selectedDate,
      onSelect: () => {},
      language,
      t: getTranslations(language),
    }),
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

  it("makes every measured day a button, and leaves a day without measure inert", () => {
    // Act
    const markup = renderWeek("en");

    // Assert — five measured days, the weekend has nothing to show
    expect(markup.match(/<button/g)).toHaveLength(WEEK.length);
  });

  it("presses only the selected day", () => {
    // Act
    const markup = renderWeek("en", "2026-12-08");
    const pressed = Array.from(
      markup.matchAll(/<button[^>]*aria-pressed="true"[^>]*aria-label="([^"]*)"/g),
      (match) => match[1],
    );

    // Assert
    expect(pressed).toEqual(["Tue 8 Dec: 74.2 g CO₂"]);
  });

  it("writes values and dates in French notation for a French panel", () => {
    // Act
    const markup = renderWeek("fr");

    // Assert — a decimal comma above the bars, a named day in the tooltip
    expect(markup).toContain(">38,7<");
    expect(markup).toContain('aria-label="mar. 8 déc. : 74,2 g CO₂"');
  });

  it("writes every weekday label at AA contrast, the empty days still apart", () => {
    // Arrange — Tailwind's stone ramp as sRGB: the classes the labels may use
    const STONE: Record<string, string> = {
      "text-stone-400": "#a8a29e",
      "text-stone-500": "#78716c",
      "text-stone-600": "#57534e",
      "text-stone-700": "#44403c",
      "text-stone-800": "#292524",
    };
    const luminance = (hex: string): number => {
      const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
      const [r, g, b] = channels.map((c) =>
        c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrastOnWhite = (hex: string): number => 1.05 / (luminance(hex) + 0.05);
    const labelColour = (markup: string, weekday: string): string => {
      const match = new RegExp(`class="[^"]*\\b(text-stone-\\d00)\\b[^"]*">${weekday}<`).exec(
        markup,
      );
      if (match === null) throw new Error(`no label for ${weekday}`);
      return match[1];
    };

    // Act
    const markup = renderWeek("en");
    const empty = labelColour(markup, "Sat");
    const measured = labelColour(markup, "Fri");
    const today = labelColour(markup, "Thu");

    // Assert — the empty days were stone-400 on white, about 2.5:1
    [empty, measured, today].forEach((colour) =>
      expect(contrastOnWhite(STONE[colour])).toBeGreaterThanOrEqual(4.5),
    );
    expect(empty).not.toBe(measured);
  });

  it("draws the selected day's outline inside its bar, never past its edges", () => {
    // Act
    const markup = renderWeek("en", "2026-12-10");
    const selected = /class="([^"]*\brounded-t\b[^"]*\boutline-2\b[^"]*)"/.exec(markup)?.[1] ?? "";

    // Assert — a positive offset drew the frame 3px outside the bar: wider than
    // the others and over the weekday below
    expect(selected.split(" ")).toContain("-outline-offset-2");
    expect(selected).not.toMatch(/(^|\s)outline-offset-/);
  });
});
