import type { DailyRecord } from "../../../session/types";
import type { Language, Translations } from "../../../i18n/types";
import type { SobrietyColor } from "../../../carbon/sobriety";
import { buildWeekBars } from "./weekBars";
import type { WeekBar } from "./weekBars";
import { computeWeeklyChange } from "./weeklyChange";
import { formatCo2, formatShortDate } from "../../../i18n/format";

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

function describeBar(bar: WeekBar, language: Language, t: Translations): string {
  const date = formatShortDate(bar.date, language);
  if (!bar.measured) return t.history.noMeasure(date);
  const grams = formatCo2(bar.totalCo2, language);
  return bar.isToday ? t.history.todayTooltip(date, grams) : t.history.barTooltip(date, grams);
}

type Props = {
  days: readonly DailyRecord[];
  today: Date;
  /** The day the view above shows; its bar is outlined and pressed. */
  selectedDate: string;
  onSelect: (date: string) => void;
  language: Language;
  t: Translations;
};

const COLUMN_CLASS = "flex-1 min-w-0 flex flex-col items-center gap-1";

/**
 * One colour per state, never two classes of the same property: Tailwind emits
 * utilities in palette order, so `text-stone-400 text-stone-300` on one element
 * paints the 400 and the greyed-out day never looks greyed out.
 *
 * Every state clears WCAG AA on white: an empty day is the lightest at 500
 * (≈ 4.8:1; the 400 it used to be measured 2.5:1), a measured day sits a step
 * darker at 600 (≈ 7.7:1), and today is bold 800.
 */
function labelClass(bar: { isToday: boolean; measured: boolean }): string {
  if (bar.isToday) return "font-bold text-stone-800";
  return bar.measured ? "text-stone-600" : "text-stone-500";
}

/**
 * Under the bars, in the same card: one more box would cost a border and 12px of
 * a 320px panel for a single line. Neutral by decision — the arrow carries the
 * direction, and the day's sobriety colour stays the panel's only verdict.
 */
function WeeklyChangeRow({ days, today, t }: Pick<Props, "days" | "today" | "t">) {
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

/** The track, the value above the bar and the weekday under it: the same for a button or an inert day. */
function BarBody({
  bar,
  isSelected,
  language,
}: {
  bar: WeekBar;
  isSelected: boolean;
  language: Language;
}) {
  return (
    <>
      {/* The top padding is the room the tallest bar's value needs. */}
      <div className="w-full pt-3.5">
        <div className="relative w-full" style={{ height: TRACK_HEIGHT_PX }}>
          {bar.measured && (
            <>
              <span
                className="absolute inset-x-0 text-center text-[10px] font-semibold text-stone-600 leading-none tabular-nums"
                style={{ bottom: computeBarHeightPx(bar.heightPercent) + VALUE_GAP_PX }}
              >
                {formatCo2(bar.totalCo2, language)}
              </span>
              <div
                className={`absolute inset-x-0 bottom-0 rounded-t transition-opacity group-hover:opacity-80 motion-reduce:transition-none ${BAR_CLASS[bar.color]} ${
                  isSelected ? "outline-2 outline-offset-1 outline-stone-800" : ""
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
    </>
  );
}

/**
 * The week as seven bars, one per day, under the domain chart. A measured day is
 * a button that shows its record in the view above.
 *
 * A day with no measurement draws **no bar**, greys its label and is not a
 * button: there is no record to show, and a zero-height bar and a sober day look
 * alike while only one of them is a fact.
 * See docs/decisions/2026-09-15-graphique-hebdomadaire.md
 */
export function WeekChart({ days, today, selectedDate, onSelect, language, t }: Props) {
  const bars = buildWeekBars(days, today, language);

  return (
    <div className="bg-white border border-stone-200 rounded-xl p-4">
      <h2 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest mb-3">
        {t.history.title}
      </h2>
      <div className="flex justify-between gap-1">
        {bars.map((bar) => {
          const name = describeBar(bar, language, t);
          const isSelected = bar.date === selectedDate;
          if (!bar.measured) {
            return (
              <div
                key={bar.date}
                role="img"
                aria-label={name}
                title={name}
                className={COLUMN_CLASS}
              >
                <BarBody bar={bar} isSelected={false} language={language} />
              </div>
            );
          }
          return (
            <button
              key={bar.date}
              type="button"
              aria-pressed={isSelected}
              aria-label={name}
              title={name}
              onClick={() => onSelect(bar.date)}
              className={`${COLUMN_CLASS} group cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2`}
            >
              <BarBody bar={bar} isSelected={isSelected} language={language} />
            </button>
          );
        })}
      </div>
      <WeeklyChangeRow days={days} today={today} t={t} />
    </div>
  );
}
