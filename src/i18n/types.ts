import type { RetentionOption } from "../config/retention";
import type { SobrietyLevel } from "../carbon/sobriety";
import type { WorldComparison } from "../carbon/worldComparison";

export type Language = "en" | "fr";

export type EquivalenceTranslations = {
  emails: (n: number) => string;
  streamingMin: (n: number) => string;
  streamingH: (h: string) => string;
  car: (km: string) => string;
  flight: (km: string) => string;
};

/**
 * One plain label per position — no parameter anywhere, because the comparison no
 * longer produces a number. It used to take a percentage, which is the false
 * precision the ADR removed.
 */
export type WorldComparisonTranslations = Record<WorldComparison, string>;

export type Translations = {
  nav: { today: string; settings: string; privacy: string };
  noData: string;
  stats: {
    co2: string;
    data: string;
    requests: string;
    /**
     * Page **loads**, not pages: three F5 are three stored visits, and calling
     * them "3 pages visited" would be false. The stored unit is a page visit;
     * this statistic counts loads. Two things, two words.
     */
    pageLoads: string;
    /** After the grams the cache spared; never a deduction from the total, so never a minus sign. */
    avoided: string;
    /** One sentence on what "spared" means, for the screen reader and the hover title. */
    avoidedHint: string;
    /** Under a past day's total, in place of the running-total note: that day no longer moves. */
    dayComplete: string;
    /**
     * A share of requests, never of bytes: ~75 % of third-party requests report a
     * size of zero, so a byte share would under-report the most opaque trackers.
     * The wording must not let it read as a share of the CO₂ figure. Follows the
     * percentage, which the panel sets in bold.
     */
    thirdPartyShare: string;
    /** Both counts, formatted, behind the percentage: for the screen reader and the hover title. */
    thirdPartyDetail: (third: string, total: string) => string;
    /** The average the world comparison is a position against, with its source. */
    worldReference: (grams: string) => string;
    /** The four grades as a scale: where the day sits, then every threshold. */
    sobrietyScale: (position: number, count: number, thresholds: string) => string;
    /**
     * Says the figure is a counter, not a closed balance. Without it, a user who
     * reopens the panel and finds a higher number reads a bug — the totals only
     * ever grow until the day rolls over.
     */
    running: string;
  };
  /** The unit after a data size: "MB" and "Mo" are the same thing, spelled per language. */
  units: { megabytes: string };
  chart: {
    title: string;
    sliceTooltip: (domain: string, grams: string) => string;
    /** Every domain past the five drawn, as one slice. */
    others: string;
  };
  /** The day's total split by source, under the figure. */
  breakdown: { network: string; device: string; screen: string };
  /** The card under the cache row: screen time and the heaviest page. */
  details: {
    duration: (hours: number, minutes: number) => string;
    screenTime: string;
    heaviestPage: string;
  };
  /**
   * The seven-day section. `barTooltip` and `noMeasure` name each bar for a
   * screen reader, and double as its hover title: the value drawn above it is
   * 10px of decoration to everything else.
   */
  history: {
    title: string;
    barTooltip: (date: string, grams: string) => string;
    /** Today's bar is a running total, not a finished day: the tooltip says so. */
    todayTooltip: (date: string, grams: string) => string;
    backToToday: string;
    noMeasure: (date: string) => string;
    /**
     * A change, never a grade — a seven-day total cannot wear a sobriety badge,
     * whose thresholds derive from a daily reference. The sign is carried by the
     * text and the arrow, never by a colour: the day's card already spends the
     * panel's one judgement colour.
     */
    versusPreviousWeek: (percent: number) => string;
  };
  /**
   * `exporting` replaces the label while the download is prepared, so a second
   * click has something to read instead of a button that seems to ignore it.
   */
  actions: { export: string; exporting: string; exportFailed: string };
  /**
   * The badge holds four characters, so the unit and the grade in words live
   * only here — and this tooltip is all a screen reader gets of either.
   */
  badge: {
    tooltip: (grams: string, level: string) => string;
    tooltipEmpty: string;
  };
  /** Keyed by the domain's own level names, so no French key hides in an English type. */
  sobrietyLevels: Record<SobrietyLevel, string>;
  equivalences: EquivalenceTranslations;
  worldComparison: WorldComparisonTranslations;
  settings: {
    saved: string;
    language: string;
    /**
     * What the product says about its own figure. Two distinct reasons, because
     * they answer two different objections: `measurement` answers "your number is
     * wrong", `perimeter` answers "your number is low". `allocation` answers a
     * third — "then turning this off would save that" — which the screen share
     * makes reachable for the first time.
     */
    method: {
      summary: string;
      measurement: string;
      perimeter: string;
      allocation: string;
    };
    /**
     * Keyed by the window itself, so a new option cannot ship without its label
     * and no stringly key stands between the two.
     */
    retention: {
      label: string;
      options: Record<RetentionOption, string>;
      /**
       * The only sentence in the product that announces data loss. Two forms,
       * because with the export on the days leave the extension but not the
       * disk — saying "for good" there would be a lie the user hesitates over.
       */
      confirm: (days: number) => string;
      confirmWithExport: (days: number) => string;
    };
    autoExport: {
      label: string;
      hint: string;
    };
  };
};
