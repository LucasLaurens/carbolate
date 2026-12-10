import { bench, describe } from "vitest";
import CarbonCalculator from "../carbon/CarbonCalculator";
import { MetricsIntake } from "../intake/MetricsIntake";
import type { PageObservation } from "../intake/MetricsIntake";
import { createMetricsStore } from "../session/store";
import type { DailyRecordsStore, MetricsStore } from "../session/types";
import { getTranslations } from "../i18n";
import { VisitAccumulator } from "../content/VisitAccumulator";
import { applyDayChanges } from "../storage/dayChanges";
import { toDayKey } from "../storage/StorageKey";
import { refreshBadge } from "./badge";
import type { BadgeSurface } from "./badge";
import { FixedClock } from "../../test/fakes/FixedClock";
import { InMemoryDailyRecordsStorage } from "../../test/fakes/InMemoryDailyRecordsStorage";
import { SerializingDailyRecordsStorage } from "../../test/fakes/SerializingDailyRecordsStorage";

/**
 * The background's hot path, as `background/index.ts` runs it for every
 * `page_metrics` message: record the visit, then repaint the badge. And the
 * panel's answer to the write that follows: apply the day storage.onChanged carries.
 *
 * Baseline for #62. Run with `npm run bench`; docs/performance.md keeps the
 * figures and the protocol.
 */

const TODAY = "2026-12-10";
const DAY_MS = 86_400_000;

type Scenario = { name: string; days: number; visitsPerDay: number };

const SCENARIOS: readonly Scenario[] = [
  // The reporter's own week: 28 page loads a day, seven days kept.
  { name: "7 days x 30 visits", days: 7, visitsPerDay: 30 },
  { name: "30 days x 200 visits", days: 30, visitsPerDay: 200 },
  { name: "365 days x 50 visits", days: 365, visitsPerDay: 50 },
];

const silentBadge: BadgeSurface = {
  setText: () => {},
  setBackgroundColor: () => {},
  setTitle: () => {},
};
const translations = getTranslations("en");

const observe = (tabId: number, visibleDurationMs: number): PageObservation => {
  const timeOrigin = new Date(`${TODAY}T09:00:00`).getTime() + tabId * 60_000;
  return {
    tabId,
    url: `https://site-${tabId % 40}.example.com/page/${tabId}`,
    timeOrigin,
    observedFrom: timeOrigin + 500,
    measurement: {
      requests: 220,
      transferredBytes: 1_300_000,
      loadDurationMs: 2_100,
      cachedBytes: 2_400_000,
      thirdPartyRequests: 60,
      visibleDurationMs,
    },
  };
};

/** Today's visits through the real intake, then copied back over the past days. */
async function buildStore(scenario: Scenario): Promise<DailyRecordsStore> {
  const scratch = new InMemoryDailyRecordsStorage();
  const scratchStore = createMetricsStore(scratch, new FixedClock(TODAY));
  const intake = new MetricsIntake(scratchStore, new CarbonCalculator());
  for (let tab = 0; tab < scenario.visitsPerDay; tab++) await intake.record(observe(tab, 30_000));

  const today = await scratchStore.getDailyRecord();
  const todayMs = new Date(`${TODAY}T12:00:00`).getTime();
  return Object.fromEntries(
    Array.from({ length: scenario.days }, (_, offset) => {
      const date = new Date(todayMs - offset * DAY_MS).toLocaleDateString("sv");
      return [date, { ...today, date }];
    }),
  );
}

type Harness = {
  storage: SerializingDailyRecordsStorage;
  store: MetricsStore;
  flush: () => Promise<void>;
  refreshPanel: () => Promise<void>;
};

async function createHarness(scenario: Scenario): Promise<Harness> {
  const storage = new SerializingDailyRecordsStorage();
  storage.seed(await buildStore(scenario));
  const store = createMetricsStore(storage, new FixedClock(TODAY));
  const intake = new MetricsIntake(store, new CarbonCalculator());
  let visibleMs = 30_000;
  // The panel reads every day once, at open; each write then reaches it through storage.onChanged.
  let panelDays = await store.getAllDays();
  const writtenToday = panelDays.find((record) => record.date === TODAY)!;

  return {
    storage,
    store,
    // A living visit already stored reports again, five seconds longer.
    flush: async () => {
      visibleMs += 5_000;
      await intake.record(observe(0, visibleMs));
      await refreshBadge(store, silentBadge, translations);
    },
    refreshPanel: async () => {
      panelDays = applyDayChanges(panelDays, { [toDayKey(TODAY)]: { newValue: writtenToday } });
    },
  };
}

const harnesses = new Map<string, Harness>();
for (const scenario of SCENARIOS) harnesses.set(scenario.name, await createHarness(scenario));

/** One flush and one panel refresh, counted: what each costs in storage traffic. */
const report = [];
for (const scenario of SCENARIOS) {
  const harness = harnesses.get(scenario.name)!;
  harness.storage.resetTraffic();
  await harness.flush();
  const flush = harness.storage.readTraffic();
  harness.storage.resetTraffic();
  await harness.refreshPanel();
  const panel = harness.storage.readTraffic();
  report.push({
    scenario: scenario.name,
    "stored KB": Math.round(harness.storage.readStoredBytes() / 1024),
    "flush reads": flush.reads,
    "flush writes": flush.writes,
    "flush KB read": Math.round(flush.bytesRead / 1024),
    "flush KB written": Math.round(flush.bytesWritten / 1024),
    "panel reads": panel.reads,
    "panel KB read": Math.round(panel.bytesRead / 1024),
  });
}
console.table(report);

/**
 * How many of those flushes reach the background: fifteen tabs over ten minutes,
 * one visible, ten hidden and idle, four hidden and polling every heartbeat.
 * Before #63 every tab sent at every five-second tick, whatever had changed.
 */
const HEARTBEAT_MS = 5_000;
const MINUTES = 10;
const tabs = [
  ...Array.from({ length: 1 }, () => ({ kind: "visible", polls: false, visible: true })),
  ...Array.from({ length: 10 }, () => ({ kind: "hidden idle", polls: false, visible: false })),
  ...Array.from({ length: 4 }, () => ({ kind: "hidden polling", polls: true, visible: false })),
];
const sentPerKind = new Map<string, number>();
for (const tab of tabs) {
  const accumulator = new VisitAccumulator(tab.visible, 0);
  accumulator.addResource({ transferSize: 50_000, thirdParty: false });
  accumulator.recordNavigation({ duration: 1_000 });
  let sent = accumulator.takeReport(0).due ? 1 : 0;
  for (let at = HEARTBEAT_MS; at <= MINUTES * 60_000; at += HEARTBEAT_MS) {
    if (tab.polls) accumulator.addResource({ transferSize: 800, thirdParty: true });
    if (accumulator.takeHeartbeatReport(at).due) sent++;
  }
  sentPerKind.set(tab.kind, (sentPerKind.get(tab.kind) ?? 0) + sent);
}
const ticksPerTab = (MINUTES * 60_000) / HEARTBEAT_MS;
console.table(
  [...sentPerKind].map(([kind, sent]) => {
    const count = tabs.filter((tab) => tab.kind === kind).length;
    return {
      tabs: `${count} ${kind}`,
      "messages/min before": (count * ticksPerTab) / MINUTES,
      "messages/min after": Math.round((sent / MINUTES) * 10) / 10,
    };
  }),
);

for (const scenario of SCENARIOS) {
  const harness = harnesses.get(scenario.name)!;
  describe(scenario.name, () => {
    bench("background: record a flush + repaint the badge", harness.flush, { time: 1_000 });
    bench("panel: apply a write from storage.onChanged", harness.refreshPanel, { time: 1_000 });
  });
}
