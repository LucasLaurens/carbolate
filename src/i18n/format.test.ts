import { describe, it, expect } from "vitest";
import { formatCo2, formatInteger, formatShortDate, joinUnit } from "./format";

const NARROW_NBSP = " ";
const NBSP = " ";

describe("formatCo2", () => {
  it("keeps one decimal from ten grams, in each language's notation", () => {
    // Act & Assert
    expect(formatCo2(38.7, "fr")).toBe("38,7");
    expect(formatCo2(38.7, "en")).toBe("38.7");
  });

  it("groups thousands the way each language does", () => {
    // Act & Assert — French groups with a narrow no-break space
    expect(formatCo2(1234.5, "fr")).toBe(`1${NARROW_NBSP}234,5`);
    expect(formatCo2(1234.5, "en")).toBe("1,234.5");
  });

  it("adds decimals as the figure shrinks, so a small day never reads zero", () => {
    // Act & Assert
    expect(formatCo2(4.256, "fr")).toBe("4,26");
    expect(formatCo2(0.263, "en")).toBe("0.263");
  });
});

describe("formatInteger", () => {
  it("groups a request count", () => {
    // Act & Assert — "6169" was printed raw in both languages
    expect(formatInteger(6169, "fr")).toBe(`6${NARROW_NBSP}169`);
    expect(formatInteger(6169, "en")).toBe("6,169");
  });
});

describe("joinUnit", () => {
  it("never lets a unit wrap away from its number", () => {
    // Act & Assert
    expect(joinUnit("38,7", "g")).toBe(`38,7${NBSP}g`);
  });
});

describe("formatShortDate", () => {
  it("names the day instead of printing the stored ISO date", () => {
    // Act & Assert
    expect(formatShortDate("2026-12-10", "fr")).toBe("jeu. 10 déc.");
    expect(formatShortDate("2026-12-10", "en")).toBe("Thu 10 Dec");
  });
});
