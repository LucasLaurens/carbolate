import { useEffect, useRef } from "react";
import { ArcElement, Chart, DoughnutController, Legend, Tooltip } from "chart.js";
import type { DailyRecord } from "../../../session/types";
import type { Language, Translations } from "../../../i18n/types";
import { formatCo2 } from "../../../i18n/format";
import { CHART_COLORS, aggregateDomains } from "./utils";
import { groupDomainSlices } from "./dayDetails";

// What a doughnut with its legend and tooltip needs; `chart.js/auto` registered every chart type.
Chart.register(DoughnutController, ArcElement, Legend, Tooltip);

const TOP_DOMAINS = 5;

/** A doughnut skips a zero slice entirely; the thinnest visible sliver stands in. */
const MIN_SLICE_CO2 = 0.001;

type DomainSlice = { domain: string; totalCo2: number };

/** The five heaviest domains, then one "Others" slice so the doughnut adds up to the day. */
function selectDomainSlices(record: DailyRecord, othersLabel: string): DomainSlice[] {
  const { top, othersCo2 } = groupDomainSlices(aggregateDomains(record.visits), TOP_DOMAINS);
  return othersCo2 > 0 ? [...top, { domain: othersLabel, totalCo2: othersCo2 }] : top;
}

/**
 * The chart is built **once** and fed afterwards.
 *
 * It used to be destroyed and reconstructed whenever `record` changed. Every
 * store read rebuilds that object, and a living visit writes every five seconds
 * per open tab — with seven tabs open the doughnut replayed its entry animation
 * roughly twice a second, which reads as a panel reloading rather than a figure
 * moving.
 */
type DescribeSlice = (slice: DomainSlice) => string;

function useChart(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  record: DailyRecord,
  othersLabel: string,
  describeSlice: DescribeSlice,
) {
  const chartRef = useRef<Chart | null>(null);
  const slicesRef = useRef<DomainSlice[]>([]);
  // The language can change under a chart that is never rebuilt: the tooltip reads the latest.
  const describeRef = useRef(describeSlice);
  useEffect(() => {
    describeRef.current = describeSlice;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const chart = new Chart(canvas, {
      type: "doughnut",
      data: {
        labels: [],
        // A white gap between slices: the pale end of the ramp would otherwise
        // merge with its neighbour.
        datasets: [
          { data: [], backgroundColor: CHART_COLORS, borderColor: "#ffffff", borderWidth: 2 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { font: { size: 10 }, boxWidth: 10, padding: 8, color: "#78716c" },
          },
          tooltip: {
            callbacks: {
              // Read through the ref, not a captured array: the slices change
              // under a chart that is never rebuilt.
              label: (ctx) =>
                describeRef.current(
                  slicesRef.current[ctx.dataIndex] ?? { domain: ctx.label, totalCo2: 0 },
                ),
            },
          },
        },
      },
    });

    chartRef.current = chart;
    return () => {
      chart.destroy();
      chartRef.current = null;
    };
  }, [canvasRef]);

  useEffect(() => {
    const chart = chartRef.current;
    if (chart === null) return;

    const slices = selectDomainSlices(record, othersLabel);
    slicesRef.current = slices;
    chart.data.labels = slices.map((slice) => slice.domain);
    chart.data.datasets[0].data = slices.map((slice) => Math.max(slice.totalCo2, MIN_SLICE_CO2));
    // "none" — animating a figure that refreshes every few seconds is what made
    // it look like a reload.
    chart.update("none");
  }, [record, othersLabel]);
}

type DomainChartProps = { record: DailyRecord; language: Language; t: Translations };

export function DomainChart({ record, language, t }: DomainChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useChart(canvasRef, record, t.chart.others, (slice) =>
    t.chart.sliceTooltip(slice.domain, formatCo2(slice.totalCo2, language)),
  );

  return (
    <div className="bg-white border border-stone-200 rounded-xl p-4">
      <h2
        id="domain-chart-title"
        className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest mb-3"
      >
        {t.chart.title}
      </h2>
      {/* Room for a three-line legend once "Others" makes six slices, without shrinking the ring. */}
      <div className="h-40 w-full">
        <canvas
          ref={canvasRef}
          role="img"
          aria-labelledby="domain-chart-title"
          className="h-full w-full"
        />
      </div>
    </div>
  );
}
