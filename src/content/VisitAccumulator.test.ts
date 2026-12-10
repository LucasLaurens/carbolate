import { describe, it, expect } from "vitest";
import { VisitAccumulator } from "./VisitAccumulator";
import type { VisitReport } from "./VisitAccumulator";

const START = 1_771_800_000_000;

describe("VisitAccumulator — what the page measured", () => {
  it("folds every resource it is handed", () => {
    // Arrange
    const accumulator = new VisitAccumulator(true, START);

    // Act
    accumulator.addResource({ transferSize: 1_000, thirdParty: false });
    accumulator.addResource({ transferSize: 0, decodedBodySize: 4_000, thirdParty: false });

    // Assert
    const measurement = accumulator.readMeasurement(START);
    expect(measurement.requests).toBe(2);
    expect(measurement.transferredBytes).toBe(1_000);
    expect(measurement.cachedBytes).toBe(4_000);
  });

  it("keeps counting after the load, which is the whole point", () => {
    // Arrange
    const accumulator = new VisitAccumulator(true, START);
    accumulator.recordNavigation({ duration: 900 });
    accumulator.addResource({ transferSize: 1_000, thirdParty: false });

    // Act — a lazy image, an XHR: bytes that used to be lost
    accumulator.addResource({ transferSize: 500_000, thirdParty: false });

    // Assert
    expect(accumulator.readMeasurement(START).transferredBytes).toBe(501_000);
    expect(accumulator.readMeasurement(START).loadDurationMs).toBe(900);
  });
});

describe("VisitAccumulator — visible time", () => {
  it("counts the window still open, so a flush can be repeated", () => {
    // Arrange
    const accumulator = new VisitAccumulator(true, START);

    // Act & Assert — reading closes nothing
    expect(accumulator.readMeasurement(START + 5_000).visibleDurationMs).toBe(5_000);
    expect(accumulator.readMeasurement(START + 10_000).visibleDurationMs).toBe(10_000);
  });

  it("stops counting while the tab is hidden", () => {
    // Arrange
    const accumulator = new VisitAccumulator(true, START);

    // Act
    accumulator.markHidden(START + 4_000);

    // Assert — an hour in the background adds nothing
    expect(accumulator.readMeasurement(START + 3_604_000).visibleDurationMs).toBe(4_000);
  });

  it("resumes where it left off when the tab comes back", () => {
    // Arrange
    const accumulator = new VisitAccumulator(true, START);
    accumulator.markHidden(START + 4_000);

    // Act — a bfcache restore continues the same visit
    accumulator.markVisible(START + 60_000);

    // Assert
    expect(accumulator.readMeasurement(START + 61_000).visibleDurationMs).toBe(5_000);
  });

  it("reports nothing for a tab loaded in the background and never looked at", () => {
    // Arrange — ctrl-clicked link: the document exists, the panel showed none of it
    const accumulator = new VisitAccumulator(false, START);
    accumulator.addResource({ transferSize: 2_000_000, thirdParty: false });

    // Act & Assert — the network is charged, the screen is not
    const measurement = accumulator.readMeasurement(START + 600_000);
    expect(measurement.visibleDurationMs).toBe(0);
    expect(measurement.transferredBytes).toBe(2_000_000);
  });

  it("ignores a second visible on an already visible page", () => {
    // Arrange
    const accumulator = new VisitAccumulator(true, START);

    // Act — visibilitychange fires on both edges, pageshow can double up
    accumulator.markVisible(START + 9_000);

    // Assert — restarting the open window would erase the time already counted
    expect(accumulator.readMeasurement(START + 10_000).visibleDurationMs).toBe(10_000);
  });

  it("ignores a second hidden on an already hidden page", () => {
    // Arrange
    const accumulator = new VisitAccumulator(true, START);
    accumulator.markHidden(START + 1_000);

    // Act
    accumulator.markHidden(START + 50_000);

    // Assert
    expect(accumulator.readMeasurement(START + 50_000).visibleDurationMs).toBe(1_000);
  });
});

describe("VisitAccumulator — what a flush sends", () => {
  it("reports what changed, then nothing while nothing changes on a hidden page", () => {
    // Arrange
    const accumulator = new VisitAccumulator(false, START);
    accumulator.addResource({ transferSize: 1_000, thirdParty: false });
    accumulator.recordNavigation({ duration: 900 });

    // Act
    const first = accumulator.takeReport(START + 1_000);
    const second = accumulator.takeReport(START + 2_000);

    // Assert
    expect(first.due && first.measurement.transferredBytes).toBe(1_000);
    expect(second.due).toBe(false);
  });

  it("keeps a visible page reporting, since its visible time grows", () => {
    // Arrange
    const accumulator = new VisitAccumulator(true, START);
    accumulator.takeHeartbeatReport(START + 5_000);

    // Act
    const report = accumulator.takeHeartbeatReport(START + 10_000);

    // Assert
    expect(report.due && report.measurement.visibleDurationMs).toBe(10_000);
  });

  it("never wakes the background for an idle hidden tab", () => {
    // Arrange — a tab loaded, reported, then left in the background
    const accumulator = new VisitAccumulator(false, START);
    accumulator.addResource({ transferSize: 1_000, thirdParty: false });
    accumulator.takeReport(START + 1_000);

    // Act — an hour of five-second heartbeats
    const dueTicks = Array.from({ length: 720 }, (_, tick) =>
      accumulator.takeHeartbeatReport(START + 1_000 + (tick + 1) * 5_000),
    ).filter((report) => report.due);

    // Assert
    expect(dueTicks).toHaveLength(0);
  });

  it("holds a busy hidden tab to one heartbeat a minute, carrying everything since", () => {
    // Arrange
    const accumulator = new VisitAccumulator(false, START);
    accumulator.addResource({ transferSize: 1_000, thirdParty: false });
    accumulator.takeReport(START);

    // Act — a polling page fetches every five seconds while hidden
    const reports = Array.from({ length: 12 }, (_, tick) => {
      accumulator.addResource({ transferSize: 100, thirdParty: true });
      return accumulator.takeHeartbeatReport(START + (tick + 1) * 5_000);
    });

    // Assert — nothing before the minute, then every resource in one report
    expect(reports.slice(0, 11).every((report) => !report.due)).toBe(true);
    const last = reports[11];
    expect(last.due && last.measurement.requests).toBe(13);
    expect(last.due && last.measurement.thirdPartyRequests).toBe(12);
  });

  it("reports the visible window it closes when the tab is hidden", () => {
    // Arrange
    const accumulator = new VisitAccumulator(true, START);
    accumulator.takeReport(START + 3_000);

    // Act
    accumulator.markHidden(START + 4_000);
    const report = accumulator.takeReport(START + 4_000);

    // Assert — the last second of screen time is not lost
    expect(report.due && report.measurement.visibleDurationMs).toBe(4_000);
  });
});

describe("VisitAccumulator — nothing lost by skipping reports", () => {
  it("ends a visit on the same totals as reporting at every tick did", () => {
    // Arrange — visible, busy, hidden while polling, back, then closed
    const accumulator = new VisitAccumulator(true, START);
    const reports: VisitReport[] = [];
    let now = START;
    const tick = (resources: number): void => {
      now += 5_000;
      for (let each = 0; each < resources; each++) {
        accumulator.addResource({ transferSize: 2_000, thirdParty: each % 2 === 0 });
      }
      reports.push(accumulator.takeHeartbeatReport(now));
    };
    accumulator.recordNavigation({ duration: 1_200 });
    reports.push(accumulator.takeReport(now));
    Array.from({ length: 6 }).forEach(() => tick(3));
    accumulator.markHidden(now);
    reports.push(accumulator.takeReport(now));
    Array.from({ length: 30 }).forEach(() => tick(1));
    accumulator.markVisible(now);
    Array.from({ length: 4 }).forEach(() => tick(0));

    // Act — pagehide: close the window, report
    accumulator.markHidden(now);
    reports.push(accumulator.takeReport(now));

    // Assert — the last report is what the old every-tick flush sent last
    const sent = reports.filter((report) => report.due);
    const last = sent[sent.length - 1];
    expect(last.due && last.measurement).toEqual(accumulator.readMeasurement(now));
    expect(last.due && last.measurement.requests).toBe(6 * 3 + 30);
    expect(last.due && last.measurement.visibleDurationMs).toBe(10 * 5_000);
    expect(sent.length).toBeLessThan(reports.length);
  });
});
