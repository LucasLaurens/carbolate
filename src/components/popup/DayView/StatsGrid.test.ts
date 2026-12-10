import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StatsGrid } from "./StatsGrid";
import { createEmptyDailyRecord } from "../../../session/aggregator";
import { getTranslations } from "../../../i18n";
import type { Language } from "../../../i18n/types";

const NARROW_NBSP = " ";
const NBSP = " ";

// The day in the screenshot attached to #66.
const record = createEmptyDailyRecord("2026-12-10");
const renderDay = (language: Language): string =>
  renderToStaticMarkup(
    createElement(StatsGrid, {
      totalCarbon: { ...record.totalCarbon, totalCo2: 38.7, avoidedCo2: 63.1 },
      note: "",
      totalMetrics: {
        ...record.totalMetrics,
        requestCount: 6169,
        thirdPartyRequests: 1650,
        totalResourceSize: 35.6,
      },
      loadCount: 28,
      language,
      t: getTranslations(language),
    }),
  );

describe("StatsGrid", () => {
  it("prints every figure in French notation for a French panel", () => {
    // Act
    const markup = renderDay("fr");

    // Assert — "38.7g", "6169" and "35.6 MB" were printed in both languages
    expect(markup).toContain(`38,7${NBSP}g`);
    expect(markup).toContain(`6${NARROW_NBSP}169`);
    expect(markup).toContain(`35,6${NBSP}Mo`);
    expect(markup).toContain(`1${NARROW_NBSP}650 des 6${NARROW_NBSP}169 requêtes`);
    expect(markup).toContain(`63,1${NBSP}g`);
  });

  it("prints them in English notation for an English panel", () => {
    // Act
    const markup = renderDay("en");

    // Assert
    expect(markup).toContain(`38.7${NBSP}g`);
    expect(markup).toContain("6,169");
    expect(markup).toContain(`35.6${NBSP}MB`);
    expect(markup).toContain("1,650 of 6,169 requests");
  });
});
