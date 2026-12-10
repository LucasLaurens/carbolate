import type { DailyRecord } from "../../../session/types";
import type { Language, Translations } from "../../../i18n/types";
import type { SobrietyColor } from "../../../carbon/sobriety";
import { buildWeekBars } from "./weekBars";
import type { WeekBar } from "./weekBars";
import { computeWeeklyChange } from "./weeklyChange";
import { formatCo2 } from "./utils";

/**
 * Written out rather than built from the colour name: Tailwind compiles the
 * stylesheet from the class names it can **read** in the sources, so a class
 * assembled at runtime has no rule behind it and paints nothing.
 */
const BAR_CLASS: Record<SobrietyColor, string> = {
  green: "bg-green-500",
  yellow: "bg-yellow-500",
  orange: "bg-orange-500",
  red: "bg-red-500",
};

/**
 * The only box a bar's percentage refers to. The value above the bar and the day
 * under it sit outside, so no label can eat into a bar's height: in #60 the
 * column held all three, flexbox shrank every bar taller than the room left by
 * the labels, and 69, 74 and 95 g were drawn the same height.
 */
export const TRACK_HEIGHT_PX = 56;

const VALUE_GAP_PX = 4;

/**
 * Today is still counting. Stripes say "so far" without a second colour, which
 * in this panel would read as a sobriety grade.
 */
const IN_PROGRESS_STYLE = {
  backgroundImage:
    "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.4) 0 3px, transparent 3px 6px)",
};

/** O(1). Pixels, not a CSS percentage: the height no longer depends on what else sits in the column. */
const computeBarHeightPx = (heightPercent: number): number =>
  Math.round((heightPercent / 100) * TRACK_HEIGHT_PX);

function describeBar(bar: WeekBar, t: Translations): string {
  if (!bar.measured) return t.history.noMeasure(bar.date);
  const grams = formatCo2(bar.totalCo2);
  return bar.isToday
    ? t.history.todayTooltip(bar.date, grams)
    : t.history.barTooltip(bar.date, grams);
}

type Props = { days: readonly DailyRecord[]; today: Date; language: Language; t: Translations };

/**
 * The week as seven bars, one per day, under the domain chart.
 *
 * A day with no measurement draws **no bar** and greys its label instead of
 * showing a zero: at this size a zero-height bar and a sober day look alike, and
 * only one of them is a fact. See docs/decisions/2026-09-15-graphique-hebdomadaire.md
 */
/**
 * One colour per state, never two classes of the same property: Tailwind emits
 * utilities in palette order, so `text-stone-400 text-stone-300` on one element
 * paints the 400 and the greyed-out day never looks greyed out.
 */
function labelClass(bar: { isToday: boolean; measured: boolean }): string {
  if (bar.isToday) return "font-bold text-stone-800";
  return bar.measured ? "text-stone-500" : "text-stone-400";
}

/**
 * Under the bars, in the same card: one more box would cost a border and 12px of
 * a 320px panel for a single line. Neutral by decision — the arrow carries the
 * direction, and the day's sobriety colour stays the panel's only verdict.
 */
function WeeklyChangeRow({ days, today, t }: Omit<Props, "language">) {
  const change = computeWeeklyChange(days, today);
  if (!change.comparable) return null;

  const percent = Math.round(change.ratio * 100);
  const arrow = percent > 0 ? "▲" : percent < 0 ? "▼" : "=";

  return (
    <div className="flex items-baseline justify-center gap-1.5 mt-3 pt-3 border-t border-stone-100">
      <span aria-hidden="true" className="text-xs font-semibold text-stone-600">
        {arrow}
      </span>
      <span className="text-[11px] text-stone-600">{t.history.versusPreviousWeek(percent)}</span>
    </div>
  );
}

export function WeekChart({ days, today, language, t }: Props) {
  const bars = buildWeekBars(days, today, language);

  return (
    <div className="bg-white border border-stone-200 rounded-xl p-4">
      <h2 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest mb-3">
        {t.history.title}
      </h2>
      <div className="flex justify-between gap-1">
        {bars.map((bar) => {
          const name = describeBar(bar, t);
          return (
            <div
              key={bar.date}
              role="img"
              aria-label={name}
              title={name}
              className="flex-1 min-w-0 flex flex-col items-center gap-1"
            >
              {/* The top padding is the room the tallest bar's value needs. */}
              <div className="w-full pt-3.5">
                <div className="relative w-full" style={{ height: TRACK_HEIGHT_PX }}>
                  {bar.measured && (
                    <>
                      <span
                        className="absolute inset-x-0 text-center text-[10px] font-semibold text-stone-600 leading-none tabular-nums"
                        style={{ bottom: computeBarHeightPx(bar.heightPercent) + VALUE_GAP_PX }}
                      >
                        {formatCo2(bar.totalCo2)}
                      </span>
                      <div
                        className={`absolute inset-x-0 bottom-0 rounded-t ${BAR_CLASS[bar.color]} ${
                          bar.isToday ? "outline-2 outline-offset-1 outline-stone-800" : ""
                        }`}
                        style={{
                          height: `${computeBarHeightPx(bar.heightPercent)}px`,
                          ...(bar.isToday ? IN_PROGRESS_STYLE : {}),
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
              <span className={`text-[10px] leading-none ${labelClass(bar)}`}>{bar.label}</span>
            </div>
          );
        })}
      </div>
      <WeeklyChangeRow days={days} today={today} t={t} />
    </div>
  );
}
