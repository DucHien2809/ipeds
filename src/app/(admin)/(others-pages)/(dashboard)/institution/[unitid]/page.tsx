// src/app/(dashboard)/institution/[unitid]/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import ApexChart from "@/components/charts/ApexChart";
import ChartLayout from "@/components/charts/ChartLayout";

type HeaderResp = {
  unitid: number;
  name: string;
  city: string;
  state: string;
  sector: string;
  level: string;
  control: string;
  latest: {
    year: number | null;
    vars: Record<string, any>;
  };
};

type FeatureResp = {
  years: number[];
  features: Record<string, (number | null)[]>;
  research: {
    works_count: number | null;
    cited_by_count: number | null;
    h_index: number | null;
    i10_index: number | null;
    top_concepts: string | null | string[];
    country_code: string | null;
    type: string | null;
    research_intensity: number | null;
    citation_impact: number | null;
    research_productivity: number | null;
    research_efficiency: number | null;
    missing_count: number | null;
  } | null;
};


const hasData = (input: (number | null | undefined)[] | Record<string, { series: (number | null)[]; categories?: string[] }>| null| undefined) => {
  if (!input) return false;

  if (Array.isArray(input)) {
    return input.some((v) => v != null && v !== 0);
  }

  const allValues: (number | null | undefined)[] = [];

  for (const key of Object.keys(input)) {
    const entry = input[key];

    if (entry && Array.isArray(entry.series)) {
      allValues.push(...entry.series);
    }
  }

  return allValues.some((v) => v != null && v !== 0);
};
function computeKpi(
  years: number[],
  arr: (number | null)[] | null | undefined,
) {
  if (!arr || !years.length || arr.length !== years.length) return null;

  // last non-null
  let idx = arr.length - 1;
  while (idx >= 0 && arr[idx] == null) idx--;
  if (idx < 0) return null;

  const current = arr[idx] as number;
  const year = years[idx];

  // previous non-null
  let prevIdx = idx - 1;
  while (prevIdx >= 0 && arr[prevIdx] == null) prevIdx--;
  const previous =
    prevIdx >= 0 ? (arr[prevIdx] as number) : null;
  const prevYear = prevIdx >= 0 ? years[prevIdx] : null;

  const delta = previous != null ? current - previous : null;

  return { current, previous, delta, year, prevYear };
}

export default function InstitutionPage() {
  const params = useParams<{ unitid: string }>();
  const unitid = params.unitid;

  const [header, setHeader] = useState<HeaderResp | null>(null);
  const [loading, setLoading] = useState(false);
  const [features, setFeatures] = useState<FeatureResp | null>(null);
  const router = useRouter();

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`/api/institutions/${unitid}`).then((r) => r.json()),
      fetch(`/api/institutions/${unitid}/features`).then((r) => r.json()),
    ])
      .then(([h, f]) => {
        setHeader(h);
        setFeatures(f);
      })
      .finally(() => setLoading(false));
  }, [unitid]);

  const extract = (varName: string) => features ? features.features[varName] ?? null : null;
  
  const years = features?.years ?? [];
  const yearsCount = years.length;

  // Predicted years handling
  const ACTUAL_MAX_YEAR = 2023;
  const PRED_MAX_YEAR = 2025;
  const isPredictedYear = (y: number | null | undefined) =>
    y != null && y > ACTUAL_MAX_YEAR && y <= PRED_MAX_YEAR;

  /**
   * Build series with actual (solid) and predicted (dashed) parts.
   * For each input series, we create up to two series:
   * - "{name} (Actual)" with data for years <= ACTUAL_MAX_YEAR
   * - "{name} (Pred)" with data for years in (ACTUAL_MAX_YEAR, PRED_MAX_YEAR]
   * Years > PRED_MAX_YEAR are ignored (null).
   */
  const buildSeriesWithPrediction = (
    inputs: { name: string; data: (number | null)[] | null }[],
  ) => {
    const series: any[] = [];
    const dashArray: number[] = [];

    // Determine the last actual point to bridge predicted series and avoid visual gaps
    let lastActualIndex: number | null = null;
    let lastActualValue: number | null = null;
    if (years.length) {
      for (let i = years.length - 1; i >= 0; i--) {
        const y = years[i];
        if (y != null && y <= ACTUAL_MAX_YEAR) {
          lastActualIndex = i;
          break;
        }
      }
    }

    inputs.forEach((input) => {
      if (!input.data) return;
      const actual = input.data.map((v, idx) => {
        const y = years[idx];
        if (y == null || y > ACTUAL_MAX_YEAR) return null;
        return v;
      });
      const predicted = input.data.map((v, idx) => {
        const y = years[idx];
        if (y == null || !isPredictedYear(y)) return null;
        return v;
      });
      const hasPred = predicted.some((v) => v != null);

      // Bridge predicted series with last actual point to avoid area gap
      if (hasPred && lastActualIndex != null) {
        // capture last actual value from actual series
        const v = actual[lastActualIndex];
        if (v != null) {
          predicted[lastActualIndex] = v;
        }
      }

      series.push({
        name: hasPred ? `${input.name} (Actual)` : input.name,
        data: actual,
      });
      dashArray.push(0);

      if (hasPred) {
        series.push({
          name: `${input.name} (Pred)`,
          data: predicted,
        });
        dashArray.push(6); // dashed line for predictions
      }
    });

    return { series, dashArray: dashArray.length ? dashArray : undefined };
  };

  const zero_to_null = (arr: (number | null)[] | null) => arr ? arr.map((v) => (v === 0 ? null : v)) : null;

  const tuitionData = extract("tuition_fee");

  const avgPublicTuition = [
    15628, 16188, 16766, 17238, 17794,
    18381, 18836, 19372, 19875, 20401,
    21000, 21600, // extend for 2024, 2025
  ];

  // Private Non-Profit & For-Profit — national avg
  const avgPrivateTuition = [
    35995, 37422, 39016, 40922, 42673,
    44314, 45564, 45827, 47570, 49320,
    50900, 52500, // extend for 2024, 2025
  ];

  const avgPublicPlot =
    yearsCount <= avgPublicTuition.length
      ? avgPublicTuition.slice(0, yearsCount)
      : [...avgPublicTuition, ...Array(yearsCount - avgPublicTuition.length).fill(avgPublicTuition.at(-1))];

  const avgPrivatePlot =
    yearsCount <= avgPrivateTuition.length
      ? avgPrivateTuition.slice(0, yearsCount)
      : [...avgPrivateTuition, ...Array(yearsCount - avgPrivateTuition.length).fill(avgPrivateTuition.at(-1))];

  // Normalize control type
  const isPublic = header?.control?.toLowerCase() === "public" || header?.control?.toLowerCase() === "public institution";

  const isPrivate = header?.control?.toLowerCase().includes("private");
      
  const enrollData = extract("total_enrollment");
  const gradData = extract("graduation_rate_pct");
  const femaleData = extract("female_percentage");
  const maleData = femaleData ? femaleData.map((v) => (v == null ? null : 1 - v)) : null;

  const bs_1st = extract("Bs_1st_major");
  const bs_2nd = extract("Bs_2nd_major");
  const ms_1st = extract("Ms_1st_major");
  const ms_2nd = extract("Ms_2nd_major");
  const phd_1st = extract("Phd_1st_major");
  const phd_2nd = extract("Phd_2nd_major");

  const totalApplicants = extract("total_num_applicant");
  const pctAdmitted = extract("total_percent_admitted");
  const pctEnrolled = extract("total_percent_admitted_enrolled");

  const sat_rw_25th = extract("25th_pct_sat_rw");
  const sat_rw_75th = extract("75th_pct_sat_rw");
  const sat_math_25th = extract("25th_pct_sat_math");
  const sat_math_75th = extract("75th_pct_sat_math");
  const act_comp_25th = extract("25th_pct_act_comp");
  const act_comp_75th = extract("75th_pct_act_comp");
  const act_eng_25th = extract("25th_pct_act_eng");
  const act_eng_75th = extract("75th_pct_act_eng");

  const tuition_revenue = extract("tuition_revenue_per_fte");
  const gov_grant_revenue = extract("gov_grants_revenue_per_fte");
  const private_revenue = extract("private_revenue_per_fte");

  const instruction_expense = extract("instruction_expense_per_fte");
  const academic_support_expense = extract("academic_support_expense_per_fte");
  const student_services_expense = extract("student_services_expense_per_fte");

  const physical_item = extract("physical_item_circulation");
  const digital_item = extract("digital_item_circulation");

  // Color palette (consistent per feature; pred uses same color as actual)
  const COLORS = {
    tuition: "#f59e0b",
    enrollment: "#3b82f6",
    graduation: "#6366f1",
    sat: ["#2563eb", "#93c5fd", "#f59e0b", "#fcd34d"],
    act: ["#10b981", "#6ee7b7", "#8b5cf6", "#c4b5fd"],
    gender: ["#7dda58", "#5de2e7"],
    admissions: ["#3b82f6", "#10b981", "#f59e0b"],
    revenue: "#3b82f6",
    library: ["#3b82f6", "#ba7c00ff"],
    degree: ["#3b82f6", "#93c5fd", "#10b981", "#6ee7b7", "#f59e0b", "#fcd34d"],
    avgPublic: "#7DDA58",
    avgPrivate: "#1D4ED8",
  };

  // Build series with predicted years (2024-2025) as dashed lines
  const { series: tuitionSeries, dashArray: tuitionDash } =
    buildSeriesWithPrediction([{ name: "Tuition & Fees", data: tuitionData }]);

  const { series: enrollSeries, dashArray: enrollDash } =
    buildSeriesWithPrediction([{ name: "Total Enrollment", data: enrollData }]);

  const { series: gradSeries, dashArray: gradDash } =
    buildSeriesWithPrediction([{ name: "Graduation Rate (%)", data: gradData }]);

  const {
    series: satSeries,
    dashArray: satDash,
  } = buildSeriesWithPrediction([
    { name: "SAT Math 25th", data: zero_to_null(sat_math_25th) },
    { name: "SAT Math 75th", data: zero_to_null(sat_math_75th) },
    { name: "SAT RW 25th", data: zero_to_null(sat_rw_25th) },
    { name: "SAT RW 75th", data: zero_to_null(sat_rw_75th) },
  ]);

  const {
    series: actSeries,
    dashArray: actDash,
  } = buildSeriesWithPrediction([
    { name: "ACT Comp 25th", data: zero_to_null(act_comp_25th) },
    { name: "ACT Comp 75th", data: zero_to_null(act_comp_75th) },
    { name: "ACT Eng 25th", data: zero_to_null(act_eng_25th) },
    { name: "ACT Eng 75th", data: zero_to_null(act_eng_75th) },
  ]);

  const {
    series: genderSeries,
    dashArray: genderDash,
  } = buildSeriesWithPrediction([
    { name: "Female (%)", data: femaleData },
    { name: "Male (%)", data: maleData },
  ]);

  // Avg tuition series (public/private) also split actual vs predicted (dashed)
  const { series: avgPublicSeries, dashArray: avgPublicDash } =
    buildSeriesWithPrediction([{ name: "Avg Public Tuition", data: avgPublicPlot }]);
  const { series: avgPrivateSeries, dashArray: avgPrivateDash } =
    buildSeriesWithPrediction([{ name: "Avg Private Tuition", data: avgPrivatePlot }]);

  // Helper to merge dash arrays in the same order as series
  const mergeDash = (...arrs: (number[] | undefined)[]) => {
    const merged = arrs.filter(Boolean).flat() as number[];
    return merged.length ? merged : undefined;
  };

  const repeatColor = (color: string, count: number) =>
    Array.from({ length: Math.max(count, 0) }, () => color);


    const fteDivergingDataByYear = useMemo(() => {
      const result: Record<
        string,
        {
          categories: string[];
          series: { name: string; data: number[] }[];
        }
      > = {};

      if (!years.length) return result;

      const baseLabels = [
        "Tuition",
        "Gov grants",
        "Private",
        "Instruction",
        "A. Support",
        "Student services",
      ];

      years.forEach((year, idx) => {
        const values: (number | null)[] = [
          tuition_revenue?.[idx] ?? null,
          gov_grant_revenue?.[idx] ?? null,
          private_revenue?.[idx] ?? null,
          instruction_expense?.[idx] != null
            ? -(instruction_expense[idx] as number)
            : null,
          academic_support_expense?.[idx] != null
            ? -(academic_support_expense[idx] as number)
            : null,
          student_services_expense?.[idx] != null
            ? -(student_services_expense[idx] as number)
            : null,
        ];

        if (values.some((v) => v != null)) {
          const cats: string[] = [];
          const data: number[] = [];

          values.forEach((v, i) => {
            if (v != null) {
              cats.push(baseLabels[i]);
              data.push(v);
            }
          });

          result[String(year)] = {
            categories: cats,
            series: [
              {
                name: "Per FTE (USD)",
                data,
              },
            ],
          };
        }
      });

      return result;
    }, [
      years,
      tuition_revenue,
      gov_grant_revenue,
      private_revenue,
      instruction_expense,
      academic_support_expense,
      student_services_expense,
    ]);

    const fteDivergingYearOptions = useMemo(
      () => Object.keys(fteDivergingDataByYear).sort(),
      [fteDivergingDataByYear],
    );


  const admittedCount =
    totalApplicants && pctAdmitted
      ? totalApplicants.map((a, i) =>
          a == null || pctAdmitted[i] == null
            ? null
            : Math.round(a * pctAdmitted[i]!),
        )
      : null;

  const enrolledCount =
    totalApplicants && pctAdmitted && pctEnrolled
      ? totalApplicants.map((a, i) =>
          a == null ||
          pctAdmitted[i] == null ||
          pctEnrolled[i] == null
            ? null
            : Math.round(
                a * pctAdmitted[i]! * pctEnrolled[i]!,
              ),
        )
      : null;

    const degreePieDataByYear = useMemo(() => {
      if (
        !bs_1st ||
        !bs_2nd ||
        !ms_1st ||
        !ms_2nd ||
        !phd_1st ||
        !phd_2nd || 
        !years.length
      ) {
        return null;
      }

      const categories = [
        "BS 1st Major",
        "BS 2nd Major",
        "MS 1st Major",
        "MS 2nd Major",
        "PhD 1st Major",
        "PhD 2nd Major",
      ];

      const byYear: Record<string, { categories: string[]; series: number[] }> = {};

      years.forEach((year, idx) => {
        const slices = [
          bs_1st[idx],
          bs_2nd[idx],
          ms_1st[idx],
          ms_2nd[idx],
          phd_1st[idx],
          phd_2nd[idx],
        ];

        if (slices.some((v) => v != null)) {
          byYear[String(year)] = {
            categories,
            series: slices.map((v) => (v == null ? 0 : v)),
          };
        }
      });

      return Object.keys(byYear).length ? byYear : null;
    }, [years, bs_1st, bs_2nd, ms_1st, ms_2nd, phd_1st, phd_2nd]);

    const library_item = useMemo(() => {
      if (!physical_item || !digital_item || !years.length) {
        return null;
      }
      const categories = [
        "Physical Item",
        "Digital Item",
      ];

      const byYear: Record<string, { categories: string[]; series: number[] }> = {};

      years.forEach((year, idx) => {
        const slices = [
          physical_item[idx],
          digital_item[idx],
        ];

        if (slices.some((v) => v != null)) {
          byYear[String(year)] = {
            categories,
            series: slices.map((v) => (v == null ? 0 : v)),
          };
        }
      });

      return Object.keys(byYear).length ? byYear : null;
    }, [years, physical_item, digital_item]);


  const degreePieYearOptions = useMemo(
    () => (degreePieDataByYear ? Object.keys(degreePieDataByYear) : []),
    [degreePieDataByYear],
  );

  // ---------- KPI calculations ----------
  const latestVars = features?.research ?? null;
  const hIndex = latestVars?.h_index ?? null;
  const i10Index = latestVars?.i10_index ?? null;
  const researchIntensity = latestVars?.research_intensity ?? null;
  const citationImpact = latestVars?.citation_impact ?? null;
  const researchProductivity = latestVars?.research_productivity ?? null;
  const researchEfficiency = latestVars?.research_efficiency ?? null;

  const topConceptsRaw = latestVars?.top_concepts ?? null;


    let topConcepts: string[] = [];
    if (typeof topConceptsRaw === "string") {
      topConcepts = topConceptsRaw
        .split(/[;,]/)
        .map((s: string) => s.trim())
        .filter(Boolean);
    } else if (Array.isArray(topConceptsRaw)) {
      topConcepts = topConceptsRaw
        .map((s: any) => String(s).trim())
        .filter(Boolean);
    }

  const tuitionKpi = computeKpi(years, tuitionData);
  const gradKpi = computeKpi(years, gradData);
  const admitKpi = computeKpi(years, pctAdmitted);

  if (loading) {
    return <div className="p-6 text-sm text-gray-500">Loading…</div>;
  }

  const TrendArrow = ({
    delta,
  }: {
    delta: number | null | undefined;
  }) => {
    if (delta == null) return null;
    if (delta > 0) {
      return (
        <span className="ml-1 text-xs font-semibold text-green-600">
          ▲
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span className="ml-1 text-xs font-semibold text-red-600">
          ▼
        </span>
      );
    }
    return (
      <span className="ml-1 text-xs font-semibold text-gray-500">
        →
      </span>
    );
  };

  return (
    <div className="p-6 space-y-6">
      {/* Back to list */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            router.push("/data-visualization");
          }}
          className="inline-flex items-center gap-2 rounded border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <span className="text-lg leading-none">←</span>
          Back to previous list
        </button>
      </div>
      {/* ---------- KPI HEADER SECTION ---------- */}
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="relative rounded border border-amber-300 bg-amber-100 p-4 space-y-3 shadow-md hover:shadow-lg transition-shadow duration-200">
          {header?.control && (
            <span className="absolute top-3 right-3 rounded-full bg-yellow-300 px-3 py-1 text-xs font-semibold text-amber-900 shadow-sm">
              {header.control}
            </span>
          )}
        <div className="text-sm font-bold text-amber-800 uppercase tracking-wide">
          Institution
        </div>

        <div className="text-3xl font-extrabold text-amber-950">
          {header?.name ?? unitid}
        </div>

        <div className="text-xs text-amber-800 mt-3 font-semibold uppercase">
          Top Majors
        </div>
        {topConcepts.length ? (
          <div className="flex flex-wrap gap-1">
            {topConcepts.map((c) => (
              <span
                key={c}
                className="rounded-full bg-amber-200 px-2 py-1 text-xs font-semibold text-amber-900 shadow-sm"
              >
                {c}
              </span>
            ))}
          </div>
        ) : (
          <div className="text-xs text-amber-600 italic">
            No top concept data available.
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-6 text-sm">
          <div>
            <div className="text-xs text-amber-800 font-semibold">
              h-index
            </div>
            <div className="text-xl font-bold text-amber-950">
              {hIndex ?? "N/A"}
            </div>
          </div>
          <div>
            <div className="text-xs text-amber-800 font-semibold">
              i10-index
            </div>
            <div className="text-xl font-bold text-amber-950">
              {i10Index ?? "N/A"}
            </div>
          </div>
        </div>
      </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded border border-transparent shadow-md hover:shadow-lg bg-gradient-to-r from-blue-100 to-indigo-100 p-3">
            <div className="text-xs text-blue-700">Research Intensity</div>
            <div className="mt-1 text-lg font-semibold text-blue-900">
              {researchIntensity ?? "N/A"}
            </div>
          </div>
          <div className="rounded border border-transparent shadow-md hover:shadow-lg bg-gradient-to-r from-blue-100 to-indigo-100 p-3">
            <div className="text-xs text-blue-700">Citation Impact</div>
            <div className="mt-1 text-lg font-semibold">
              {citationImpact ?? "N/A"}
            </div>
          </div>
          <div className="rounded border border-transparent shadow-md hover:shadow-lg bg-gradient-to-r from-blue-100 to-indigo-100 p-3">
            <div className="text-xs text-blue-700">
              Research Productivity
            </div>
            <div className="mt-1 text-lg font-semibold">
              {researchProductivity ?? "N/A"}
            </div>
          </div>
          <div className="rounded border border-transparent shadow-md hover:shadow-lg bg-gradient-to-r from-blue-100 to-indigo-100 p-3">
            <div className="text-xs text-blue-700">
              Research Efficiency
            </div>
            <div className="mt-1 text-lg font-semibold">
              {researchEfficiency ?? "N/A"}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom KPI row: tuition / graduation / admission */}
      <div className="grid gap-3 md:grid-cols-3">
        {/* Tuition KPI */}
        <div className="rounded-lg border border-cyan-100 bg-cyan-50 p-4 shadow-sm hover:shadow-md transition
                        dark:border-cyan-900/50 dark:bg-slate-800/60 dark:hover:shadow-lg">
          <div className="text-xs text-cyan-600 dark:text-cyan-400">
            Tuition Fee ({tuitionKpi?.year ?? "—"})
          </div>
          <div className="mt-1 flex items-baseline gap-2 text-slate-800 dark:text-slate-100">
            <div className="text-lg font-semibold">
              {tuitionKpi
                ? new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: "USD",
                    maximumFractionDigits: 0,
                  }).format(tuitionKpi.current)
                : "N/A"}
            </div>
            <TrendArrow delta={tuitionKpi?.delta} />
          </div>
          {tuitionKpi?.prevYear != null && (
            <div className="mt-1 text-[15px] text-slate-500 dark:text-slate-400">
              vs {tuitionKpi.prevYear}
            </div>
          )}
        </div>

        {/* Graduation rate KPI */}
        <div className="rounded-lg border border-cyan-100 bg-cyan-50 p-4 shadow-sm hover:shadow-md transition
                        dark:border-cyan-900/50 dark:bg-slate-800/60 dark:hover:shadow-lg">
          <div className="text-xs text-cyan-600 dark:text-cyan-400">
            Graduation Rate ({gradKpi?.year ?? "—"})
          </div>
          <div className="mt-1 flex items-baseline gap-2 text-slate-800 dark:text-slate-100">
            <div className="text-lg font-semibold">
              {gradKpi ? `${(gradKpi.current * 100).toFixed(1)}%` : "N/A"}
            </div>
            <TrendArrow delta={gradKpi?.delta} />
          </div>
          {gradKpi?.prevYear != null && (
            <div className="mt-1 text-[15px] text-slate-500 dark:text-slate-400">
              vs {gradKpi.prevYear}
            </div>
          )}
        </div>

        {/* Admission rate KPI */}
        <div className="rounded-lg border border-cyan-100 bg-cyan-50 p-4 shadow-sm hover:shadow-md transition
                        dark:border-cyan-900/50 dark:bg-slate-800/60 dark:hover:shadow-lg">
          <div className="text-xs text-cyan-600 dark:text-cyan-400">
            Admission Rate ({admitKpi?.year ?? "—"})
          </div>
          <div className="mt-1 flex items-baseline gap-2 text-slate-800 dark:text-slate-100">
            <div className="text-lg font-semibold">
              {admitKpi ? `${(admitKpi.current * 100).toFixed(1)}%` : "N/A"}
            </div>
            <TrendArrow delta={admitKpi?.delta} />
          </div>
          {admitKpi?.prevYear != null && (
            <div className="mt-1 text-[15px] text-slate-500 dark:text-slate-400">
              vs {admitKpi.prevYear}
            </div>
          )}
        </div>
      </div>

      {years.length ? (
        <ChartLayout leftWidth={0.6} baseHeight={360} gapRem={1}>
          <ChartLayout.Panel side="left" heightRatio={0.8}>
            {(height) =>
              years.length && hasData(tuitionData) ? (
                <ApexChart
                  type="area"
                  title="Tuition & Fees Over Time"
                  categories={years}
                  series={[
                    ...tuitionSeries,
                    ...(isPublic
                      ? [...avgPublicSeries]
                      : isPrivate
                      ? [...avgPrivateSeries]
                      : [...avgPublicSeries, ...avgPrivateSeries]),
                  ]}
                  dashArray={mergeDash(
                    tuitionDash,
                    isPublic
                      ? avgPublicDash
                      : isPrivate
                      ? avgPrivateDash
                      : mergeDash(avgPublicDash, avgPrivateDash),
                  )}
                  height={height}
                  colors={[
                    ...repeatColor(COLORS.tuition, tuitionSeries.length),
                    ...(isPublic
                      ? repeatColor(COLORS.avgPublic, avgPublicSeries.length)
                      : isPrivate
                      ? repeatColor(COLORS.avgPrivate, avgPrivateSeries.length)
                      : [
                          ...repeatColor(COLORS.avgPublic, avgPublicSeries.length),
                          ...repeatColor(COLORS.avgPrivate, avgPrivateSeries.length),
                        ]),
                  ]}
                  customLegendItems={
                    isPublic
                      ? ["Tuition & Fees", "Avg Public Tuition"]
                      : isPrivate
                      ? ["Tuition & Fees", "Avg Private Tuition"]
                      : ["Tuition & Fees", "Avg Public Tuition", "Avg Private Tuition"]
                  }
                  customLegendColors={
                    isPublic
                      ? [COLORS.tuition, COLORS.avgPublic]
                      : isPrivate
                      ? [COLORS.tuition, COLORS.avgPrivate]
                      : [COLORS.tuition, COLORS.avgPublic, COLORS.avgPrivate]
                  }
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No tuition data available.
                </div>
              )
            }
          </ChartLayout.Panel>

          {/* Enrollment */}
          <ChartLayout.Panel side="right" heightRatio={0.5}>
            {(height) =>
              years.length && hasData(enrollData) ? (
                <ApexChart
                  type="area"
                  title="Total Enrollment Over Time"
                  categories={years}
                  series={enrollSeries}
                  dashArray={enrollDash}
                  height={height}
                  colors={[
                    COLORS.enrollment,
                    ...(enrollSeries.length > 1 ? [COLORS.enrollment] : []),
                  ]}
                  customLegendItems={["Total Enrollment"]}
                  customLegendColors={[COLORS.enrollment]}
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No enrollment data available.
                </div>
              )
            }
          </ChartLayout.Panel>

          {/* Graduation */}
          <ChartLayout.Panel side="right" heightRatio={0.5}>
            {(height) =>
              years.length && hasData(gradData) ? (
                <ApexChart
                  type="area"
                  title="Graduation Rate Over Time"
                  categories={years}
                  colors={[
                    COLORS.graduation,
                    ...(gradSeries.length > 1 ? [COLORS.graduation] : []),
                  ]}
                  series={[...gradSeries]}
                  dashArray={gradDash}
                  height={height}
                  customLegendItems={["Graduation Rate (%)"]}
                  customLegendColors={[COLORS.graduation]}
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return `${val}`;
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No graduation rate data available.
                </div>
              )
            }
          </ChartLayout.Panel>

          {/* SAT */}
          <ChartLayout.Panel side="right" heightRatio={0.7}>
            {(height) =>
              years.length && hasData(sat_math_25th || sat_rw_25th) ? (
                <ApexChart
                  type="area"
                  title="SAT Composition"
                  categories={years}
                  series={satSeries}
                  dashArray={satDash}
                  height={height}
                  colors={[
                    COLORS.sat[0],
                    COLORS.sat[0],
                    COLORS.sat[1],
                    COLORS.sat[1],
                    COLORS.sat[2],
                    COLORS.sat[2],
                    COLORS.sat[3],
                    COLORS.sat[3],
                  ]}
                  customLegendItems={[
                    "SAT Math 25th",
                    "SAT Math 75th",
                    "SAT RW 25th",
                    "SAT RW 75th",
                  ]}
                  customLegendColors={[
                    COLORS.sat[0],
                    COLORS.sat[1],
                    COLORS.sat[2],
                    COLORS.sat[3],
                  ]}
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No SAT data available.
                </div>
              )
            }
          </ChartLayout.Panel>

          {/* ACT */}
          <ChartLayout.Panel side="right" heightRatio={0.7}>
            {(height) =>
              years.length && hasData(act_comp_25th || act_eng_25th) ? (
                <ApexChart
                  type="area"
                  title="ACT Composition"
                  categories={years}
                  series={actSeries}
                  dashArray={actDash}
                  height={height}
                  colors={[
                    COLORS.act[0],
                    COLORS.act[0],
                    COLORS.act[1],
                    COLORS.act[1],
                    COLORS.act[2],
                    COLORS.act[2],
                    COLORS.act[3],
                    COLORS.act[3],
                  ]}
                  customLegendItems={[
                    "ACT Comp 25th",
                    "ACT Comp 75th",
                    "ACT Eng 25th",
                    "ACT Eng 75th",
                  ]}
                  customLegendColors={[
                    COLORS.act[0],
                    COLORS.act[1],
                    COLORS.act[2],
                    COLORS.act[3],
                  ]}
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No ACT data available.
                </div>
              )
            }
          </ChartLayout.Panel>

          {/* Gender */}
          <ChartLayout.Panel side="left" heightRatio={0.8}>
            {(height) =>
              years.length &&
              hasData(femaleData) &&
              hasData(maleData) ? (
                <ApexChart
                  type="area"
                  title="Gender Composition Over Time"
                  categories={years}
                  series={genderSeries}
                  dashArray={genderDash}
                  height={height}
                  colors={[
                    COLORS.gender[0],
                    ...(genderSeries.length > 1 ? [COLORS.gender[0]] : []),
                    COLORS.gender[1],
                    ...(genderSeries.length > 3 ? [COLORS.gender[1]] : []),
                  ]}
                  customLegendItems={["Female (%)", "Male (%)"]}
                  customLegendColors={[COLORS.gender[0], COLORS.gender[1]]}
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return `${(val * 100).toFixed(0)}%`;
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No gender composition data available.
                </div>
              )
            }
          </ChartLayout.Panel>

          {/* Admissions bar */}
          <ChartLayout.Panel side="left" heightRatio={1}>
            {(height) =>
              hasData(totalApplicants) &&
              hasData(admittedCount) &&
              hasData(enrolledCount) ? (
                <ApexChart
                  type="bar"
                  title="Admissions Data"
                  categories={years}
                  series={[
                    {
                      name: "Applicants",
                      data: totalApplicants ?? [],
                    },
                    {
                      name: "Admitted (est.)",
                      data: admittedCount ?? [],
                    },
                    {
                      name: "Enrolled (est.)",
                      data: enrolledCount ?? [],
                    },
                  ]}
                  height={height}
                  colors={COLORS.admissions}
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No application/admission data available.
                </div>
              )
            }
          </ChartLayout.Panel>

          {/* Degree composition pie */}
          <ChartLayout.Panel side="right" heightRatio={0.8}>
            {(height) =>
              hasData(degreePieDataByYear) && degreePieYearOptions.length ? (
                <ApexChart
                  type="pie"
                  title="Degree Majors Composition"
                  categories={[]}
                  series={[]}
                  height={height}
                  yearOptions={degreePieYearOptions}
                  dataByYear={degreePieDataByYear ?? undefined} 
                  colors={[...COLORS.degree]}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No degree composition data available.
                </div>
              )
            }
          </ChartLayout.Panel>

          {/* Diverging per-FTE Revenue vs Expense (year-switchable) */}
          <ChartLayout.Panel side="left" heightRatio={0.9}>
            {(height) =>
              years.length &&
              fteDivergingYearOptions.length &&
              Object.keys(fteDivergingDataByYear).length ? (
                <ApexChart
                  type="bar"
                  title="Core Revenues vs Expenses per FTE"
                  // categories/series will be supplied by dataByYear + yearOptions
                  categories={[]}
                  series={[]}
                  height={height}
                  colors={[COLORS.revenue]}
                  horizontal
                  showZeroLine
                  yearOptions={fteDivergingYearOptions}
                  dataByYear={fteDivergingDataByYear}
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      style: "currency",
                      currency: "USD",
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No revenue/expense per FTE data available for diverging chart.
                </div>
              )
            }
          </ChartLayout.Panel>   

          {/* Library item pie */}
          <ChartLayout.Panel side="right" heightRatio={0.5}>
            {(height) =>
              hasData(library_item) && degreePieYearOptions.length ? (
                <ApexChart
                  type="pie"
                  title="Library Item Composition"
                  categories={[]}
                  series={[]}
                  height={height}
                  yearOptions={degreePieYearOptions}
                  dataByYear={library_item ?? undefined} 
                  colors={[COLORS.library[0], COLORS.library[1]]}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No library item data available.
                </div>
              )
            }
          </ChartLayout.Panel>

        </ChartLayout>
      ) : (
        <div className="text-sm text-gray-500">
          No time series available for this institution.
        </div>
      )}
    </div>
  );
}
