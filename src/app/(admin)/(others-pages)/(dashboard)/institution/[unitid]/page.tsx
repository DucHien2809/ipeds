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

/**
 * Check if there's actual historical data (not just predicted data)
 * Returns true only if there's data for years <= ACTUAL_MAX_YEAR (2023)
 */
const hasActualData = (
  data: (number | null | undefined)[] | null | undefined,
  years: number[],
  actualMaxYear: number = 2023
): boolean => {
  if (!data || !years.length || data.length !== years.length) return false;
  
  for (let i = 0; i < years.length; i++) {
    const year = years[i];
    const value = data[i];
    // Check if this year is actual (not predicted) and has valid data
    if (year <= actualMaxYear && value != null && value !== 0) {
      return true;
    }
  }
  
  return false;
};

/**
 * Check if there's actual historical data in a yearly data object (for pie/bar charts)
 * Supports both pie chart format (series: number[]) and bar chart format (series: {name, data}[])
 */
const hasActualDataByYear = (
  dataByYear: Record<string, any> | null | undefined,
  actualMaxYear: number = 2023
): boolean => {
  if (!dataByYear) return false;
  
  for (const yearStr of Object.keys(dataByYear)) {
    const year = parseInt(yearStr, 10);
    if (year <= actualMaxYear) {
      const entry = dataByYear[yearStr];
      if (!entry) continue;
      
      // Handle pie chart format: { series: number[], categories: string[] }
      if (Array.isArray(entry.series) && typeof entry.series[0] === 'number') {
        if (entry.series.some((v: number | null) => v != null && v !== 0)) {
          return true;
        }
      }
      // Handle bar chart format: { series: { name: string, data: number[] }[], categories: string[] }
      else if (Array.isArray(entry.series) && entry.series[0]?.data) {
        for (const s of entry.series) {
          if (s.data?.some((v: number | null) => v != null && v !== 0)) {
            return true;
          }
        }
      }
    }
  }
  
  return false;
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

// Control badge colors
const controlBadge: Record<string, string> = {
  "Public": "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30",
  "Private not-for-profit": "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30",
  "Private for-profit": "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30",
};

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
   */
  const buildSeriesWithPrediction = (
    inputs: { name: string; data: (number | null)[] | null }[],
  ) => {
    const series: any[] = [];
    const dashArray: number[] = [];

    let lastActualIndex: number | null = null;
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

      if (hasPred && lastActualIndex != null) {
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
        dashArray.push(6);
      }
    });

    return { series, dashArray: dashArray.length ? dashArray : undefined };
  };

  const zero_to_null = (arr: (number | null)[] | null) => arr ? arr.map((v) => (v === 0 ? null : v)) : null;

  const tuitionData = extract("tuition_fee");

  const avgPublicTuition = [
    15628, 16188, 16766, 17238, 17794,
    18381, 18836, 19372, 19875, 20401,
    21000, 21600,
  ];

  const avgPrivateTuition = [
    35995, 37422, 39016, 40922, 42673,
    44314, 45564, 45827, 47570, 49320,
    50900, 52500,
  ];

  const avgPublicPlot =
    yearsCount <= avgPublicTuition.length
      ? avgPublicTuition.slice(0, yearsCount)
      : [...avgPublicTuition, ...Array(yearsCount - avgPublicTuition.length).fill(avgPublicTuition.at(-1))];

  const avgPrivatePlot =
    yearsCount <= avgPrivateTuition.length
      ? avgPrivateTuition.slice(0, yearsCount)
      : [...avgPrivateTuition, ...Array(yearsCount - avgPrivateTuition.length).fill(avgPrivateTuition.at(-1))];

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

  const { series: avgPublicSeries, dashArray: avgPublicDash } =
    buildSeriesWithPrediction([{ name: "Avg Public Tuition", data: avgPublicPlot }]);
  const { series: avgPrivateSeries, dashArray: avgPrivateDash } =
    buildSeriesWithPrediction([{ name: "Avg Private Tuition", data: avgPrivatePlot }]);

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
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-violet-300/30 dark:border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
          <span className="text-lg text-slate-500 dark:text-slate-400">Loading institution data...</span>
        </div>
      </div>
    );
  }

  const TrendArrow = ({
    delta,
  }: {
    delta: number | null | undefined;
  }) => {
    if (delta == null) return null;
    if (delta > 0) {
      return (
        <span className="ml-1 text-xs font-semibold text-emerald-500">
          ▲
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span className="ml-1 text-xs font-semibold text-rose-500">
          ▼
        </span>
      );
    }
    return (
      <span className="ml-1 text-xs font-semibold text-slate-400">
        →
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-violet-400/10 dark:bg-violet-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 left-1/4 w-80 h-80 bg-cyan-400/10 dark:bg-cyan-600/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 right-0 w-72 h-72 bg-amber-400/8 dark:bg-amber-600/8 rounded-full blur-3xl" />
        <div 
          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(rgba(0,0,0,0.1) 1px, transparent 1px),
                              linear-gradient(90deg, rgba(0,0,0,0.1) 1px, transparent 1px)`,
            backgroundSize: '60px 60px'
          }}
        />
      </div>

      <div className="relative z-10 px-6 py-8 max-w-7xl mx-auto space-y-8">
        {/* Back Button */}
        <button
          type="button"
          onClick={() => router.push("/data-visualization")}
          className="group inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/60 dark:bg-slate-800/40 backdrop-blur-sm border border-slate-200/80 dark:border-slate-700/40 text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600/50 transition-all shadow-sm"
        >
          <svg className="w-5 h-5 transition-transform group-hover:-translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <span className="font-medium">Back to Explorer</span>
        </button>

        {/* Hero Section */}
        <div className="relative bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950 rounded-2xl p-8 shadow-xl shadow-indigo-500/25 dark:shadow-slate-900/30 overflow-hidden">
          {/* Decorative blurs */}
          <div className="absolute top-0 right-0 w-72 h-72 bg-white/10 dark:bg-violet-500/20 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-cyan-300/20 dark:bg-cyan-500/15 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/3 w-48 h-48 bg-pink-300/15 dark:bg-indigo-500/10 rounded-full blur-2xl" />
          
          <div className="relative">
            {/* Control Badge */}
            {header?.control && (
              <span className={`inline-flex px-3 py-1.5 rounded-full text-xs font-semibold mb-4 ${
                header.control === "Public" 
                  ? "bg-emerald-400/30 text-emerald-100 dark:bg-emerald-500/20 dark:text-emerald-300 border border-emerald-400/40 dark:border-emerald-500/30" 
                  : header.control?.includes("Private") 
                  ? "bg-sky-400/30 text-sky-100 dark:bg-blue-500/20 dark:text-blue-300 border border-sky-400/40 dark:border-blue-500/30"
                  : "bg-white/20 text-white/90 dark:bg-slate-500/20 dark:text-slate-300 border border-white/30 dark:border-slate-500/30"
              }`}>
                {header.control}
              </span>
            )}
            
            {/* Institution Name */}
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-2 tracking-tight">
              {header?.name ?? `Institution #${unitid}`}
            </h1>
            
            {/* Location */}
            {header?.city && header?.state && (
              <div className="flex items-center gap-2 text-white/80 dark:text-slate-400 mb-6">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>{header.city}, {header.state}</span>
              </div>
            )}
            
            {/* Top Concepts */}
            {topConcepts.length > 0 && (
              <div className="mb-6">
                <div className="text-xs text-white/60 dark:text-slate-500 uppercase tracking-wider font-semibold mb-2">Top Research Areas</div>
                <div className="flex flex-wrap gap-2">
                  {topConcepts.slice(0, 6).map((c) => (
                    <span
                      key={c}
                      className="px-3 py-1.5 rounded-full bg-white/20 dark:bg-violet-500/20 text-white dark:text-violet-300 text-sm font-medium border border-white/30 dark:border-violet-500/30 backdrop-blur-sm"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {/* Research Metrics */}
            <div className="flex flex-wrap gap-4">
              <div className="bg-white/15 dark:bg-slate-700/50 backdrop-blur-sm rounded-xl px-5 py-3 border border-white/20 dark:border-slate-600/50">
                <div className="text-xs text-white/70 dark:text-slate-400 font-medium">h-index</div>
                <div className="text-2xl font-bold text-white">{hIndex ?? "N/A"}</div>
              </div>
              <div className="bg-white/15 dark:bg-slate-700/50 backdrop-blur-sm rounded-xl px-5 py-3 border border-white/20 dark:border-slate-600/50">
                <div className="text-xs text-white/70 dark:text-slate-400 font-medium">i10-index</div>
                <div className="text-2xl font-bold text-white">{i10Index ?? "N/A"}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Research Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Research Intensity", value: researchIntensity, icon: "🔬" },
            { label: "Citation Impact", value: citationImpact, icon: "📊" },
            { label: "Research Productivity", value: researchProductivity, icon: "📈" },
            { label: "Research Efficiency", value: researchEfficiency, icon: "⚡" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white/60 dark:bg-slate-800/40 backdrop-blur-sm rounded-xl p-4 border border-slate-200/80 dark:border-slate-700/40 hover:shadow-lg hover:shadow-slate-200/50 dark:hover:shadow-none transition-all"
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">{stat.icon}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{stat.label}</span>
              </div>
              <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                {stat.value ?? "N/A"}
              </div>
            </div>
          ))}
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* Tuition KPI */}
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-xl p-5 border border-amber-200/50 dark:border-amber-700/30 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center">
                <span className="text-amber-600 dark:text-amber-400">💰</span>
              </div>
              <span className="text-xs text-amber-700 dark:text-amber-400 font-medium uppercase tracking-wider">
                Tuition Fee ({tuitionKpi?.year ?? "—"})
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-amber-900 dark:text-amber-100">
                {tuitionKpi
                  ? new Intl.NumberFormat("en-US", {
                      style: "currency",
                      currency: "USD",
                      maximumFractionDigits: 0,
                    }).format(tuitionKpi.current)
                  : "N/A"}
              </span>
              <TrendArrow delta={tuitionKpi?.delta} />
            </div>
            {tuitionKpi?.prevYear != null && (
              <div className="mt-1 text-sm text-amber-600/80 dark:text-amber-400/60">
                vs {tuitionKpi.prevYear}
              </div>
            )}
          </div>

          {/* Graduation KPI */}
          <div className="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-xl p-5 border border-emerald-200/50 dark:border-emerald-700/30 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center">
                <span className="text-emerald-600 dark:text-emerald-400">🎓</span>
              </div>
              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium uppercase tracking-wider">
                Graduation Rate ({gradKpi?.year ?? "—"})
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-900 dark:text-emerald-100">
                {gradKpi ? `${(gradKpi.current * 100).toFixed(1)}%` : "N/A"}
              </span>
              <TrendArrow delta={gradKpi?.delta} />
            </div>
            {gradKpi?.prevYear != null && (
              <div className="mt-1 text-sm text-emerald-600/80 dark:text-emerald-400/60">
                vs {gradKpi.prevYear}
              </div>
            )}
          </div>

          {/* Admission KPI */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl p-5 border border-blue-200/50 dark:border-blue-700/30 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center">
                <span className="text-blue-600 dark:text-blue-400">📋</span>
              </div>
              <span className="text-xs text-blue-700 dark:text-blue-400 font-medium uppercase tracking-wider">
                Admission Rate ({admitKpi?.year ?? "—"})
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-blue-900 dark:text-blue-100">
                {admitKpi ? `${(admitKpi.current * 100).toFixed(1)}%` : "N/A"}
              </span>
              <TrendArrow delta={admitKpi?.delta} />
            </div>
            {admitKpi?.prevYear != null && (
              <div className="mt-1 text-sm text-blue-600/80 dark:text-blue-400/60">
                vs {admitKpi.prevYear}
              </div>
            )}
          </div>
        </div>

        {/* Charts Section */}
        {years.length ? (
          <div className="bg-white/60 dark:bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-700/40 p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1.5 h-8 bg-gradient-to-b from-violet-500 to-cyan-500 rounded-full" />
              <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Analytics & Trends</h2>
            </div>
            
            <ChartLayout leftWidth={0.6} baseHeight={360} gapRem={1}>
              <ChartLayout.Panel side="left" heightRatio={0.8}>
                {(height) =>
                  years.length && hasActualData(tuitionData, years) ? (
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No tuition data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>

              <ChartLayout.Panel side="right" heightRatio={0.5}>
                {(height) =>
                  years.length && hasActualData(enrollData, years) ? (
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No enrollment data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>

              <ChartLayout.Panel side="right" heightRatio={0.5}>
                {(height) =>
                  years.length && hasActualData(gradData, years) ? (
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No graduation rate data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>

              <ChartLayout.Panel side="right" heightRatio={0.7}>
                {(height) =>
                  years.length && (hasActualData(sat_math_25th, years) || hasActualData(sat_rw_25th, years)) ? (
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No SAT data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>

              <ChartLayout.Panel side="right" heightRatio={0.7}>
                {(height) =>
                  years.length && (hasActualData(act_comp_25th, years) || hasActualData(act_eng_25th, years)) ? (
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No ACT data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>

              <ChartLayout.Panel side="left" heightRatio={0.8}>
                {(height) =>
                  years.length &&
                  hasActualData(femaleData, years) ? (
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No gender composition data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>

              <ChartLayout.Panel side="left" heightRatio={1}>
                {(height) =>
                  hasActualData(totalApplicants, years) ? (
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No application/admission data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>

              <ChartLayout.Panel side="right" heightRatio={0.8}>
                {(height) =>
                  hasActualDataByYear(degreePieDataByYear) && degreePieYearOptions.length ? (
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No degree composition data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>

              <ChartLayout.Panel side="left" heightRatio={0.9}>
                {(height) =>
                  years.length &&
                  hasActualDataByYear(fteDivergingDataByYear) ? (
                    <ApexChart
                      type="bar"
                      title="Core Revenues vs Expenses per FTE"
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No revenue/expense per FTE data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>   

              <ChartLayout.Panel side="right" heightRatio={0.5}>
                {(height) =>
                  hasActualDataByYear(library_item) ? (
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
                    <div className="flex items-center justify-center h-full text-slate-400">
                      No library item data available.
                    </div>
                  )
                }
              </ChartLayout.Panel>

            </ChartLayout>
          </div>
        ) : (
          <div className="bg-white/60 dark:bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-700/40 p-12 text-center">
            <svg className="w-16 h-16 text-slate-300 dark:text-slate-600 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <p className="text-slate-500 dark:text-slate-400 text-lg">No time series available for this institution.</p>
          </div>
        )}
      </div>
    </div>
  );
}
