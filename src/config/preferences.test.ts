import { describe, it, expect } from "vitest";
import { createDefaultPreferences, resolveDefaultLanguage } from "./preferences";

describe("resolveDefaultLanguage", () => {
  it.each(["fr", "fr-FR", "fr-CA", "FR-be"])("speaks French to a %s browser", (uiLanguage) => {
    // Act & Assert
    expect(resolveDefaultLanguage(uiLanguage)).toBe("fr");
  });

  it.each(["en-US", "en", "de", "es-ES", ""])(
    "falls back to English for %j, the only other language shipped",
    (uiLanguage) => {
      // Act & Assert
      expect(resolveDefaultLanguage(uiLanguage)).toBe("en");
    },
  );
});

describe("createDefaultPreferences", () => {
  it("keeps a week, so a new user sees the history and the day detail", () => {
    // Act
    const defaults = createDefaultPreferences("en-US");

    // Assert — with one day kept, the week chart never appeared
    expect(defaults.retentionDays).toBe(7);
    expect(defaults.autoExportBeforeReset).toBe(false);
  });

  it("starts in the browser's language", () => {
    // Act & Assert
    expect(createDefaultPreferences("fr-FR").language).toBe("fr");
    expect(createDefaultPreferences("en-GB").language).toBe("en");
  });
});
