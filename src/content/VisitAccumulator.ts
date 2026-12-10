import type { NavigationTiming, PageMeasurement, ResourceTiming } from "../performance/PageMetrics";
import {
  addResourceTiming,
  createEmptyMeasurement,
  withLoadDuration,
} from "../performance/PageMetrics";

/**
 * How often a **hidden** page that keeps fetching may report. A visible page
 * reports at every heartbeat, its screen time grows; a hidden one is usually
 * idle, and when it is not (a mail client polling, a feed) a minute is plenty
 * for figures nobody is looking at. The final report at `pagehide` carries the
 * rest.
 */
export const HIDDEN_REPORT_INTERVAL_MS = 60_000;

/** What a flush sends, or nothing: a report identical to the last one would only wake the background. */
export type VisitReport = { due: true; measurement: PageMeasurement } | { due: false };

/**
 * What one page visit has measured so far, kept in the page itself.
 *
 * It lives here rather than in the background because the background is a
 * service worker Chromium kills after 30 seconds of inactivity: a timer or a
 * running total held there is lost at a moment nobody chooses. This object lives
 * exactly as long as the thing it measures.
 *
 * No DOM, no globals — the wiring in `content/index.ts` turns browser events
 * into calls on it, and every rule below is assertable without a browser.
 * See docs/decisions/2026-09-15-enregistrement-vivant.md
 */
export class VisitAccumulator {
  private measurement: PageMeasurement = createEmptyMeasurement();
  private accumulatedVisibleMs = 0;
  private visible: boolean;
  private lastVisibilityChangeMs: number;
  /** Something other than visible time changed since the last report. */
  private changedSinceReport = false;
  private lastReportMs: number;

  constructor(startedVisible: boolean, startedAtMs: number) {
    this.visible = startedVisible;
    this.lastVisibilityChangeMs = startedAtMs;
    this.lastReportMs = startedAtMs;
  }

  /** O(1) — one entry, folded the moment it exists. */
  addResource(timing: ResourceTiming): void {
    this.measurement = addResourceTiming(this.measurement, timing);
    this.changedSinceReport = true;
  }

  recordNavigation(navigation: NavigationTiming | undefined): void {
    this.measurement = withLoadDuration(this.measurement, navigation);
    this.changedSinceReport = true;
  }

  /**
   * Repeated calls in the same state are ignored: `visibilitychange` fires on
   * both edges and `pageshow` can arrive on a tab that never went away, so a
   * second "visible" must not restart a window that is already open.
   */
  markVisible(atMs: number): void {
    if (this.visible) return;
    this.visible = true;
    this.lastVisibilityChangeMs = atMs;
  }

  markHidden(atMs: number): void {
    if (!this.visible) return;
    this.accumulatedVisibleMs += atMs - this.lastVisibilityChangeMs;
    this.visible = false;
    this.lastVisibilityChangeMs = atMs;
    this.changedSinceReport = true;
  }

  /**
   * For the events that must not wait — load, hidden, pagehide: the totals if
   * anything changed since the last report, nothing otherwise. Totals are
   * cumulative, so a skipped report loses nothing: the next one carries it.
   *
   * O(1) time and space.
   */
  takeReport(atMs: number): VisitReport {
    const visibleTimeGrew = this.visible && atMs > this.lastReportMs;
    if (!this.changedSinceReport && !visibleTimeGrew) return { due: false };

    this.changedSinceReport = false;
    this.lastReportMs = atMs;
    return { due: true, measurement: this.readMeasurement(atMs) };
  }

  /** For the periodic heartbeat: as `takeReport`, held to one a minute while hidden. O(1). */
  takeHeartbeatReport(atMs: number): VisitReport {
    if (!this.visible && atMs - this.lastReportMs < HIDDEN_REPORT_INTERVAL_MS) {
      return { due: false };
    }
    return this.takeReport(atMs);
  }

  /**
   * The cumulative totals, including the window still open. Reading closes
   * nothing: the next read of a visible page reports a longer time, which is
   * what makes a flush safe to repeat.
   *
   * O(1) time and space.
   */
  readMeasurement(atMs: number): PageMeasurement {
    const openWindowMs = this.visible ? atMs - this.lastVisibilityChangeMs : 0;
    return { ...this.measurement, visibleDurationMs: this.accumulatedVisibleMs + openWindowMs };
  }
}
