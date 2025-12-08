// src/components/charts/ApexChart.tsx
"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";

// react-apexcharts types are a bit annoying, so we just treat this as any
const Chart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
}) as any;

export type ChartDataByYear = Record<
  string,
  {
    categories: (string | number)[];
    // for pies: number[]; for others: full series array
    series: any;
  }
>;

export interface ApexChartProps {
  type?:
    | "line"
    | "bar"
    | "area"
    | "pie"
    | "donut"
    | "radar"
    | "scatter"
    | "boxPlot"
    | string;
  title?: ReactNode;
  categories?: (string | number)[];
  series: any[]; // keep loose to avoid fighting react-apexcharts types
  height?: number;
  yFormatter?: (val: number) => string;
  stacked?: boolean;
  stackType?: "normal" | "100%";
  horizontal?: boolean;
  showZeroLine?: boolean;
  colors?: string[];
  hideLegend?: boolean;
  // Generic year-switching support (pie, bar, etc.)
  yearOptions?: (string | number)[];
  dataByYear?: ChartDataByYear;
  // Axis label helpers
  alternateCategoryLabels?: boolean;
  truncateCategoryLabels?: boolean;
  maxCategoryLabelLength?: number;
  hideXAxisLabels?: boolean;
  dashArray?: number[];
  showPredHint?: boolean;
  customLegendItems?: string[];
  customLegendColors?: string[];
}

export default function ApexChart({
  type = "area",
  title,
  categories,
  series,
  height = 260,
  yFormatter,
  stacked = false,
  stackType = "100%",
  horizontal = true,
  showZeroLine = true,
  hideLegend = false,
  colors = ["#3B82F6"],
  yearOptions,
  dataByYear,
  alternateCategoryLabels = false,
  truncateCategoryLabels = false,
  maxCategoryLabelLength = 14,
  hideXAxisLabels = false,
  dashArray,
  showPredHint = false,
  customLegendItems,
  customLegendColors,
}: ApexChartProps) {
  const [selectedYear, setSelectedYear] = useState<string | null>(() => {
    if (yearOptions && yearOptions.length > 0 && dataByYear) {
      const last = String(yearOptions[yearOptions.length - 1]);
      if (dataByYear[last]) return last;
    }
    return null;
  });

  const { computedCategories, computedSeries } = useMemo(() => {
    const enableYearSwitch =
      !!yearOptions && yearOptions.length > 0 && !!dataByYear;

    if (
      enableYearSwitch &&
      selectedYear &&
      dataByYear &&
      dataByYear[selectedYear]
    ) {
      const yearData = dataByYear[selectedYear];
      return {
        computedCategories: yearData.categories,
        computedSeries: yearData.series,
      };
    }

    // Fallback: behave like original props
    return {
      computedCategories: categories,
      computedSeries: series,
    };
  }, [yearOptions, dataByYear, selectedYear, categories, series]);

  const options = useMemo(() => {
    const isPieLike = type === "pie" || type === "donut";
    const isBar = type === "bar";

    // read theme-aware boxPlot colors from CSS variables (Tailwind .dark updates them)
    let boxUpperColor = "#DC2626";
    let boxLowerColor = "#F97316";
    if (typeof window !== "undefined") {
      const styles = getComputedStyle(document.documentElement);
      boxUpperColor =
        styles.getPropertyValue("--box-upper-hot").trim() || boxUpperColor;
      boxLowerColor =
        styles.getPropertyValue("--box-lower-hot").trim() || boxLowerColor;
    }

    // detect negatives so stacking behaves sanely (ignore boxPlot)
    const hasNegative =
      !isPieLike &&
      type !== "boxPlot" &&
      Array.isArray(computedSeries) &&
      computedSeries.some((s: any) =>
        (s.data || []).some(
          (v: any) => typeof v === "number" && Number(v) < 0,
        ),
      );

    const base: any = {
      chart: {
        type,
        toolbar: { show: true },
        zoom: { enabled: false },
        animations: { enabled: true },
        stacked: stacked && !hasNegative,
        stackType: stacked && !hasNegative ? stackType : undefined,
        // Connect segments across nulls to avoid visual gaps between actual/pred
        // when data is split into multiple series.
        connectNullData: true,
      },
      grid: { strokeDashArray: 3 },
      tooltip: {
        shared: type !== "pie" && type !== "donut",
        intersect: false,
      },
      legend: hideLegend
        ? { show: false }
        : {
            position: "top",
            horizontalAlign: "left",
            ...(customLegendItems
              ? {
                  customLegendItems,
                  markers: {
                    fillColors:
                      customLegendColors && customLegendColors.length
                        ? customLegendColors
                        : colors,
                  },
                }
              : {}),
          },
      dataLabels: { enabled: false },
      colors,
    };

    if (type === "area") {
      base.fill = {
        type: "gradient",
        gradient: {
          shadeIntensity: 0.4,
          opacityFrom: 0.3,
          opacityTo: 0.1,
        },
      };
    }

    if (type === "boxPlot") {
      base.plotOptions = {
        ...(base.plotOptions || {}),
        boxPlot: {
          colors: {
            upper: boxUpperColor,
            lower: boxLowerColor,
          },
        },
      };
    }

    if (isBar) {
      base.plotOptions = {
        bar: {
          horizontal: !horizontal,
        },
      };

      if (horizontal && showZeroLine) {
        base.annotations = {
          xaxis: [
            {
              x: 0,
              borderColor: "#9CA3AF",
              strokeDashArray: 4,
            },
          ],
        };
      }
    }

    // Pie / donut: labels instead of x-axis
    if (isPieLike) {
      return {
        ...base,
        labels: computedCategories,
        legend: { position: "bottom" },
      };
    }

    // Tooltip: boxPlot gets a custom renderer, others use yFormatter
    const tooltip =
      type === "boxPlot"
        ? {
            ...base.tooltip,
            // per-series tooltip so each box is hoverable
            shared: false,
            intersect: true,
            custom: function ({ seriesIndex, dataPointIndex, w }: any) {
              const seriesCfg = w.config.series?.[seriesIndex];
              const point = seriesCfg?.data?.[dataPointIndex];

              // point should be { x, y: [min, q1, median, q3, max] }
              if (!point || !Array.isArray(point.y)) return "";

              const [min, _q1, median, _q3, max] = point.y as number[];

              const fmt = (v: number) =>
                typeof yFormatter === "function" ? yFormatter(v) : String(v);

              const seriesName = w.globals.seriesNames[seriesIndex];
              const xLabel = point.x ?? w.globals.labels[dataPointIndex];

              // Use Tailwind classes so dark mode "just works"
              return `
                <div
                  class="apex-tooltip rounded border px-2 py-1 text-xs bg-white text-slate-900 border-slate-200 dark:bg-slate-900 dark:text-slate-50 dark:border-slate-700"
                >
                  <div><strong>${seriesName}</strong></div>
                  <div class="mt-0.5">${xLabel}</div>
                  <div class="mt-1">
                    Min: ${fmt(min)}<br/>
                    Median: ${fmt(median)}<br/>
                    Max: ${fmt(max)}
                  </div>
                </div>
              `;
            },
          }
        : {
            ...base.tooltip,
            shared: true,
            intersect: false,
            y: {
              formatter: (val: number) =>
                typeof yFormatter === "function"
                  ? yFormatter(val)
                  : String(val),
            },
          };

    const strokeCfg =
      type === "boxPlot"
        ? { width: 1 }
        : {
            curve: "smooth",
            width: 2,
            // Optional dashed strokes per series (e.g., predictions)
            ...(dashArray ? { dashArray } : {}),
          };

    return {
      ...base,
      stroke: strokeCfg,
      xaxis: {
        categories: computedCategories,
        labels: hideXAxisLabels
          ? { show: false }
          : {
              rotate: 0,
              formatter: (val: any, index: number) => {
                let label = String(val);

                if (
                  truncateCategoryLabels &&
                  label.length > maxCategoryLabelLength
                ) {
                  label = label.slice(0, maxCategoryLabelLength) + "…";
                }

                if (alternateCategoryLabels && index % 2 === 1) {
                  return "";
                }

                return label;
              },
            },
        axisBorder: { show: false },
      },
      yaxis: {
        labels: {
          formatter: (val: number) =>
            typeof yFormatter === "function" ? yFormatter(val) : String(val),
        },
      },
      tooltip,
    };
  }, [
    type,
    stacked,
    stackType,
    horizontal,
    showZeroLine,
    computedCategories,
    computedSeries,
    yFormatter,
    colors,
    hideLegend,
    alternateCategoryLabels,
    truncateCategoryLabels,
    maxCategoryLabelLength,
    hideXAxisLabels,
  ]);

  const enableYearSwitch =
    !!yearOptions && yearOptions.length > 0 && !!dataByYear;
  const hasPredDash = !!dashArray && dashArray.some((d) => d > 0);

  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        {title ? (
          <div className="text-sm font-medium text-black dark:text-white">
            {title}
          </div>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-3">
          {hasPredDash && showPredHint && (
            <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-300">
              <span className="inline-flex items-center gap-1">
                <span className="h-0.5 w-4 bg-current" />
                Actual
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-0.5 w-4"
                  style={{
                    borderBottom: "1px dashed currentColor",
                    transform: "translateY(-0.5px)",
                  }}
                />
                Pred
              </span>
            </div>
          )}

          {enableYearSwitch && (
            <select
              className="rounded border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100"
              value={selectedYear ?? ""}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              {yearOptions!.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <Chart
        options={options}
        series={computedSeries}
        type={type}
        height={height}
      />
    </div>
  );
}
