import { describe, it, expect } from "vitest";
import { StorageKey, hasDayChange, toDayKey } from "./StorageKey";

describe("day keys", () => {
  it("files a day under its own prefixed key", () => {
    // Act & Assert
    expect(toDayKey("2026-12-10")).toBe("day:2026-12-10");
  });

  it("tells a change to a stored day from a change to preferences", () => {
    // Act & Assert
    expect(hasDayChange({ [toDayKey("2026-12-10")]: {} })).toBe(true);
    expect(hasDayChange({ [StorageKey.PREFERENCES]: {} })).toBe(false);
  });
});
