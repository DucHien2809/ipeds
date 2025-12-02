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

// simple numeric hasData
const hasData = (arr: (number | null)[] | null | undefined) =>
  !!arr && arr.some((v) => v != null);

const zeroToNull = (arr: (number | null)[] | null | undefined) =>
  arr ? arr.map((v) => (v === 0 ? null : v)) : null;

// ---------- helper to build multi-inst aligned series ----------

// getSeries: given a bundle, return the array for that variable (aligned to bundle.years)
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

  // ---------- multi-series builders for each metric ----------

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

  // gender: just compare female share (keeps chart readable)
  const femaleMulti = useMemo(
    () =>
      buildMultiVarSeries(
        bundles,
        (b) => b.features["female_percentage"] ?? null,
      ),
    [bundles],
  );

  const satTotal25Multi = useMemo(
    () =>
      buildMultiVarSeries(bundles, (b) => {
        const m25 = zeroToNull(b.features["25th_pct_sat_math"]);
        const rw25 = zeroToNull(b.features["25th_pct_sat_rw"]);
        if (!m25 || !rw25) return null;

        return m25.map((m, i) =>
          m == null || rw25[i] == null ? null : m + (rw25[i] as number),
        );
      }),
    [bundles],
  );

  const satTotal75Multi = useMemo(
    () =>
      buildMultiVarSeries(bundles, (b) => {
        const m75 = zeroToNull(b.features["75th_pct_sat_math"]);
        const rw75 = zeroToNull(b.features["75th_pct_sat_rw"]);
        if (!m75 || !rw75) return null;

        return m75.map((m, i) =>
          m == null || rw75[i] == null ? null : m + (rw75[i] as number),
        );
      }),
    [bundles],
  );

  // ACT multi chart
  const actComp25Multi = useMemo(
    () =>
      buildMultiVarSeries(bundles, (b) =>
        zeroToNull(b.features["25th_pct_act_comp"]),
      ),
    [bundles],
  );
  const actComp75Multi = useMemo(
    () =>
      buildMultiVarSeries(bundles, (b) =>
        zeroToNull(b.features["75th_pct_act_comp"]),
      ),
    [bundles],
  );
  const actEng25Multi = useMemo(
    () =>
      buildMultiVarSeries(bundles, (b) =>
        zeroToNull(b.features["25th_pct_act_eng"]),
      ),
    [bundles],
  );
  const actEng75Multi = useMemo(
    () =>
      buildMultiVarSeries(bundles, (b) =>
        zeroToNull(b.features["75th_pct_act_eng"]),
      ),
    [bundles],
  );

  // admissions inputs per institution (derived, then combined)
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

  const satBoxByYear = useMemo(() => {
    const years = satTotal25Multi.years; // already aligned with 75th
    const dataByYear: Record<
      string,
      { categories: (string | number)[]; series: any[] }
    > = {};

    years.forEach((year, yearIdx) => {
      const series: any[] = [];

      bundles.forEach((b, instIdx) => {
        const v25 =
          satTotal25Multi.series[instIdx]?.data[yearIdx] ?? null;
        const v75 =
          satTotal75Multi.series[instIdx]?.data[yearIdx] ?? null;

        if (v25 == null || v75 == null) return;

        const q1 = v25 as number;
        const q3 = v75 as number;
        const median = (q1 + q3) / 2;
        const iqr = q3 - q1;
        const min = Math.max(0, q1 - 1.5 * iqr);
        const max = q3 + 1.5 * iqr;

        series.push({
          name: b.name,
          color: instColorMap[b.name], // <– per-institution color
          data: [
            {
              x: "SAT Total",
              y: [min, q1, median, q3, max],
            },
          ],
        });
      });

      if (series.length) {
        dataByYear[String(year)] = {
          categories: ["SAT Total"],
          series,
        };
      }
    });

    return { years, dataByYear };
  }, [satTotal25Multi, satTotal75Multi, bundles, instColorMap]);

  const actBoxByYear = useMemo(() => {
    const yearSet = new Set<number>();
    actComp25Multi.years.forEach((y) => yearSet.add(y));
    actComp75Multi.years.forEach((y) => yearSet.add(y));
    actEng25Multi.years.forEach((y) => yearSet.add(y));
    actEng75Multi.years.forEach((y) => yearSet.add(y));

    const years = Array.from(yearSet).sort((a, b) => a - b);
    const dataByYear: Record<
      string,
      { categories: (string | number)[]; series: any[] }
    > = {};

    years.forEach((year) => {
      const idxC25 = actComp25Multi.years.indexOf(year);
      const idxC75 = actComp75Multi.years.indexOf(year);
      const idxE25 = actEng25Multi.years.indexOf(year);
      const idxE75 = actEng75Multi.years.indexOf(year);

      const series: any[] = [];

      bundles.forEach((b, instIdx) => {
        const points: {
          x: string;
          y: [number, number, number, number, number];
        }[] = [];

        // Composite
        const c25 =
          idxC25 === -1
            ? null
            : actComp25Multi.series[instIdx]?.data[idxC25] ?? null;
        const c75 =
          idxC75 === -1
            ? null
            : actComp75Multi.series[instIdx]?.data[idxC75] ?? null;

        if (c25 != null && c75 != null) {
          const q1 = c25 as number;
          const q3 = c75 as number;
          const median = (q1 + q3) / 2;
          const iqr = q3 - q1;
          const min = Math.max(0, q1 - 1.5 * iqr);
          const max = q3 + 1.5 * iqr;
          points.push({ x: "Composite", y: [min, q1, median, q3, max] });
        }

        // English
        const e25 =
          idxE25 === -1
            ? null
            : actEng25Multi.series[instIdx]?.data[idxE25] ?? null;
        const e75 =
          idxE75 === -1
            ? null
            : actEng75Multi.series[instIdx]?.data[idxE75] ?? null;

        if (e25 != null && e75 != null) {
          const q1 = e25 as number;
          const q3 = e75 as number;
          const median = (q1 + q3) / 2;
          const iqr = q3 - q1;
          const min = Math.max(0, q1 - 1.5 * iqr);
          const max = q3 + 1.5 * iqr;
          points.push({ x: "English", y: [min, q1, median, q3, max] });
        }

        if (points.length) {
          series.push({
            name: b.name,
            color: instColorMap[b.name], // <– per-institution color
            data: points,
          });
        }
      });

      if (series.length) {
        const hasComp = series.some((s) =>
          s.data.some((p: any) => p.x === "Composite"),
        );
        const hasEng = series.some((s) =>
          s.data.some((p: any) => p.x === "English"),
        );

        const categories: string[] = [];
        if (hasComp) categories.push("Composite");
        if (hasEng) categories.push("English");

        dataByYear[String(year)] = {
          categories,
          series,
        };
      }
    });

    return { years, dataByYear };
  }, [
    actComp25Multi,
    actComp75Multi,
    actEng25Multi,
    actEng75Multi,
    bundles,
    instColorMap,
  ]);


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

  // ---------- early returns ----------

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
      <h1 className="text-2xl font-semibold">Institution Comparison</h1>

      <div className="text-xs text-gray-600">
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

          {/* Enrollment comparison */}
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

          {/* Graduation rate comparison */}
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
                    // values assumed 0–1, show percentage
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

          {/* SAT comparison */}
          <ChartLayout.Panel side="right" heightRatio={0.7}>
            {(height) => {
              const hasSat =
                satBoxByYear.years.length &&
                Object.keys(satBoxByYear.dataByYear).length;

              if (!hasSat) {
                return (
                  <div className="text-sm text-gray-400">
                    No SAT data available for comparison.
                  </div>
                );
              }

              return (
                <ApexChart
                  type="boxPlot"
                  title="SAT Distribution by Institution"
                  categories={[]} // overridden by dataByYear
                  series={[]}      // overridden by dataByYear
                  height={height}
                  yearOptions={satBoxByYear.years}
                  hideLegend={true}
                  dataByYear={satBoxByYear.dataByYear}
                  hideXAxisLabels   // still hiding x-axis labels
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

          {/* ACT comparison*/}
          <ChartLayout.Panel side="right" heightRatio={0.7}>
            {(height) => {
              const hasAct =
                actBoxByYear.years.length &&
                Object.keys(actBoxByYear.dataByYear).length;

              if (!hasAct) {
                return (
                  <div className="text-sm text-gray-400">
                    No ACT data available for comparison.
                  </div>
                );
              }

              return (
                <ApexChart
                  type="boxPlot"
                  title="ACT Distribution by Institution"
                  categories={[]}
                  series={[]}
                  height={height}
                  yearOptions={actBoxByYear.years}
                  hideLegend={true}
                  dataByYear={actBoxByYear.dataByYear}
                  hideXAxisLabels   // you can set this to false if you want "Composite"/"English" visible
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

          {/* Gender comparison (Female %) */}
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

          {/* Admissions comparison */}
          <ChartLayout.Panel side="left" heightRatio={1}>
            {(height) => {
              const hasAdmissions =
                admissionsByYear.years.length &&
                Object.keys(admissionsByYear.dataByYear).length;

              return hasAdmissions ? (
                <ApexChart
                  type="bar"
                  title="Admissions Data by Year"
                  categories={[]} // overridden
                  series={[]} // overridden
                  height={height}
                  yearOptions={admissionsByYear.years}
                  dataByYear={admissionsByYear.dataByYear}
                  stacked={false}
                  showZeroLine
                  colors={["#2563EB", "#F97316", "#16A34A"]}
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
