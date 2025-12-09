"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import ApexChart from "@/components/charts/ApexChart";
import ChartLayout from "@/components/charts/ChartLayout";

type InstBundle = {
  unitid: number;
  name: string;
  city?: string;
  state?: string;
  level?: string;
  control?: string;
  years: number[];
  features: Record<string, (number | null)[]>;
};

type BatchResponse = {
  institutions: InstBundle[];
};

const hasData = (arr: (number | null)[] | null | undefined) =>
  !!arr && arr.some((v) => v != null);

const zeroToNull = (arr: (number | null)[] | null | undefined) =>
  arr ? arr.map((v) => (v === 0 ? null : v)) : null;

const ACTUAL_MAX_YEAR = 2023;

type MultiVar = {
  years: number[];
  series: { name: string; data: (number | null)[] }[];
};

function splitActualPred(
  multi: MultiVar,
  colorMap: Record<string, string>,
) {
  const dashArray: number[] = [];
  const colors: string[] = [];
  const series: { name: string; data: (number | null)[] }[] = [];
  const legendItems: string[] = [];
  const legendColors: string[] = [];

  multi.series.forEach((s) => {
    const color = colorMap[s.name] ?? "#3B82F6";
    legendItems.push(s.name);
    legendColors.push(color);

    const actualData = multi.years.map((y, i) =>
      y <= ACTUAL_MAX_YEAR ? s.data[i] ?? null : null,
    );

    const lastActualIdx = [...multi.years]
      .map((y, idx) => ({ y, idx }))
      .filter(({ y }) => y <= ACTUAL_MAX_YEAR)
      .reverse()
      .find(({ idx }) => s.data[idx] != null)?.idx;

    const lastActualVal =
      lastActualIdx !== undefined ? s.data[lastActualIdx] ?? null : null;

    const predData = multi.years.map((y, i) => {
      if (y > ACTUAL_MAX_YEAR) return s.data[i] ?? null;
      if (y === ACTUAL_MAX_YEAR) return lastActualVal ?? null; // bridge to avoid gaps
      return null;
    });

    const hasPred = multi.years.some(
      (y, i) => y > ACTUAL_MAX_YEAR && s.data[i] != null,
    );

    // always push actual
    series.push({ name: s.name, data: actualData });
    colors.push(color);
    dashArray.push(0);

    if (hasPred) {
      series.push({ name: s.name, data: predData });
      colors.push(color);
      dashArray.push(6);
    }
  });

  return { years: multi.years, series, colors, dashArray, legendItems, legendColors };
}

function buildMultiVarSeries(
  bundles: InstBundle[],
  getSeries: (b: InstBundle) => (number | null)[] | null | undefined,
): { years: number[]; series: { name: string; data: (number | null)[] }[] } {
  const yearSet = new Set<number>();

  for (const b of bundles) {
    b.years.forEach((y) => yearSet.add(y));
  }

  const years = Array.from(yearSet).sort((a, b) => a - b);

  const series = bundles.map((b) => {
    const values = getSeries(b) ?? [];
    const map = new Map<number, number | null>();

    b.years.forEach((y, idx) => {
      map.set(y, values[idx] ?? null);
    });

    return {
      name: b.name,
      data: years.map((y) => map.get(y) ?? null),
    };
  });

  return { years, series };
}

export default function ComparingViewClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const idsParam = searchParams.get("ids") ?? "";
  const unitidStrings = idsParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const [bundles, setBundles] = useState<InstBundle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const INST_COLOR_PALETTE = [
    "#2563EB", // blue
    "#DC2626", // red
    "#16A34A", // green
    "#9333EA", // purple
    "#F97316", // orange
    "#0891B2", // teal
    "#E11D48", // pink
    "#4B5563", // gray
  ];

  const instColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    bundles.forEach((b, idx) => {
      map[b.name] = INST_COLOR_PALETTE[idx % INST_COLOR_PALETTE.length];
    });
    return map;
  }, [bundles]);

  // Use batch endpoint for faster loading - single API call instead of multiple
  useEffect(() => {
    if (!unitidStrings.length) {
      setBundles([]);
      return;
    }

    setLoading(true);
    setError(null);

    fetch(`/api/institutions/batch?ids=${encodeURIComponent(unitidStrings.join(","))}`)
      .then((r) => r.json())
      .then((data: BatchResponse) => {
        const validBundles = data.institutions.filter(
          (inst) => inst.name && inst.years?.length
        );
        setBundles(validBundles);
        
        if (!validBundles.length) {
          setError("No valid data found for the selected institutions.");
        }
      })
      .catch((e: Error) => {
        setError(`Failed to load comparison data: ${e?.message ?? String(e)}`);
      })
      .finally(() => setLoading(false));
  }, [idsParam]);


  const tuitionMulti = useMemo(
    () =>
      buildMultiVarSeries(bundles, (b) => b.features["tuition_fee"] ?? null),
    [bundles],
  );

  const enrollMulti = useMemo(
    () =>
      buildMultiVarSeries(
        bundles,
        (b) => b.features["total_enrollment"] ?? null,
      ),
    [bundles],
  );

  const gradMulti = useMemo(
    () =>
      buildMultiVarSeries(
        bundles,
        (b) => b.features["graduation_rate_pct"] ?? null,
      ),
    [bundles],
  );

  const femaleMulti = useMemo(
    () =>
      buildMultiVarSeries(
        bundles,
        (b) => b.features["female_percentage"] ?? null,
      ),
    [bundles],
  );

  const tuitionSplit = useMemo(
    () => splitActualPred(tuitionMulti, instColorMap),
    [tuitionMulti, instColorMap],
  );
  const enrollSplit = useMemo(
    () => splitActualPred(enrollMulti, instColorMap),
    [enrollMulti, instColorMap],
  );
  const gradSplit = useMemo(
    () => splitActualPred(gradMulti, instColorMap),
    [gradMulti, instColorMap],
  );
  const femaleSplit = useMemo(
    () => splitActualPred(femaleMulti, instColorMap),
    [femaleMulti, instColorMap],
  );

  const applicantsMulti = useMemo(
    () =>
      buildMultiVarSeries(
        bundles,
        (b) => b.features["total_num_applicant"] ?? null,
      ),
    [bundles],
  );

  const admittedMulti = useMemo(
    () =>
      buildMultiVarSeries(bundles, (b) => {
        const totalApplicants = b.features["total_num_applicant"];
        const pctAdmitted = b.features["total_percent_admitted"];
        if (!totalApplicants || !pctAdmitted) return null;

        return totalApplicants.map((a, i) =>
          a == null || pctAdmitted[i] == null
            ? null
            : Math.round(a * (pctAdmitted[i] as number) / 100),
        );
      }),
    [bundles],
  );

  const enrolledMulti = useMemo(
    () =>
      buildMultiVarSeries(bundles, (b) => {
        const totalApplicants = b.features["total_num_applicant"];
        const pctAdmitted = b.features["total_percent_admitted"];
        const pctEnrolled = b.features["total_percent_admitted_enrolled"];
        if (!totalApplicants || !pctAdmitted || !pctEnrolled) return null;

        return totalApplicants.map((a, i) =>
          a == null ||
          pctAdmitted[i] == null ||
          pctEnrolled[i] == null
            ? null
            : Math.round(
                (a *
                  (pctAdmitted[i] as number) *
                  (pctEnrolled[i] as number)) / 10000,
              ),
        );
      }),
    [bundles],
  );

  // admissions combined series (3 per institution) – still used for hasData checks if needed
  const admissionsSeries = useMemo(() => {
    if (!applicantsMulti.years.length) return [];
    const s: { name: string; data: (number | null)[] }[] = [];

    applicantsMulti.series.forEach((instSeries, idx) => {
      s.push({
        name: `${instSeries.name} - Applicants`,
        data: instSeries.data,
      });

      const admitted = admittedMulti.series[idx];
      if (admitted) {
        s.push({
          name: `${instSeries.name} - Admitted (est.)`,
          data: admitted.data,
        });
      }

      const enrolled = enrolledMulti.series[idx];
      if (enrolled) {
        s.push({
          name: `${instSeries.name} - Enrolled (est.)`,
          data: enrolled.data,
        });
      }
    });

    return s;
  }, [applicantsMulti, admittedMulti, enrolledMulti]);

  const satAreaByYear = useMemo(() => {
    if (!bundles.length) {
      return {
        years: [],
        dataByYear: {} as Record<string, { categories: (string | number)[]; series: any[] }>,
      };
    }

    const yearSet = new Set<number>();
    bundles.forEach((b) => b.years.forEach((y) => yearSet.add(y)));
    const years = Array.from(yearSet).sort((a, b) => a - b);

    const dataByYear: Record<string, { categories: (string | number)[]; series: any[] }> = {};

    years.forEach((year) => {
      const categories: string[] = [];
      const rwVals: (number | null)[] = [];
      const mathVals: (number | null)[] = [];

      bundles.forEach((b) => {
        const rw25Arr = zeroToNull(b.features["25th_pct_sat_rw"]);
        const rw75Arr = zeroToNull(b.features["75th_pct_sat_rw"]);
        const m25Arr = zeroToNull(b.features["25th_pct_sat_math"]);
        const m75Arr = zeroToNull(b.features["75th_pct_sat_math"]);

        if (!rw25Arr || !rw75Arr || !m25Arr || !m75Arr) return;

        const idx = b.years.indexOf(year);
        const rw25 = idx >= 0 ? rw25Arr[idx] : null;
        const rw75 = idx >= 0 ? rw75Arr[idx] : null;
        const m25 = idx >= 0 ? m25Arr[idx] : null;
        const m75 = idx >= 0 ? m75Arr[idx] : null;

        const medianRW =
          rw25 != null && rw75 != null ? (rw25 + rw75) / 2 : null;
        const medianMath =
          m25 != null && m75 != null ? (m25 + m75) / 2 : null;

        if (medianRW == null && medianMath == null) return;

        categories.push(b.name);
        rwVals.push(medianRW);
        mathVals.push(medianMath);
      });

      if (categories.length) {
        dataByYear[String(year)] = {
          categories,
          series: [
            {
              name: "SAT RW (median est.)",
              data: rwVals,
            },
            {
              name: "SAT Math (median est.)",
              data: mathVals,
            },
          ],
        };
      }
    });

    return { years, dataByYear };
  }, [bundles]);



  const actAreaByYear = useMemo(() => {
    if (!bundles.length) {
      return {
        years: [],
        dataByYear: {} as Record<string, { categories: (string | number)[]; series: any[] }>,
      };
    }

    const years = bundles[0].years ?? [];
    const dataByYear: Record<string, { categories: (string | number)[]; series: any[] }> = {};

    years.forEach((year, idx) => {
      const categories: string[] = [];
      const compVals: (number | null)[] = [];
      const engVals: (number | null)[] = [];

      bundles.forEach((b) => {
        const c25Arr = zeroToNull(b.features["25th_pct_act_comp"]);
        const c75Arr = zeroToNull(b.features["75th_pct_act_comp"]);
        const e25Arr = zeroToNull(b.features["25th_pct_act_eng"]);
        const e75Arr = zeroToNull(b.features["75th_pct_act_eng"]);

        const c25 = c25Arr?.[idx] ?? null;
        const c75 = c75Arr?.[idx] ?? null;
        const e25 = e25Arr?.[idx] ?? null;
        const e75 = e75Arr?.[idx] ?? null;

        const medianComp =
          c25 != null && c75 != null ? (c25 + c75) / 2 : null;
        const medianEng =
          e25 != null && e75 != null ? (e25 + e75) / 2 : null;

        // skip institution for that year if no ACT data
        if (medianComp == null && medianEng == null) return;

        categories.push(b.name);
        compVals.push(medianComp);
        engVals.push(medianEng);
      });

      if (categories.length) {
        dataByYear[String(year)] = {
          categories,
          series: [
            {
              name: "ACT Composite (median est.)",
              data: compVals,
            },
            {
              name: "ACT English (median est.)",
              data: engVals,
            },
          ],
        };
      }
    });

    return { years, dataByYear };
  }, [bundles]);




  const admissionsByYear = useMemo(() => {
    const years = applicantsMulti.years;
    const dataByYear: Record<
      string,
      { categories: (string | number)[]; series: any[] }
    > = {};

    years.forEach((year, yearIdx) => {
      const categories: string[] = [];
      const applicants: (number | null)[] = [];
      const admittedVals: (number | null)[] = [];
      const enrolledVals: (number | null)[] = [];

      bundles.forEach((b, instIdx) => {
        const a =
          applicantsMulti.series[instIdx]?.data[yearIdx] ?? null;
        const ad =
          admittedMulti.series[instIdx]?.data[yearIdx] ?? null;
        const en =
          enrolledMulti.series[instIdx]?.data[yearIdx] ?? null;

        if (a == null && ad == null && en == null) return;

        categories.push(b.name);
        applicants.push(a);
        admittedVals.push(ad);
        enrolledVals.push(en);
      });

      if (categories.length) {
        dataByYear[String(year)] = {
          categories,
          series: [
            { name: "Applicants", data: applicants },
            { name: "Admitted (est.)", data: admittedVals },
            { name: "Enrolled (est.)", data: enrolledVals },
          ],
        };
      }
    });

    return { years, dataByYear };
  }, [applicantsMulti, admittedMulti, enrolledMulti, bundles]);

  if (!unitidStrings.length) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">No Institutions Selected</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Go back to the comparing page and select at least two institutions.
            </p>
          </div>
          <button
            onClick={() => router.push("/comparing")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Select Institutions
          </button>
        </div>
      </div>
    );
  }

  if (loading && !bundles.length) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-full border-4 border-indigo-200 dark:border-indigo-900"></div>
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-indigo-600 animate-spin"></div>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Loading Comparison</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Fetching data for {unitidStrings.length} institutions...
            </p>
          </div>
        </div>
      </div>
    );
  }

  const anyYears =
    tuitionMulti.years.length ||
    enrollMulti.years.length ||
    gradMulti.years.length;

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header Section */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-6 shadow-xl">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48cGF0aCBkPSJNMzYgMzRjMC0yLjIgMS44LTQgNC00czQgMS44IDQgNC0xLjggNC00IDQtNC0xLjgtNC00eiIvPjwvZz48L2c+PC9zdmc+')] opacity-30"></div>
        <div className="relative flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push("/comparing")}
              className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur hover:bg-white/30 flex items-center justify-center transition-colors"
            >
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">Institution Comparison</h1>
              <p className="text-white/80 text-sm mt-1">
                Comparing {bundles.length} institutions side by side
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Institution Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {bundles.map((b, idx) => (
          <div
            key={b.unitid}
            className="relative rounded-xl border bg-white dark:bg-gray-900 p-4 shadow-sm hover:shadow-md transition-shadow"
            style={{ borderColor: INST_COLOR_PALETTE[idx % INST_COLOR_PALETTE.length] + "40" }}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-lg flex-shrink-0"
                style={{ backgroundColor: INST_COLOR_PALETTE[idx % INST_COLOR_PALETTE.length] }}
              >
                {idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm truncate" title={b.name}>
                  {b.name}
                </h3>
                {b.city && b.state && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {b.city}, {b.state}
                  </p>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                    {b.years.length} years of data
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 px-4 py-3">
          <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/50 flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <span className="text-sm text-red-700 dark:text-red-300">{error}</span>
        </div>
      )}

      {!anyYears ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">No Time Series Data</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-md">
            The selected institutions don&apos;t have historical data available for comparison.
          </p>
        </div>
      ) : (
        <ChartLayout leftWidth={0.6} baseHeight={360} gapRem={1}>
          {/* Tuition comparison */}
          <ChartLayout.Panel side="left" heightRatio={0.8}>
            {(height) =>
              hasData(tuitionSplit.series.flatMap((s) => s.data)) ? (
                <ApexChart
                  type="area"
                  title="Tuition & Fees Over Time (Comparison)"
                  categories={tuitionSplit.years}
                  series={tuitionSplit.series}
                  height={height}
                  colors={tuitionSplit.colors}
                  dashArray={tuitionSplit.dashArray}
                  customLegendItems={tuitionSplit.legendItems}
                  customLegendColors={tuitionSplit.legendColors}
                  connectNullData
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              ) : (
                <div className="text-xs text-gray-400">
                  No tuition data available for comparison.
                </div>
              )
            }
          </ChartLayout.Panel>
          <ChartLayout.Panel side="right" heightRatio={0.7}>
            {(height) =>
              hasData(enrollSplit.series.flatMap((s) => s.data)) ? (
                <ApexChart
                  type="area"
                  title="Total Enrollment Over Time (Comparison)"
                  categories={enrollSplit.years}
                  series={enrollSplit.series}
                  height={height}
                  colors={enrollSplit.colors}
                  dashArray={enrollSplit.dashArray}
                  customLegendItems={enrollSplit.legendItems}
                  customLegendColors={enrollSplit.legendColors}
                  connectNullData
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              ) : (
                <div className="text-xs text-gray-400">
                  No enrollment data available for comparison.
                </div>
              )
            }
          </ChartLayout.Panel>

          <ChartLayout.Panel side="right" heightRatio={0.8}>
            {(height) =>
              hasData(gradSplit.series.flatMap((s) => s.data)) ? (
                <ApexChart
                  type="area"
                  title="Graduation Rate Over Time (Comparison)"
                  categories={gradSplit.years}
                  series={gradSplit.series}
                  height={height}
                  colors={gradSplit.colors}
                  dashArray={gradSplit.dashArray}
                  customLegendItems={gradSplit.legendItems}
                  customLegendColors={gradSplit.legendColors}
                  connectNullData
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return `${(val * 100).toFixed(1)}%`;
                  }}
                />
              ) : (
                <div className="text-xs text-gray-400">
                  No graduation rate data available for comparison.
                </div>
              )
            }
          </ChartLayout.Panel>

          <ChartLayout.Panel side="right" heightRatio={0.7}>
            {(height) => {
              const hasSat =
                satAreaByYear.years.length &&
                Object.keys(satAreaByYear.dataByYear).length;

              if (!hasSat) {
                return (
                  <div className="text-sm text-gray-400">
                    No SAT data available for comparison.
                  </div>
                );
              }

              return (
                <ApexChart
                  type="bar"
                  title="SAT by Institution"
                  categories={[]}
                  series={[]}
                  height={height}
                  yearOptions={satAreaByYear.years}
                  dataByYear={satAreaByYear.dataByYear}
                  truncateCategoryLabels
                  maxCategoryLabelLength={8}
                  showZeroLine
                  hideXAxisLabels={false}
                  colors={["#2563EB", "#F97316"]}
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              );
            }}
          </ChartLayout.Panel>


          <ChartLayout.Panel side="right" heightRatio={0.7}>
            {(height) => {
              const hasAct =
                actAreaByYear.years.length &&
                Object.keys(actAreaByYear.dataByYear).length;

              if (!hasAct) {
                return (
                  <div className="text-sm text-gray-400">
                    No ACT data available for comparison.
                  </div>
                );
              }

              return (
                <ApexChart
                  type="bar"
                  title="ACT by Institution"
                  categories={[]}
                  series={[]}
                  height={height}
                  yearOptions={actAreaByYear.years}
                  dataByYear={actAreaByYear.dataByYear}
                  truncateCategoryLabels
                  maxCategoryLabelLength={8}
                  colors={["#16A34A", "#e0d314e2"]}
                  showZeroLine
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              );
            }}
          </ChartLayout.Panel>


          <ChartLayout.Panel side="left" heightRatio={0.8}>
            {(height) =>
              hasData(femaleSplit.series.flatMap((s) => s.data)) ? (
                <ApexChart
                  type="area"
                  title="Female Enrollment Share Over Time (Comparison)"
                  categories={femaleSplit.years}
                  series={femaleSplit.series}
                  height={height}
                  colors={femaleSplit.colors}
                  dashArray={femaleSplit.dashArray}
                  customLegendItems={femaleSplit.legendItems}
                  customLegendColors={femaleSplit.legendColors}
                  connectNullData
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return `${(val * 100).toFixed(0)}%`;
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No gender composition data available for comparison.
                </div>
              )
            }
          </ChartLayout.Panel>

          <ChartLayout.Panel side="left" heightRatio={1}>
            {(height) => {
              const hasAdmissions =
                admissionsByYear.years.length &&
                Object.keys(admissionsByYear.dataByYear).length;

              return hasAdmissions ? (
                <ApexChart
                  type="bar"
                  title="Admissions Data by Year"
                  categories={[]}
                  series={[]}
                  height={height}
                  yearOptions={admissionsByYear.years}
                  dataByYear={admissionsByYear.dataByYear}
                  truncateCategoryLabels
                  stacked={false}
                  showZeroLine
                  // colors={tuitionMulti.series.map(
                  //   (s) => instColorMap[s.name] ?? "#3B82F6",
                  // )}
                  colors={["#3B82F6","#3bf64eff","#f6953bff"]}
                  yFormatter={(val: number) => {
                    if (val == null || Number.isNaN(val)) return "";
                    return new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(val);
                  }}
                />
              ) : (
                <div className="text-sm text-gray-400">
                  No application/admission data available for comparison.
                </div>
              );
            }}
          </ChartLayout.Panel>
        </ChartLayout>
      )}
    </div>
  );
}
