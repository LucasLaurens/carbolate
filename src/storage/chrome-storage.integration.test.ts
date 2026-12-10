/**
 * The real `ChromeStorage` adapter against the `chrome.storage.local` stub from
 * test/setup.ts. It used to be covered only transitively, through the store.
 */
import { describe, it, expect } from "vitest";
import { ChromeStorage } from "./ChromeStorage";
import { StorageKey } from "./StorageKey";
import { createDefaultPreferences } from "../config/preferences";

const DEFAULT_PREFERENCES = createDefaultPreferences("en-US");

const setBrowserLanguage = (uiLanguage: string): void => {
  (chrome.i18n as { getUILanguage: () => string }).getUILanguage = () => uiLanguage;
};
import { createEmptyDailyRecord } from "../session/aggregator";

const day = (date: string, tabId: number) => ({
  ...createEmptyDailyRecord(date),
  visits: [
    {
      ...createEmptyDailyRecord(date),
      tabId,
      url: "https://example.com/",
      domain: "example.com",
      meta: { date: 0, observedFrom: 0 },
      metrics: createEmptyDailyRecord(date).totalMetrics,
      carbon: createEmptyDailyRecord(date).totalCarbon,
    },
  ],
});

const readRaw = (keys: string[] | null): Promise<Record<string, unknown>> =>
  new Promise((resolve) => chrome.storage.local.get(keys, (items) => resolve(items)));

describe("daily records", () => {
  it("finds no day before anything was written", async () => {
    // Act & Assert
    expect(await ChromeStorage.readDay("2026-02-23")).toEqual({ found: false });
    expect(await ChromeStorage.readAllDays()).toEqual({});
  });

  it("stores each day under its own key", async () => {
    // Act
    await ChromeStorage.writeDay(day("2026-02-23", 1));
    await ChromeStorage.writeDay(day("2026-02-24", 2));

    // Assert — writing one day never carries the others
    expect(Object.keys(await readRaw(null)).sort()).toEqual(["day:2026-02-23", "day:2026-02-24"]);
    expect(await ChromeStorage.readDay("2026-02-24")).toEqual({
      found: true,
      record: day("2026-02-24", 2),
    });
  });

  it("lists every stored day by date, leaving preferences out", async () => {
    // Arrange
    await ChromeStorage.writeDay(day("2026-02-23", 1));
    await ChromeStorage.setPreferences(DEFAULT_PREFERENCES);

    // Act & Assert
    expect(await ChromeStorage.readAllDays()).toEqual({ "2026-02-23": day("2026-02-23", 1) });
  });

  it("removes the days it is given and nothing else", async () => {
    // Arrange
    await ChromeStorage.writeDay(day("2026-02-23", 1));
    await ChromeStorage.writeDay(day("2026-02-24", 2));

    // Act
    await ChromeStorage.removeDays(["2026-02-23"]);

    // Assert
    expect(Object.keys(await ChromeStorage.readAllDays())).toEqual(["2026-02-24"]);
  });
});

describe("migrating the legacy single key", () => {
  it("splits every day of `sessions` under its own key, then drops `sessions`", async () => {
    // Arrange — what v2.0 left on disk
    await new Promise<void>((resolve) =>
      chrome.storage.local.set(
        {
          [StorageKey.SESSIONS]: {
            "2026-02-23": day("2026-02-23", 1),
            "2026-02-24": day("2026-02-24", 2),
          },
        },
        resolve,
      ),
    );

    // Act
    await ChromeStorage.migrateLegacyStore();

    // Assert
    expect(await readRaw([StorageKey.SESSIONS])).toEqual({});
    expect(await ChromeStorage.readAllDays()).toEqual({
      "2026-02-23": day("2026-02-23", 1),
      "2026-02-24": day("2026-02-24", 2),
    });
  });

  it("keeps a day already stored under its key over the legacy copy", async () => {
    // Arrange — a migration interrupted after its write, then visits recorded since
    await ChromeStorage.writeDay(day("2026-02-24", 99));
    await new Promise<void>((resolve) =>
      chrome.storage.local.set(
        { [StorageKey.SESSIONS]: { "2026-02-24": day("2026-02-24", 2) } },
        resolve,
      ),
    );

    // Act
    await ChromeStorage.migrateLegacyStore();

    // Assert
    expect(await ChromeStorage.readDay("2026-02-24")).toEqual({
      found: true,
      record: day("2026-02-24", 99),
    });
  });

  it("does nothing on a store already migrated", async () => {
    // Arrange
    await ChromeStorage.writeDay(day("2026-02-23", 1));

    // Act
    await ChromeStorage.migrateLegacyStore();

    // Assert
    expect(await ChromeStorage.readAllDays()).toEqual({ "2026-02-23": day("2026-02-23", 1) });
  });
});

describe("preferences", () => {
  it("falls back to the defaults when nothing was stored", async () => {
    // Act & Assert
    expect(await ChromeStorage.getPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it("round-trips a saved preference", async () => {
    // Arrange
    const preferences = { ...DEFAULT_PREFERENCES, language: "fr" as const };

    // Act
    await ChromeStorage.setPreferences(preferences);

    // Assert
    expect(await ChromeStorage.getPreferences()).toEqual(preferences);
  });

  it("fills a field absent from an older stored shape", async () => {
    // Arrange — a preferences object written before `language` existed
    await ChromeStorage.setPreferences({ retentionDays: 7 } as never);

    // Act
    const preferences = await ChromeStorage.getPreferences();

    // Assert
    expect(preferences.retentionDays).toBe(7);
    expect(preferences.language).toBe(DEFAULT_PREFERENCES.language);
  });

  it("starts in the browser's language while nothing was saved", async () => {
    // Arrange
    setBrowserLanguage("fr-FR");

    // Act
    const preferences = await ChromeStorage.getPreferences();

    // Assert
    expect(preferences.language).toBe("fr");
    expect(preferences.retentionDays).toBe(7);
  });

  it("never lets the browser override a language the user saved", async () => {
    // Arrange
    await ChromeStorage.setPreferences({ ...DEFAULT_PREFERENCES, language: "en" });
    setBrowserLanguage("fr-FR");

    // Act & Assert
    expect((await ChromeStorage.getPreferences()).language).toBe("en");
  });
});
