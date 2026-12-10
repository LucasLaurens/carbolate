import { describe, it, expect } from "vitest";
import {
  computeCarbonBreakdown,
  findHeaviestVisit,
  groupDomainSlices,
  splitDuration,
} from "./dayDetails";
import { createEmptyDailyRecord } from "../../../session/aggregator";
import type { PageVisit } from "../../../session/types";

const empty = createEmptyDailyRecord("2026-12-10");

const visit = (url: string, totalCo2: number): PageVisit => ({
  tabId: 1,
  url,
  domain: new URL(url).hostname,
  meta: { date: 0, observedFrom: 0 },
  metrics: empty.totalMetrics,
  carbon: { ...empty.totalCarbon, networkCo2: totalCo2, totalCo2 },
});

describe("computeCarbonBreakdown", () => {
  it("splits the total into the three sources it is the sum of", () => {
    // Act
    const breakdown = computeCarbonBreakdown({
      ...empty.totalCarbon,
      networkCo2: 6,
      deviceCo2: 3,
      screenCo2: 1,
      totalCo2: 10,
    });

    // Assert
    expect(breakdown).toEqual({ measured: true, network: 0.6, device: 0.3, screen: 0.1 });
  });

  it("splits nothing on a day with nothing measured", () => {
    // Act & Assert — three zero shares would draw a bar out of no data
    expect(computeCarbonBreakdown(empty.totalCarbon)).toEqual({ measured: false });
  });
});

describe("findHeaviestVisit", () => {
  it("finds the visit that cost the most", () => {
    // Act
    const heaviest = findHeaviestVisit([
      visit("https://lemonde.fr/", 1.2),
      visit("https://github.com/anthropics/claude-code", 4.2),
      visit("https://mail.google.com/", 2),
    ]);

    // Assert
    expect(heaviest.found && heaviest.visit.url).toBe("https://github.com/anthropics/claude-code");
  });

  it("finds nothing on a day without visits", () => {
    // Act & Assert
    expect(findHeaviestVisit([])).toEqual({ found: false });
  });
});

describe("splitDuration", () => {
  it("reads seconds as hours and minutes", () => {
    // Act & Assert
    expect(splitDuration(8_040)).toEqual({ hours: 2, minutes: 14 });
    expect(splitDuration(840)).toEqual({ hours: 0, minutes: 14 });
  });

  it("carries a rounded minute into the hour instead of printing 60 minutes", () => {
    // Act & Assert
    expect(splitDuration(3_599.6)).toEqual({ hours: 1, minutes: 0 });
  });
});

describe("groupDomainSlices", () => {
  const domains = [
    { domain: "a.com", totalCo2: 1 },
    { domain: "b.com", totalCo2: 7 },
    { domain: "c.com", totalCo2: 3 },
    { domain: "d.com", totalCo2: 5 },
    { domain: "e.com", totalCo2: 2 },
    { domain: "f.com", totalCo2: 6 },
    { domain: "g.com", totalCo2: 4 },
  ];

  it("keeps the heaviest domains and folds the rest into one remainder", () => {
    // Act
    const slices = groupDomainSlices(domains, 5);

    // Assert — the doughnut used to drop a.com and e.com, and its total fell short of the day's
    expect(slices.top.map((slice) => slice.domain)).toEqual([
      "b.com",
      "f.com",
      "d.com",
      "g.com",
      "c.com",
    ]);
    expect(slices.othersCo2).toBe(3);
  });

  it("has no remainder when every domain fits", () => {
    // Act & Assert
    expect(groupDomainSlices(domains.slice(0, 3), 5).othersCo2).toBe(0);
  });
});
