"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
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

type InstBundle = {
  unitid: number;
  name: string;
  years: number[];
  features: Record<string, (number | null)[]>;
};

const hasData = (arr: (number | null)[] | null | undefined) =>
  !!arr && arr.some((v) => v != null);

const zeroToNull = (arr: (number | null)[] | null | undefined) =>
  arr ? arr.map((v) => (v === 0 ? null : v)) : null;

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

  useEffect(() => {
    if (!unitidStrings.length) {
      setBundles([]);
      return;
    }

    setLoading(true);
    setError(null);

    Promise.all(
      unitidStrings.map(async (idStr) => {
        const uid = Number(idStr);
        if (!Number.isFinite(uid)) {
          throw new Error(`Invalid unitid: ${idStr}`);
        }

        const [headerRes, featuresRes] = await Promise.all([
          fetch(`/api/institutions/${uid}`).then((r) => r.json()),
          fetch(`/api/institutions/${uid}/features`).then((r) => r.json()),
        ]);

        const f = featuresRes as FeatureResp;

        return {
          unitid: uid,
          name: (headerRes as HeaderResp)?.name ?? String(uid),
          years: f.years ?? [],
          features: f.features ?? {},
        } satisfies InstBundle;
      }),
    )
      .then((res) => {
        setBundles(res);
      })
      .catch((e: any) => {
        setError(
          `Failed to load comparison data: ${e?.message ?? String(e)}`,
        );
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
            : Math.round(a * (pctAdmitted[i] as number)),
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
                a *
                  (pctAdmitted[i] as number) *
                  (pctEnrolled[i] as number),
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

    // assume each bundle has the same years array, like before
    const years = bundles[0].years ?? [];
    const dataByYear: Record<string, { categories: (string | number)[]; series: any[] }> = {};

    years.forEach((year, idx) => {
      const categories: string[] = [];
      const rwVals: (number | null)[] = [];
      const mathVals: (number | null)[] = [];

      bundles.forEach((b) => {
        const rw25Arr = zeroToNull(b.features["25th_pct_sat_rw"]);
        const rw75Arr = zeroToNull(b.features["75th_pct_sat_rw"]);
        const m25Arr = zeroToNull(b.features["25th_pct_sat_math"]);
        const m75Arr = zeroToNull(b.features["75th_pct_sat_math"]);

        if (!rw25Arr || !rw75Arr || !m25Arr || !m75Arr) return;

        const rw25 = rw25Arr[idx];
        const rw75 = rw75Arr[idx];
        const m25 = m25Arr[idx];
        const m75 = m75Arr[idx];

        const medianRW =
          rw25 != null && rw75 != null ? (rw25 + rw75) / 2 : null;
        const medianMath =
          m25 != null && m75 != null ? (m25 + m75) / 2 : null;

        // skip institution entirely if we have no data for that year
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
      <div className="p-6 text-sm text-gray-600">
        No institutions specified. Please go back to the comparing page and
        choose at least two institutions.
      </div>
    );
  }

  if (loading && !bundles.length) {
    return (
      <div className="p-6 text-sm text-gray-500">
        Loading comparison data…
      </div>
    );
  }

  const anyYears =
    tuitionMulti.years.length ||
    enrollMulti.years.length ||
    gradMulti.years.length;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-semibold dark:text-gray-300">Institution Comparison</h1>

      <div className="text-xs text-gray-600 dark:text-gray-400">
        Comparing:&nbsp;
        {bundles.map((b, i) => (
          <span key={b.unitid}>
            {i > 0 && ", "}
            <span className="font-semibold">{b.name}</span>
          </span>
        ))}
      </div>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {!anyYears ? (
        <div className="text-sm text-gray-500">
          No time series data found for the selected institutions.
        </div>
      ) : (
        <ChartLayout leftWidth={0.6} baseHeight={360} gapRem={1}>
          {/* Tuition comparison */}
          <ChartLayout.Panel side="left" heightRatio={0.8}>
            {(height) =>
              hasData(tuitionMulti.series.flatMap((s) => s.data)) ? (
                <ApexChart
                  type="area"
                  title="Tuition & Fees Over Time (Comparison)"
                  categories={tuitionMulti.years}
                  series={tuitionMulti.series}
                  height={height}
                  colors={tuitionMulti.series.map(
                    (s) => instColorMap[s.name] ?? "#3B82F6",
                  )}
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
              hasData(enrollMulti.series.flatMap((s) => s.data)) ? (
                <ApexChart
                  type="area"
                  title="Total Enrollment Over Time (Comparison)"
                  categories={enrollMulti.years}
                  series={enrollMulti.series}
                  height={height}
                  colors={tuitionMulti.series.map(
                    (s) => instColorMap[s.name] ?? "#3B82F6",
                  )}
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
              hasData(gradMulti.series.flatMap((s) => s.data)) ? (
                <ApexChart
                  type="area"
                  title="Graduation Rate Over Time (Comparison)"
                  categories={gradMulti.years}
                  series={gradMulti.series}
                  height={height}
                  colors={tuitionMulti.series.map(
                    (s) => instColorMap[s.name] ?? "#3B82F6",
                  )}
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
              hasData(femaleMulti.series.flatMap((s) => s.data)) ? (
                <ApexChart
                  type="area"
                  title="Female Enrollment Share Over Time (Comparison)"
                  categories={femaleMulti.years}
                  series={femaleMulti.series}
                  height={height}
                  colors={tuitionMulti.series.map(
                    (s) => instColorMap[s.name] ?? "#3B82F6",
                  )}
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
