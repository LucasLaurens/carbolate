import type { PreferencesStorage } from "../../src/storage/types";
import type { Preferences } from "../../src/config/types";

/** A real preferences storage that keeps its one object in a variable. */
export class InMemoryPreferencesStorage implements PreferencesStorage {
  constructor(private preferences: Preferences) {}

  getPreferences(): Promise<Preferences> {
    return Promise.resolve(this.preferences);
  }

  setPreferences(preferences: Preferences): Promise<void> {
    this.preferences = preferences;
    return Promise.resolve();
  }
}
