"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";

// react-apexcharts types are a bit annoying, so we just treat this as any
const Chart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
}) as any;

type ChartDataByYear = Record<
  string,
  {
    categories: (string | number)[];
    // for pies: number[]; for bar/line/area: full series array
    series: any;
  }
>;

export interface ApexChartProps {
  type?: "line" | "bar" | "area" | "pie" | "donut" | "radar" | "scatter" | string;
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
}: ApexChartProps) {
  const isPieLike = type === "pie" || type === "donut";

  const [selectedYear, setSelectedYear] = useState<string | null>(() => {
    if (
      yearOptions &&
      yearOptions.length > 0 &&
      dataByYear
    ) {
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

    // detect negatives so stacking behaves sanely
    const hasNegative =
      !isPieLike &&
      Array.isArray(computedSeries) &&
      computedSeries.some((s: any) =>
        (s.data || []).some((v: number) => typeof v === "number" && v < 0),
      );

    const base: any = {
      chart: {
        type,
        toolbar: { show: true },
        zoom: { enabled: false },
        animations: { enabled: true },
        stacked: stacked && !hasNegative,
        stackType: stacked && !hasNegative ? "100%" : undefined,
      },
      grid: { strokeDashArray: 3 },
      tooltip: {
        shared: type !== "pie" && type !== "donut",
        intersect: false,
      },
      legend: hideLegend ? {show: false} : { position: "top", horizontalAlign: "left" },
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

    if (isPieLike) {
      return {
        ...base,
        labels: computedCategories,
        legend: { position: "bottom" },
      };
    }

    return {
      ...base,
      stroke: { curve: "smooth", width: 2 },
      xaxis: {
        categories: computedCategories,
        labels: {
          rotate: 0,
          formatter: (val: any, index: number) =>
            alternateCategoryLabels && index % 2 === 1 ? "" : String(val),
        },
        axisBorder: { show: false },
      },
      yaxis: {
        labels: {
          formatter: (val: number) =>
            typeof yFormatter === "function" ? yFormatter(val) : String(val),
        },
      },
      tooltip: {
        ...base.tooltip,
        y: {
          formatter: (val: number) =>
            typeof yFormatter === "function" ? yFormatter(val) : String(val),
        },
      },
    };
  }, [
    type,
    stacked,
    stackType,
    horizontal,
    computedCategories,
    computedSeries,
    yFormatter,
    colors,
    showZeroLine,
    alternateCategoryLabels,
  ]);


    const enableYearSwitch =
    !!yearOptions && yearOptions.length > 0 && !!dataByYear;

    return (
      <div className="min-w-0">
        <div className="mb-1 flex items-center justify-between gap-2">
          {title ? <div className="text-sm font-medium text-black dark:text-white">{title}</div> : <div />}

          {enableYearSwitch && (
            <select
              className="rounded border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700"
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

        <Chart
          options={options}
          series={computedSeries}
          type={type}
          height={height}
        />
      </div>
    );

}
