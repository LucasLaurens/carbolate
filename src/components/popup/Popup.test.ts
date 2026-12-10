import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Popup from "./Popup";
import type { Surface } from "./Popup";
import { createDefaultPreferences } from "../../config/preferences";
import { createMetricsStore } from "../../session/store";
import { InMemoryDailyRecordsStorage } from "../../../test/fakes/InMemoryDailyRecordsStorage";
import { InMemoryPreferencesStorage } from "../../../test/fakes/InMemoryPreferencesStorage";
import { FixedClock } from "../../../test/fakes/FixedClock";

const renderOn = (surface: Surface): string => {
  const clock = new FixedClock("2026-12-10");
  return renderToStaticMarkup(
    createElement(Popup, {
      store: createMetricsStore(new InMemoryDailyRecordsStorage(), clock),
      storage: new InMemoryPreferencesStorage(createDefaultPreferences("en-US")),
      clock,
      surface,
      defaultPreferences: createDefaultPreferences("en-US"),
    }),
  );
};

const readRootClass = (markup: string): string => /^<div class="([^"]*)"/.exec(markup)![1];

describe("Popup width", () => {
  it("keeps the toolbar popup at 320px, the size the popup takes from its content", () => {
    // Act
    const root = readRootClass(renderOn("popup"));

    // Assert
    expect(root.split(" ")).toContain("w-80");
  });

  it("lets a side panel or sidebar use its width, up to 420px", () => {
    // Act — it used to stay a 320px column in the middle of a wider panel
    const root = readRootClass(renderOn("panel")).split(" ");

    // Assert
    expect(root).toContain("w-full");
    expect(root).toContain("max-w-[420px]");
    expect(root).not.toContain("w-80");
  });
});

describe("Popup contact", () => {
  it("keeps the privacy contact out of the day view", () => {
    // Act — the day view is the one that opens
    const markup = renderOn("popup");

    // Assert
    expect(markup).not.toContain("mailto:");
  });
});
