// src/app/(dashboard)/institution/[unitid]/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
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


const hasData = (
  input:
    | (number | null | undefined)[]
    | Record<string, { series: (number | null)[]; categories?: string[] }>
    | null
    | undefined
) => {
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

// compute KPI current/previous/delta given an aligned data array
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

  const zero_to_null = (arr: (number | null)[] | null) =>
    arr ? arr.map((v) => (v === 0 ? null : v)) : null;

  const tuitionData = extract("tuition_fee");

  const avgPublicTuition = [
    15628, 16188, 16766, 17238, 17794,
    18381, 18836, 19372, 19875, 20401
  ];

  // Private Non-Profit & For-Profit — national avg
  const avgPrivateTuition = [
    35995, 37422, 39016, 40922, 42673,
    44314, 45564, 45827, 47570, 49320
  ];

  // Align to available years, trim if needed
  const avgPublicPlot =
    yearsCount <= avgPublicTuition.length
      ? avgPublicTuition.slice(0, yearsCount)
      : avgPublicTuition;

  const avgPrivatePlot =
    yearsCount <= avgPrivateTuition.length
      ? avgPrivateTuition.slice(0, yearsCount)
      : avgPrivateTuition;

  // Normalize control type
  const isPublic =
    header?.control?.toLowerCase() === "public" ||
    header?.control?.toLowerCase() === "public institution";

  const isPrivate =
    header?.control?.toLowerCase().includes("private");
      
  const enrollData = extract("total_enrollment");
  const gradData = extract("graduation_rate_pct");
  const femaleData = extract("female_percentage");
  const maleData = femaleData
    ? femaleData.map((v) => (v == null ? null : 1 - v))
    : null;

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

    // degree composition pie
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

  // 3 time-series KPIs from last year vs previous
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
      {/* ---------- KPI HEADER SECTION ---------- */}
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">

        {/* Left: large block with institution + top concepts + h/i10 */}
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

        {/* Right: 4 small research KPI blocks (2x2 grid) */}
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



      {/* ---------- CHART SECTION (unchanged, now below KPIs) ---------- */}
      {years.length ? (
        <ChartLayout leftWidth={0.6} baseHeight={360} gapRem={1}>
          {/* Tuition */}
          <ChartLayout.Panel side="left" heightRatio={0.8}>
            {(height) =>
              years.length && hasData(tuitionData) ? (
                <ApexChart
                  type="area"
                  title="Tuition & Fees Over Time"
                  categories={years}
                  series={[
                    {
                      name: "Tuition & Fees",
                      data: tuitionData ?? [],
                    },
                    ...(isPublic
                      ? [
                          {
                            name: "Avg Public Tuition",
                            data: avgPublicPlot,
                          },
                        ]
                      : isPrivate
                      ? [
                          {
                            name: "Avg Private Tuition",
                            data: avgPrivatePlot,
                          },
                        ]
                      : [
                          // fallback if unknown control
                          { name: "Avg Public Tuition", data: avgPublicPlot },
                          { name: "Avg Private Tuition", data: avgPrivatePlot },
                        ]),
                  ]}
                  height={height}
                  colors={["#FE9900", ...(isPublic ? ["#7DDA58"] : isPrivate ? ["#1D4ED8"] : ["#7DDA58", "#1D4ED8"])]}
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
                  series={[
                    {
                      name: "Total Enrollment",
                      data: enrollData ?? [],
                    },
                  ]}
                  height={height}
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
                  colors={["#4F46E5"]}
                  series={[
                    {
                      name: "Graduation Rate (%)",
                      data: gradData ?? [],
                    },
                  ]}
                  height={height}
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
                  series={[
                    {
                      name: "SAT Math 25th",
                      data: zero_to_null(sat_math_25th) ?? [],
                    },
                    {
                      name: "SAT Math 75th",
                      data: zero_to_null(sat_math_75th) ?? [],
                    },
                    {
                      name: "SAT RW 25th",
                      data: zero_to_null(sat_rw_25th) ?? [],
                    },
                    {
                      name: "SAT RW 75th",
                      data: zero_to_null(sat_rw_75th) ?? [],
                    },
                  ]}
                  height={height}
                  colors={["#3B82F6", "#93C5FD", "#F59E0B", "#FCD34D"]}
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
                  series={[
                    {
                      name: "ACT Comp 25th",
                      data: zero_to_null(act_comp_25th) ?? [],
                    },
                    {
                      name: "ACT Comp 75th",
                      data: zero_to_null(act_comp_75th) ?? [],
                    },
                    {
                      name: "ACT Eng 25th",
                      data: zero_to_null(act_eng_25th) ?? [],
                    },
                    {
                      name: "ACT Eng 75th",
                      data: zero_to_null(act_eng_75th) ?? [],
                    },
                  ]}
                  height={height}
                  colors={["#10B981", "#6EE7B7", "#8B5CF6", "#C4B5FD"]}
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
                  series={[
                    { name: "Female (%)", data: femaleData ?? [] },
                    { name: "Male (%)", data: maleData ?? [] },
                  ]}
                  height={height}
                  colors={["#7DDA58", "#5DE2E7"]}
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
                  colors={["#3B82F6", "#10B981", "#F59E0B"]}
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
                  colors={[
                    "#3B82F6", // BS 1st
                    "#93C5FD", // BS 2nd
                    "#10B981", // MS 1st
                    "#6EE7B7", // MS 2nd
                    "#F59E0B", // PhD 1st
                    "#FCD34D", // PhD 2nd
                  ]}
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
                  colors={["#3B82F6"]}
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
                  colors={[
                    "#3B82F6",
                    "#ba7c00ff",
                  ]}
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
