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
const visitShape = {
  tabId: 1,
  meta: { date: 0, observedFrom: 0 },
  metrics: record.totalMetrics,
};
const renderDay = (language: Language): string =>
  renderToStaticMarkup(
    createElement(StatsGrid, {
      totalCarbon: {
        ...record.totalCarbon,
        networkCo2: 23.22,
        deviceCo2: 11.61,
        screenCo2: 3.87,
        totalCo2: 38.7,
        avoidedCo2: 63.1,
      },
      note: "",
      totalMetrics: {
        ...record.totalMetrics,
        requestCount: 6169,
        thirdPartyRequests: 1650,
        totalResourceSize: 35.6,
        visibleDurationSec: 8_040,
      },
      visits: [
        {
          ...visitShape,
          url: "https://lemonde.fr/",
          domain: "lemonde.fr",
          carbon: { ...record.totalCarbon, totalCo2: 1.2 },
        },
        {
          ...visitShape,
          url: "https://github.com/anthropics/claude-code",
          domain: "github.com",
          carbon: { ...record.totalCarbon, totalCo2: 4.2 },
        },
      ],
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
    expect(markup).toContain(`1${NARROW_NBSP}650 sur 6${NARROW_NBSP}169 requêtes`);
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

  it("leads the third-party row with its share of the requests", () => {
    // Act
    const french = renderDay("fr");
    const english = renderDay("en");

    // Assert — 1 650 of 6 169 is 27 %, the figure the row used to bury in a sentence
    expect(french).toMatch(
      new RegExp(`<strong[^>]*>27${NBSP}%</strong> des requêtes viennent de tiers`),
    );
    expect(english).toMatch(/<strong[^>]*>27%<\/strong> of requests come from third parties/);
  });

  it("says what the cache spared without a minus sign, and what that means", () => {
    // Act
    const markup = renderDay("fr");

    // Assert — a minus read as a deduction from the total, which it never was
    expect(markup).not.toContain("−");
    expect(markup).toContain("épargnés grâce au cache");
    expect(markup).toContain("Ce que ces pages auraient coûté sans le cache du navigateur");
  });

  it("places the day on the four-level scale, thresholds spelled out", () => {
    // Act
    const markup = renderDay("fr");

    // Assert
    expect(markup).toContain(
      `aria-label="Niveau 1 sur 4 : Sobre &lt; 60${NBSP}g · Modéré &lt; 180${NBSP}g · Intensif &lt; 480${NBSP}g · Excessif ≥ 480${NBSP}g"`,
    );
  });

  it("names the average it compares the day to, and where it comes from", () => {
    // Act
    const markup = renderDay("fr");

    // Assert
    expect(markup).toContain("moyenne d&#x27;un internaute");
    expect(markup).toContain(
      `≈ 120${NBSP}g de CO₂ par jour de navigation (ADEME 2023, Shift Project 2022)`,
    );
  });

  it("says where the total comes from: network, device, screen", () => {
    // Act
    const markup = renderDay("fr");

    // Assert
    expect(markup).toContain(`Réseau 60${NBSP}% · Appareil 30${NBSP}% · Écran 10${NBSP}%`);
  });

  it("shows the active screen time the screen share was charged on", () => {
    // Act
    const french = renderDay("fr");
    const english = renderDay("en");

    // Assert
    expect(french).toMatch(
      new RegExp(`<strong[^>]*>2${NBSP}h${NBSP}14</strong> d&#x27;écran actif`),
    );
    expect(english).toMatch(
      new RegExp(`<strong[^>]*>2${NBSP}h${NBSP}14${NBSP}min</strong> of active screen time`),
    );
  });

  it("names the heaviest page of the day, without its query string", () => {
    // Act
    const markup = renderDay("fr");

    // Assert
    expect(markup).toContain("Page la plus lourde");
    expect(markup).toContain("github.com/anthropics/claude-code");
    expect(markup).toContain(`4,20${NBSP}g`);
  });
});
