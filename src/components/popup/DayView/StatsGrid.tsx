import {
  COLOR_CLASSES,
  SOBRIETY_FILL_CLASS,
  getCarbonLevel,
  getCarbonEquivalence,
  getWorldComparisonLabel,
} from "./utils";
import type { StatColor } from "./types";
import type { CarbonEstimate } from "../../../carbon/types";
import type { Metrics, PageVisit } from "../../../session/types";
import { computeCarbonBreakdown, findHeaviestVisit, splitDuration } from "./dayDetails";
import type { Language, Translations } from "../../../i18n/types";
import {
  formatCo2,
  formatInteger,
  formatOneDecimal,
  formatPercent,
  joinUnit,
} from "../../../i18n/format";
import { SOBRIETY_BANDS, SOBRIETY_COLOR } from "../../../carbon/sobriety";
import type { SobrietyLevel } from "../../../carbon/sobriety";
import { DAILY_BROWSING_REFERENCE_G_CO2 } from "../../../carbon/constants";

const LEVELS: readonly SobrietyLevel[] = [...SOBRIETY_BANDS.map(({ level }) => level), "excessive"];

/**
 * The four grades under the badge, the day's one lit: a grade alone said neither
 * how far the next one was nor that there were four. Thresholds in the label,
 * for the screen reader and the hover title. O(1): four grades.
 */
function SobrietyScale({
  level,
  language,
  t,
}: {
  level: SobrietyLevel;
  language: Language;
  t: Translations;
}) {
  const grams = (value: number): string => joinUnit(formatInteger(value, language), "g");
  const last = SOBRIETY_BANDS[SOBRIETY_BANDS.length - 1];
  const thresholds = [
    ...SOBRIETY_BANDS.map(({ upTo, level: band }) => `${t.sobrietyLevels[band]} < ${grams(upTo)}`),
    `${t.sobrietyLevels.excessive} ≥ ${grams(last.upTo)}`,
  ].join(" · ");
  const label = t.stats.sobrietyScale(LEVELS.indexOf(level) + 1, LEVELS.length, thresholds);

  return (
    <div role="img" aria-label={label} title={label} className="flex justify-center gap-1 mb-3">
      {LEVELS.map((each) => (
        <span
          key={each}
          className={`h-1 w-5 rounded-full ${SOBRIETY_FILL_CLASS[SOBRIETY_COLOR[each]]} ${
            each === level ? "" : "opacity-25"
          }`}
        />
      ))}
    </div>
  );
}

type StatCardProps = {
  value: string;
  label: string;
  note?: string;
  color: StatColor;
  badge?: { emoji: string; name: string };
  sub?: string;
  sub2?: string;
  /** What `sub2` is measured against, read out and shown on hover. */
  sub2Detail: string;
  scale: React.ReactNode;
  breakdown: React.ReactNode;
};

function StatCard({
  value,
  label,
  note,
  color,
  badge,
  sub,
  sub2,
  sub2Detail,
  scale,
  breakdown,
}: StatCardProps) {
  const cls = COLOR_CLASSES[color];
  return (
    <div className={`${cls.bg} border ${cls.border} rounded-xl px-4 pt-4 pb-3.5 text-center`}>
      {badge && (
        <div className="flex items-center justify-center gap-1.5 mb-3">
          <span aria-hidden="true" className="text-sm leading-none">
            {badge.emoji}
          </span>
          <span
            className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider ${cls.badge}`}
          >
            {badge.name}
          </span>
        </div>
      )}
      {scale}
      <div
        className={`text-[2.75rem] font-bold tracking-tight leading-none tabular-nums ${cls.value}`}
      >
        {value}
      </div>
      <div className={`text-[10px] font-semibold uppercase tracking-widest mt-2 ${cls.label}`}>
        {label}
      </div>
      {breakdown}
      {note && <div className="text-[10px] text-stone-500 mt-1.5">{note}</div>}
      {sub && <div className={`text-xs mt-3 font-medium ${cls.label}`}>{sub}</div>}
      {sub2 && (
        <div className="text-[11px] mt-1 text-stone-600" title={sub2Detail}>
          {sub2}
          <span className="sr-only">{` (${sub2Detail})`}</span>
        </div>
      )}
    </div>
  );
}

/** Neutral, lightest last: a sobriety colour here would read as a grade on one source. */
const BREAKDOWN_FILL = { network: "bg-stone-600", device: "bg-stone-400", screen: "bg-stone-300" };

/**
 * Where the total comes from, under the figure: network, device and screen, the
 * three sources it is the exact sum of. The legend reads left to right like the
 * bar, and doubles as its accessible name.
 */
function CarbonBreakdownBar({
  totalCarbon,
  language,
  t,
}: {
  totalCarbon: CarbonEstimate;
  language: Language;
  t: Translations;
}) {
  const breakdown = computeCarbonBreakdown(totalCarbon);
  if (!breakdown.measured) return null;

  const parts = (["network", "device", "screen"] as const).map((source) => ({
    source,
    share: breakdown[source],
  }));
  const legend = parts
    .map(({ source, share }) => `${t.breakdown[source]} ${formatPercent(share, language)}`)
    .join(" · ");

  return (
    <div className="mt-2.5">
      <div
        role="img"
        aria-label={legend}
        className="mx-auto flex h-1.5 w-40 overflow-hidden rounded-full"
      >
        {parts.map(({ source, share }) => (
          <span
            key={source}
            className={BREAKDOWN_FILL[source]}
            style={{ width: `${share * 100}%` }}
          />
        ))}
      </div>
      <div aria-hidden="true" className="text-[10px] text-stone-600 mt-1 tabular-nums">
        {legend}
      </div>
    </div>
  );
}

/**
 * Screen time and the heaviest page: both already stored, neither shown before.
 * The page is the stored URL, which never carries a query string.
 */
function DayDetailsCard({
  visits,
  visibleDurationSec,
  language,
  t,
}: {
  visits: readonly PageVisit[];
  visibleDurationSec: number;
  language: Language;
  t: Translations;
}) {
  const heaviest = findHeaviestVisit(visits);
  if (visibleDurationSec <= 0 && !heaviest.found) return null;

  const { hours, minutes } = splitDuration(visibleDurationSec);

  return (
    <div className="flex flex-col gap-1.5 bg-white border border-stone-200 rounded-xl px-4 py-2.5 text-[11px] text-stone-500">
      {visibleDurationSec > 0 && (
        <p className="text-center">
          <strong className="font-bold text-stone-700 tabular-nums">
            {t.details.duration(hours, minutes)}
          </strong>
          {` ${t.details.screenTime}`}
        </p>
      )}
      {heaviest.found && (
        <p className="flex items-baseline gap-1.5 min-w-0">
          <span className="shrink-0">{t.details.heaviestPage}</span>
          <span className="truncate font-medium text-stone-700" title={heaviest.visit.url}>
            {heaviest.visit.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
          </span>
          <span className="shrink-0 ml-auto tabular-nums">
            {joinUnit(formatCo2(heaviest.visit.carbon.totalCo2, language), "g")}
          </span>
        </p>
      )}
    </div>
  );
}

type MetricsStripProps = {
  loadCount: number;
  totalMetrics: Metrics;
  language: Language;
  t: Translations;
};

function MetricsStrip({ loadCount, totalMetrics, language, t }: MetricsStripProps) {
  const items = [
    { value: formatInteger(loadCount, language), label: t.stats.pageLoads },
    { value: formatInteger(totalMetrics.requestCount, language), label: t.stats.requests },
    {
      value: joinUnit(
        formatOneDecimal(totalMetrics.totalResourceSize, language),
        t.units.megabytes,
      ),
      label: t.stats.data,
    },
  ];

  return (
    <div className="flex bg-white border border-stone-200 rounded-xl overflow-hidden">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={`flex-1 py-3 text-center min-w-0 ${i > 0 ? "border-l border-stone-200" : ""}`}
        >
          <div className="text-lg font-bold text-stone-800 leading-tight tabular-nums">
            {item.value}
          </div>
          <div className="text-[10px] text-stone-500 mt-0.5 px-1 leading-tight">{item.label}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * Shown only when the cache actually spared something. It is deliberately styled
 * apart from the footprint: it is what browsing *would* have cost, never a
 * deduction from what it did cost.
 */
function AvoidedRow({
  avoidedCo2,
  language,
  t,
}: {
  avoidedCo2: number;
  language: Language;
  t: Translations;
}) {
  if (avoidedCo2 === 0) return null;

  return (
    <div
      title={t.stats.avoidedHint}
      className="flex items-baseline justify-center gap-1.5 bg-white border border-stone-200 rounded-xl py-2.5"
    >
      <span className="text-sm font-bold text-green-700 tabular-nums">
        {joinUnit(formatCo2(avoidedCo2, language), "g")}
      </span>
      <span className="text-[10px] text-stone-500">
        {t.stats.avoided}
        <span className="sr-only">{`. ${t.stats.avoidedHint}.`}</span>
      </span>
    </div>
  );
}

/**
 * Shown only when the day actually met a third party. A count of **requests**:
 * a cross-origin resource whose server omits `Timing-Allow-Origin` reports zero
 * bytes, and only about a quarter of third-party requests send that header — a
 * byte share would quietly flatter the most closed trackers.
 * See docs/decisions/2026-09-15-poids-tiers.md
 */
function ThirdPartyRow({
  totalMetrics,
  language,
  t,
}: {
  totalMetrics: Metrics;
  language: Language;
  t: Translations;
}) {
  if (totalMetrics.thirdPartyRequests === 0) return null;

  // Rounded up to 1 % rather than down to a 0 % that would deny the requests counted.
  const share = Math.max(totalMetrics.thirdPartyRequests / totalMetrics.requestCount, 0.01);
  const detail = t.stats.thirdPartyDetail(
    formatInteger(totalMetrics.thirdPartyRequests, language),
    formatInteger(totalMetrics.requestCount, language),
  );

  return (
    <div
      title={detail}
      className="flex items-baseline justify-center gap-1.5 bg-white border border-stone-200 rounded-xl py-2.5"
    >
      <span className="text-[11px] text-stone-500">
        <strong className="font-bold text-stone-700 tabular-nums">
          {formatPercent(share, language)}
        </strong>
        {` ${t.stats.thirdPartyShare}`}
        <span className="sr-only">{` (${detail})`}</span>
      </span>
    </div>
  );
}

type StatsGridProps = {
  totalCarbon: CarbonEstimate;
  /** The day's visits, for its heaviest page. */
  visits: readonly PageVisit[];
  /** Under the total: running for today, complete for a past day. */
  note: string;
  totalMetrics: Metrics;
  loadCount: number;
  language: Language;
  t: Translations;
};

export function StatsGrid({
  totalCarbon,
  visits,
  note,
  totalMetrics,
  loadCount,
  language,
  t,
}: StatsGridProps) {
  const level = getCarbonLevel(totalCarbon.totalCo2);

  return (
    <div className="flex flex-col gap-2.5">
      <StatCard
        value={joinUnit(formatCo2(totalCarbon.totalCo2, language), "g")}
        label={t.stats.co2}
        note={note}
        color={level.color}
        badge={{ emoji: level.badge, name: t.sobrietyLevels[level.level] }}
        sub={getCarbonEquivalence(totalCarbon.totalCo2, t.equivalences, language)}
        sub2={getWorldComparisonLabel(totalCarbon.totalCo2, t.worldComparison)}
        sub2Detail={t.stats.worldReference(
          joinUnit(formatInteger(DAILY_BROWSING_REFERENCE_G_CO2, language), "g"),
        )}
        scale={<SobrietyScale level={level.level} language={language} t={t} />}
        breakdown={<CarbonBreakdownBar totalCarbon={totalCarbon} language={language} t={t} />}
      />
      <MetricsStrip loadCount={loadCount} totalMetrics={totalMetrics} language={language} t={t} />
      <ThirdPartyRow totalMetrics={totalMetrics} language={language} t={t} />
      <AvoidedRow avoidedCo2={totalCarbon.avoidedCo2} language={language} t={t} />
      <DayDetailsCard
        visits={visits}
        visibleDurationSec={totalMetrics.visibleDurationSec}
        language={language}
        t={t}
      />
    </div>
  );
}
