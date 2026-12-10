import type { CarbonEstimate } from "../../../carbon/types";
import type { PageVisit } from "../../../session/types";
import type { DomainData } from "./types";

/** Each source's share of the day's total, or nothing when nothing was measured. */
export type CarbonBreakdown =
  | { measured: true; network: number; device: number; screen: number }
  | { measured: false };

/**
 * Where the total comes from. `totalCo2` is exactly the sum of the three
 * sources (see `sumCarbonEstimates`), so the shares add up to one. O(1).
 */
export function computeCarbonBreakdown(estimate: CarbonEstimate): CarbonBreakdown {
  if (estimate.totalCo2 <= 0) return { measured: false };
  return {
    measured: true,
    network: estimate.networkCo2 / estimate.totalCo2,
    device: estimate.deviceCo2 / estimate.totalCo2,
    screen: estimate.screenCo2 / estimate.totalCo2,
  };
}

export type HeaviestVisit = { found: true; visit: PageVisit } | { found: false };

/** The visit that cost the most CO₂. O(n), n = visits. */
export function findHeaviestVisit(visits: readonly PageVisit[]): HeaviestVisit {
  if (visits.length === 0) return { found: false };
  const visit = visits.reduce((heaviest, each) =>
    each.carbon.totalCo2 > heaviest.carbon.totalCo2 ? each : heaviest,
  );
  return { found: true, visit };
}

export type Duration = { hours: number; minutes: number };

/** To the nearest minute, carried into the hour so 59.6 minutes reads 1 h 0, not 0 h 60. O(1). */
export function splitDuration(seconds: number): Duration {
  const totalMinutes = Math.round(seconds / 60);
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}

export type DomainSlices = { top: DomainData[]; othersCo2: number };

/**
 * The heaviest `count` domains, and what every other domain weighs together:
 * without the remainder the doughnut's slices fell short of the day's total.
 *
 * O(n log n), n = domains.
 */
export function groupDomainSlices(domains: readonly DomainData[], count: number): DomainSlices {
  const ranked = domains
    .filter((domain) => Number.isFinite(domain.totalCo2))
    .sort((a, b) => b.totalCo2 - a.totalCo2);
  const othersCo2 = ranked.slice(count).reduce((sum, domain) => sum + domain.totalCo2, 0);
  return { top: ranked.slice(0, count), othersCo2 };
}
