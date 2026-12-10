import { beforeEach } from "vitest";

/**
 * Minimal `chrome.storage.local` backing, for the tests that exercise the real
 * `ChromeStorage` adapter. Everything above that adapter is constructed with an
 * in-memory storage, so it needs no global at all — and no reset hook.
 */
let store: Record<string, unknown> = {};

beforeEach(() => {
  store = {};
  // A test may switch the browser language; every other one starts in American English.
  (globalThis as unknown as { chrome: { i18n: unknown } }).chrome.i18n = {
    getUILanguage: () => "en-US",
  };
});

(globalThis as unknown as { chrome: unknown }).chrome = {
  runtime: { lastError: undefined },
  i18n: { getUILanguage: () => "en-US" },
  storage: {
    local: {
      // `null` reads every key, as the real API does.
      get: (keys: string[] | null, callback: (result: Record<string, unknown>) => void) => {
        const result: Record<string, unknown> = {};
        (keys ?? Object.keys(store)).forEach((key) => {
          if (store[key] !== undefined) result[key] = store[key];
        });
        callback(result);
      },
      set: (items: Record<string, unknown>, callback: () => void) => {
        Object.assign(store, items);
        callback();
      },
      remove: (keys: string[], callback: () => void) => {
        keys.forEach((key) => delete store[key]);
        callback();
      },
    },
  },
};
