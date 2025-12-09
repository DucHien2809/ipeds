// src/app/api/dashboard/stats/route.ts
import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import Papa from "papaparse";

type CsvRow = Record<string, string | number | null>;

let CACHE: Promise<{
  totalRecords: number;
  totalInstitutions: number;
  years: number[];
  avgGraduationRate: number;
  medianTuition: number;
  avgTuition: number;
  avgEnrollment: number;
  typeDistribution: Record<string, number>;
  countryDistribution: Record<string, number>;
  tuitionDistribution: { range: string; count: number }[];
  enrollmentDistribution: { range: string; count: number }[];
  gradRateDistribution: { range: string; count: number }[];
  tuitionByYear: { year: number; avg: number; median: number }[];
  gradRateByYear: { year: number; avg: number }[];
  enrollmentByType: { type: string; avg: number }[];
  topInstitutionsByEnrollment: { name: string; enrollment: number }[];
  satScoreDistribution: { range: string; count: number }[];
  admissionRateDistribution: { range: string; count: number }[];
  // Research metrics
  researchMetrics: {
    avgWorksCount: number;
    avgCitedByCount: number;
    avgHIndex: number;
    medianWorksCount: number;
    medianCitedByCount: number;
    totalResearchOutput: number;
  };
  researchByYear: { year: number; avgWorks: number; avgCitations: number }[];
  topInstitutionsByResearch: { name: string; citations: number; works: number }[];
  // Financial aid
  financialAid: {
    avgPctAwarded: number;
    avgAmountAwarded: number;
    avgPellGrantPct: number;
    avgPellGrantAmount: number;
  };
  aidByYear: { year: number; avgPct: number; avgAmount: number }[];
  aidDistribution: { range: string; count: number }[];
  // SAT/ACT trends
  satByYear: { year: number; avg25th: number; avg75th: number }[];
  actByYear: { year: number; avg25th: number; avg75th: number }[];
}> | null = null;

function toNum(v: any): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function median(arr: number[]): number {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function getBucket(value: number, ranges: [number, number, string][]): string {
  for (const [min, max, label] of ranges) {
    if (value >= min && value < max) return label;
  }
  return ranges[ranges.length - 1][2];
}

async function loadStats() {
  if (CACHE) return CACHE;

  CACHE = (async () => {
    const csvPath = path.join(process.cwd(), "data", "ipeds_clean.csv");
    const raw = await readFile(csvPath, "utf-8");
    const { data } = Papa.parse<CsvRow>(raw, { header: true, skipEmptyLines: true });

    const totalRecords = data.length;
    const institutions = new Set<string>();
    const years = new Set<number>();
    const gradRates: number[] = [];
    const tuitions: number[] = [];
    const enrollments: number[] = [];
    const typeCount: Record<string, number> = {};
    const countryCount: Record<string, number> = {};
    const yearTuitions: Record<number, number[]> = {};
    const yearGradRates: Record<number, number[]> = {};
    const typeEnrollments: Record<string, number[]> = {};
    const institutionEnrollment: Record<string, number> = {};
    const satScores: number[] = [];
    const admissionRates: number[] = [];
    
    // Research metrics
    const worksCountArr: number[] = [];
    const citedByCountArr: number[] = [];
    const hIndexArr: number[] = [];
    const institutionResearch: Record<string, { citations: number; works: number }> = {};
    const yearResearch: Record<number, { works: number[]; citations: number[] }> = {};
    
    // Financial aid
    const pctAwardedArr: number[] = [];
    const amountAwardedArr: number[] = [];
    const pellPctArr: number[] = [];
    const pellAmountArr: number[] = [];
    const yearAid: Record<number, { pct: number[]; amount: number[] }> = {};
    
    // SAT/ACT by year
    const yearSat: Record<number, { sat25: number[]; sat75: number[] }> = {};
    const yearAct: Record<number, { act25: number[]; act75: number[] }> = {};

    for (const row of data) {
      // Institution
      const inst = row.institution as string;
      if (inst) institutions.add(inst);

      // Year
      const year = toNum(row.year);
      if (year) years.add(year);

      // Graduation rate
      const grad = toNum(row.graduation_rate_pct);
      if (grad != null && grad >= 0 && grad <= 1) gradRates.push(grad);

      // Tuition
      const tuition = toNum(row.tuition_fee);
      if (tuition != null && tuition > 0) {
        tuitions.push(tuition);
        if (year) {
          if (!yearTuitions[year]) yearTuitions[year] = [];
          yearTuitions[year].push(tuition);
        }
      }

      // Enrollment
      const enroll = toNum(row.total_enrollment);
      if (enroll != null && enroll > 0) {
        enrollments.push(enroll);
        if (inst) {
          institutionEnrollment[inst] = Math.max(institutionEnrollment[inst] || 0, enroll);
        }
      }

      // Type
      const type = row.type as string;
      if (type) {
        typeCount[type] = (typeCount[type] || 0) + 1;
        if (enroll != null && enroll > 0) {
          if (!typeEnrollments[type]) typeEnrollments[type] = [];
          typeEnrollments[type].push(enroll);
        }
      }

      // Country
      const country = row.country_code as string;
      if (country) countryCount[country] = (countryCount[country] || 0) + 1;

      // Grad rate by year
      if (year && grad != null && grad >= 0 && grad <= 1) {
        if (!yearGradRates[year]) yearGradRates[year] = [];
        yearGradRates[year].push(grad);
      }

      // SAT scores (use 75th percentile as proxy)
      const sat75 = toNum(row["75th_pct_sat_rw"]);
      if (sat75 != null && sat75 > 0) satScores.push(sat75);

      // Admission rate
      const admitRate = toNum(row.total_percent_admitted);
      if (admitRate != null && admitRate >= 0 && admitRate <= 1) admissionRates.push(admitRate);

      // Research metrics
      const works = toNum(row.works_count);
      const citations = toNum(row.cited_by_count);
      const hIndex = toNum(row.h_index);
      if (works != null && works >= 0) worksCountArr.push(works);
      if (citations != null && citations >= 0) citedByCountArr.push(citations);
      if (hIndex != null && hIndex >= 0) hIndexArr.push(hIndex);
      if (inst && citations != null && works != null) {
        if (!institutionResearch[inst]) institutionResearch[inst] = { citations: 0, works: 0 };
        institutionResearch[inst].citations = Math.max(institutionResearch[inst].citations, citations);
        institutionResearch[inst].works = Math.max(institutionResearch[inst].works, works);
      }
      if (year && works != null && citations != null) {
        if (!yearResearch[year]) yearResearch[year] = { works: [], citations: [] };
        yearResearch[year].works.push(works);
        yearResearch[year].citations.push(citations);
      }

      // Financial aid
      const pctAwarded = toNum(row.pct_awarded_aid);
      const amountAwarded = toNum(row.avg_amount_awarded_aid);
      const pellPct = toNum(row.pct_awarded_pell_grant);
      const pellAmount = toNum(row.avg_amount_awarded_pell_grant);
      if (pctAwarded != null && pctAwarded >= 0 && pctAwarded <= 1) pctAwardedArr.push(pctAwarded);
      if (amountAwarded != null && amountAwarded > 0) amountAwardedArr.push(amountAwarded);
      if (pellPct != null && pellPct >= 0 && pellPct <= 1) pellPctArr.push(pellPct);
      if (pellAmount != null && pellAmount > 0) pellAmountArr.push(pellAmount);
      if (year && pctAwarded != null && amountAwarded != null) {
        if (!yearAid[year]) yearAid[year] = { pct: [], amount: [] };
        yearAid[year].pct.push(pctAwarded);
        yearAid[year].amount.push(amountAwarded);
      }

      // SAT by year
      const sat25 = toNum(row["25th_pct_sat_rw"]);
      const sat75rw = toNum(row["75th_pct_sat_rw"]);
      if (year && sat25 != null && sat25 > 0 && sat75rw != null && sat75rw > 0) {
        if (!yearSat[year]) yearSat[year] = { sat25: [], sat75: [] };
        yearSat[year].sat25.push(sat25);
        yearSat[year].sat75.push(sat75rw);
      }

      // ACT by year
      const act25 = toNum(row["25th_pct_act_comp"]);
      const act75 = toNum(row["75th_pct_act_comp"]);
      if (year && act25 != null && act25 > 0 && act75 != null && act75 > 0) {
        if (!yearAct[year]) yearAct[year] = { act25: [], act75: [] };
        yearAct[year].act25.push(act25);
        yearAct[year].act75.push(act75);
      }
    }

    // Tuition distribution
    const tuitionRanges: [number, number, string][] = [
      [0, 10000, "$0-10k"],
      [10000, 20000, "$10k-20k"],
      [20000, 30000, "$20k-30k"],
      [30000, 40000, "$30k-40k"],
      [40000, 50000, "$40k-50k"],
      [50000, 100000, "$50k+"],
    ];
    const tuitionDist: Record<string, number> = {};
    for (const t of tuitions) {
      const bucket = getBucket(t, tuitionRanges);
      tuitionDist[bucket] = (tuitionDist[bucket] || 0) + 1;
    }

    // Enrollment distribution
    const enrollRanges: [number, number, string][] = [
      [0, 1000, "<1k"],
      [1000, 5000, "1k-5k"],
      [5000, 10000, "5k-10k"],
      [10000, 20000, "10k-20k"],
      [20000, 50000, "20k-50k"],
      [50000, 200000, "50k+"],
    ];
    const enrollDist: Record<string, number> = {};
    for (const e of enrollments) {
      const bucket = getBucket(e, enrollRanges);
      enrollDist[bucket] = (enrollDist[bucket] || 0) + 1;
    }

    // Grad rate distribution
    const gradRanges: [number, number, string][] = [
      [0, 0.3, "<30%"],
      [0.3, 0.5, "30-50%"],
      [0.5, 0.7, "50-70%"],
      [0.7, 0.9, "70-90%"],
      [0.9, 1.01, "90%+"],
    ];
    const gradDist: Record<string, number> = {};
    for (const g of gradRates) {
      const bucket = getBucket(g, gradRanges);
      gradDist[bucket] = (gradDist[bucket] || 0) + 1;
    }

    // SAT distribution
    const satRanges: [number, number, string][] = [
      [0, 500, "<500"],
      [500, 550, "500-550"],
      [550, 600, "550-600"],
      [600, 650, "600-650"],
      [650, 700, "650-700"],
      [700, 850, "700+"],
    ];
    const satDist: Record<string, number> = {};
    for (const s of satScores) {
      const bucket = getBucket(s, satRanges);
      satDist[bucket] = (satDist[bucket] || 0) + 1;
    }

    // Admission rate distribution
    const admitRanges: [number, number, string][] = [
      [0, 0.2, "<20%"],
      [0.2, 0.4, "20-40%"],
      [0.4, 0.6, "40-60%"],
      [0.6, 0.8, "60-80%"],
      [0.8, 1.01, "80%+"],
    ];
    const admitDist: Record<string, number> = {};
    for (const a of admissionRates) {
      const bucket = getBucket(a, admitRanges);
      admitDist[bucket] = (admitDist[bucket] || 0) + 1;
    }

    // Top institutions by enrollment
    const topInst = Object.entries(institutionEnrollment)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, enrollment]) => ({ name, enrollment }));

    // Tuition by year
    const tuitionByYear = Object.entries(yearTuitions)
      .map(([y, arr]) => ({
        year: Number(y),
        avg: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length),
        median: Math.round(median(arr)),
      }))
      .sort((a, b) => a.year - b.year);

    // Grad rate by year
    const gradRateByYear = Object.entries(yearGradRates)
      .map(([y, arr]) => ({
        year: Number(y),
        avg: Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 1000) / 10,
      }))
      .sort((a, b) => a.year - b.year);

    // Enrollment by type
    const enrollmentByType = Object.entries(typeEnrollments)
      .map(([type, arr]) => ({
        type,
        avg: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length),
      }))
      .sort((a, b) => b.avg - a.avg);

    // Research by year
    const researchByYear = Object.entries(yearResearch)
      .map(([y, d]) => ({
        year: Number(y),
        avgWorks: Math.round(d.works.reduce((a, b) => a + b, 0) / d.works.length),
        avgCitations: Math.round(d.citations.reduce((a, b) => a + b, 0) / d.citations.length),
      }))
      .sort((a, b) => a.year - b.year);

    // Top institutions by research
    const topInstitutionsByResearch = Object.entries(institutionResearch)
      .sort((a, b) => b[1].citations - a[1].citations)
      .slice(0, 10)
      .map(([name, data]) => ({ name, citations: data.citations, works: data.works }));

    // Aid by year
    const aidByYear = Object.entries(yearAid)
      .map(([y, d]) => ({
        year: Number(y),
        avgPct: Math.round((d.pct.reduce((a, b) => a + b, 0) / d.pct.length) * 1000) / 10,
        avgAmount: Math.round(d.amount.reduce((a, b) => a + b, 0) / d.amount.length),
      }))
      .sort((a, b) => a.year - b.year);

    // Aid distribution
    const aidRanges: [number, number, string][] = [
      [0, 0.5, "<50%"],
      [0.5, 0.7, "50-70%"],
      [0.7, 0.85, "70-85%"],
      [0.85, 0.95, "85-95%"],
      [0.95, 1.01, "95%+"],
    ];
    const aidDist: Record<string, number> = {};
    for (const p of pctAwardedArr) {
      const bucket = getBucket(p, aidRanges);
      aidDist[bucket] = (aidDist[bucket] || 0) + 1;
    }

    // SAT by year
    const satByYear = Object.entries(yearSat)
      .map(([y, d]) => ({
        year: Number(y),
        avg25th: Math.round(d.sat25.reduce((a, b) => a + b, 0) / d.sat25.length),
        avg75th: Math.round(d.sat75.reduce((a, b) => a + b, 0) / d.sat75.length),
      }))
      .sort((a, b) => a.year - b.year);

    // ACT by year
    const actByYear = Object.entries(yearAct)
      .map(([y, d]) => ({
        year: Number(y),
        avg25th: Math.round(d.act25.reduce((a, b) => a + b, 0) / d.act25.length * 10) / 10,
        avg75th: Math.round(d.act75.reduce((a, b) => a + b, 0) / d.act75.length * 10) / 10,
      }))
      .sort((a, b) => a.year - b.year);

    return {
      totalRecords,
      totalInstitutions: institutions.size,
      years: Array.from(years).sort((a, b) => a - b),
      avgGraduationRate: Math.round((gradRates.reduce((a, b) => a + b, 0) / gradRates.length) * 1000) / 10,
      medianTuition: Math.round(median(tuitions)),
      avgTuition: Math.round(tuitions.reduce((a, b) => a + b, 0) / tuitions.length),
      avgEnrollment: Math.round(enrollments.reduce((a, b) => a + b, 0) / enrollments.length),
      typeDistribution: typeCount,
      countryDistribution: countryCount,
      tuitionDistribution: tuitionRanges.map(([, , label]) => ({ range: label, count: tuitionDist[label] || 0 })),
      enrollmentDistribution: enrollRanges.map(([, , label]) => ({ range: label, count: enrollDist[label] || 0 })),
      gradRateDistribution: gradRanges.map(([, , label]) => ({ range: label, count: gradDist[label] || 0 })),
      tuitionByYear,
      gradRateByYear,
      enrollmentByType,
      topInstitutionsByEnrollment: topInst,
      satScoreDistribution: satRanges.map(([, , label]) => ({ range: label, count: satDist[label] || 0 })),
      admissionRateDistribution: admitRanges.map(([, , label]) => ({ range: label, count: admitDist[label] || 0 })),
      // Research metrics
      researchMetrics: {
        avgWorksCount: Math.round(worksCountArr.reduce((a, b) => a + b, 0) / worksCountArr.length),
        avgCitedByCount: Math.round(citedByCountArr.reduce((a, b) => a + b, 0) / citedByCountArr.length),
        avgHIndex: Math.round(hIndexArr.reduce((a, b) => a + b, 0) / hIndexArr.length),
        medianWorksCount: Math.round(median(worksCountArr)),
        medianCitedByCount: Math.round(median(citedByCountArr)),
        totalResearchOutput: worksCountArr.reduce((a, b) => a + b, 0),
      },
      researchByYear,
      topInstitutionsByResearch,
      // Financial aid
      financialAid: {
        avgPctAwarded: Math.round((pctAwardedArr.reduce((a, b) => a + b, 0) / pctAwardedArr.length) * 1000) / 10,
        avgAmountAwarded: Math.round(amountAwardedArr.reduce((a, b) => a + b, 0) / amountAwardedArr.length),
        avgPellGrantPct: Math.round((pellPctArr.reduce((a, b) => a + b, 0) / pellPctArr.length) * 1000) / 10,
        avgPellGrantAmount: Math.round(pellAmountArr.reduce((a, b) => a + b, 0) / pellAmountArr.length),
      },
      aidByYear,
      aidDistribution: aidRanges.map(([, , label]) => ({ range: label, count: aidDist[label] || 0 })),
      // SAT/ACT trends
      satByYear,
      actByYear,
    };
  })();

  return CACHE;
}

export async function GET() {
  try {
    const stats = await loadStats();
    return NextResponse.json(stats);
  } catch (e: any) {
    console.error("Dashboard stats error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

