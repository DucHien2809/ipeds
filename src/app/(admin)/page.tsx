"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

type DashboardStats = {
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
};

function MetricCard({
  title,
  value,
  subtitle,
  color = "blue",
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  color?: "blue" | "emerald" | "violet" | "amber" | "rose";
}) {
  const colors = {
    blue: "from-blue-500 to-cyan-500",
    emerald: "from-emerald-500 to-teal-500",
    violet: "from-violet-500 to-purple-500",
    amber: "from-amber-500 to-orange-500",
    rose: "from-rose-500 to-pink-500",
  };

  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm hover:shadow-lg transition-shadow">
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">{title}</p>
      <p className={`text-3xl font-bold bg-gradient-to-r ${colors[color]} bg-clip-text text-transparent`}>
        {value}
      </p>
      {subtitle && <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{subtitle}</p>}
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{title}</h3>
      {children}
    </div>
  );
}

// Helper function to check if chart data is valid
function hasValidChartData(data: any[] | undefined | null): boolean {
  if (!data || !Array.isArray(data) || data.length === 0) return false;
  // Check if at least one value is a valid number
  return data.some((item) => {
    if (typeof item === "number") return Number.isFinite(item) && item !== 0;
    if (typeof item === "object" && item !== null) {
      // For objects with x/y or name/data structure
      const val = item.y ?? item.data ?? item.count ?? item.avg ?? item.value;
      if (Array.isArray(val)) return val.some((v: any) => Number.isFinite(v) && v !== 0);
      return Number.isFinite(val) && val !== 0;
    }
    return false;
  });
}

// Helper to safely format numbers, handling null/NaN/undefined
function safeNumber(val: any, defaultVal: number = 0): number {
  if (val == null || !Number.isFinite(val)) return defaultVal;
  return val;
}

// Empty state component for charts
function ChartEmptyState({ message = "No data available" }: { message?: string }) {
  return (
    <div className="flex items-center justify-center h-[200px] text-gray-400 dark:text-gray-500">
      <div className="text-center">
        <svg className="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
        <p className="text-sm">{message}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch("/api/dashboard/stats");
        if (!res.ok) throw new Error("Failed to load stats");
        const data = await res.json();
        setStats(data);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-10 w-10 text-blue-500" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-gray-500 dark:text-gray-400">Loading dashboard...</span>
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <p className="text-red-500 mb-2">Failed to load dashboard data</p>
          <p className="text-sm text-gray-500">{error}</p>
        </div>
      </div>
    );
  }

// Common xaxis config for year-based charts to prevent label cramping
const yearXaxisConfig = (categories: string[]) => {
  const targetVisible = 6; // aim to show ~6 labels max
  const step = categories.length > targetVisible ? Math.ceil(categories.length / targetVisible) : 1;
  return {
    categories,
    tickPlacement: "on",
    labels: {
      rotate: -45,
      rotateAlways: false,
      hideOverlappingLabels: true,
      trim: true,
      style: { fontSize: "11px" },
      formatter: (_: string, idx?: number) => {
        if (idx == null) return "";
        return idx % step === 0 ? categories[idx] : "";
      },
    },
    tickAmount: categories.length > targetVisible ? targetVisible : undefined,
  };
};

  // Chart configurations with edge case handling
  const hasTuitionByYear = stats.tuitionByYear && stats.tuitionByYear.length > 0;
  const tuitionYears = hasTuitionByYear ? stats.tuitionByYear.map((d) => d.year.toString()) : [];
  const tuitionByYearOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#3b82f6", "#10b981"],
    xaxis: yearXaxisConfig(tuitionYears),
    yaxis: { 
      labels: { 
        formatter: (v) => {
          if (v == null || !Number.isFinite(v)) return "";
          return `$${(v / 1000).toFixed(0)}k`;
        } 
      } 
    },
    legend: { position: "top" },
    theme: { mode: "light" },
    tooltip: { 
      y: { 
        formatter: (v) => {
          if (v == null || !Number.isFinite(v)) return "N/A";
          return `$${v.toLocaleString()}`;
        } 
      } 
    },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const tuitionByYearSeries = hasTuitionByYear ? [
    { name: "Average", data: stats.tuitionByYear.map((d) => safeNumber(d.avg)) },
    { name: "Median", data: stats.tuitionByYear.map((d) => safeNumber(d.median)) },
  ] : [];

  const hasGradRateByYear = stats.gradRateByYear && stats.gradRateByYear.length > 0;
  const gradRateYears = hasGradRateByYear ? stats.gradRateByYear.map((d) => d.year.toString()) : [];
  const gradRateValues = hasGradRateByYear ? stats.gradRateByYear.map((d) => safeNumber(d.avg)) : [];
  const gradRateMin = gradRateValues.length > 0 ? Math.max(0, Math.floor(Math.min(...gradRateValues.filter(v => v > 0)) - 10)) : 0;
  const gradRateMax = gradRateValues.length > 0 ? Math.min(100, Math.ceil(Math.max(...gradRateValues) + 10)) : 100;
  
  const gradRateByYearOptions: ApexCharts.ApexOptions = {
    chart: { type: "area", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 2 },
    fill: { type: "gradient", gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0.1 } },
    colors: ["#8b5cf6"],
    xaxis: yearXaxisConfig(gradRateYears),
    yaxis: { 
      labels: { 
        formatter: (v) => {
          if (v == null || !Number.isFinite(v)) return "";
          return `${v}%`;
        } 
      }, 
      min: gradRateMin, 
      max: gradRateMax 
    },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const gradRateByYearSeries = hasGradRateByYear 
    ? [{ name: "Avg Graduation Rate", data: gradRateValues }] 
    : [];

  // Type distribution
  const hasTypeDistribution = stats.typeDistribution && Object.keys(stats.typeDistribution).length > 0;
  const typeDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "donut", background: "transparent" },
    labels: hasTypeDistribution ? Object.keys(stats.typeDistribution) : [],
    colors: ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#84cc16", "#6366f1"],
    legend: { position: "bottom" },
    plotOptions: { pie: { donut: { size: "65%" } } },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const typeDistSeries = hasTypeDistribution ? Object.values(stats.typeDistribution) : [];

  // Tuition distribution
  const hasTuitionDist = stats.tuitionDistribution && stats.tuitionDistribution.length > 0;
  const tuitionDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: false } },
    colors: ["#3b82f6"],
    xaxis: { categories: hasTuitionDist ? stats.tuitionDistribution.map((d) => d.range) : [] },
    yaxis: { labels: { formatter: (v) => Number.isFinite(v) ? v.toLocaleString() : "" } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const tuitionDistSeries = hasTuitionDist 
    ? [{ name: "Count", data: stats.tuitionDistribution.map((d) => safeNumber(d.count)) }] 
    : [];

  // Enrollment distribution
  const hasEnrollmentDist = stats.enrollmentDistribution && stats.enrollmentDistribution.length > 0;
  const enrollmentDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: false } },
    colors: ["#10b981"],
    xaxis: { categories: hasEnrollmentDist ? stats.enrollmentDistribution.map((d) => d.range) : [] },
    yaxis: { labels: { formatter: (v) => Number.isFinite(v) ? v.toLocaleString() : "" } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const enrollmentDistSeries = hasEnrollmentDist 
    ? [{ name: "Count", data: stats.enrollmentDistribution.map((d) => safeNumber(d.count)) }] 
    : [];

  // Graduation rate distribution
  const hasGradRateDist = stats.gradRateDistribution && stats.gradRateDistribution.length > 0;
  const gradRateDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: true } },
    colors: ["#8b5cf6"],
    xaxis: { labels: { formatter: (v) => Number.isFinite(v) ? v.toLocaleString() : "" } },
    yaxis: { labels: { style: { fontSize: "12px" } } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const gradRateDistSeries = hasGradRateDist ? [{
    name: "Count",
    data: stats.gradRateDistribution.map((d) => ({
      x: d.range,
      y: safeNumber(d.count),
    })),
  }] : [];

  // Admission rate distribution
  const hasAdmissionDist = stats.admissionRateDistribution && stats.admissionRateDistribution.length > 0;
  const admissionDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: false } },
    colors: ["#f59e0b"],
    xaxis: { categories: hasAdmissionDist ? stats.admissionRateDistribution.map((d) => d.range) : [] },
    yaxis: { labels: { formatter: (v) => Number.isFinite(v) ? v.toLocaleString() : "" } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const admissionDistSeries = hasAdmissionDist 
    ? [{ name: "Count", data: stats.admissionRateDistribution.map((d) => safeNumber(d.count)) }] 
    : [];

  // Top institutions by enrollment
  const hasTopInst = stats.topInstitutionsByEnrollment && stats.topInstitutionsByEnrollment.length > 0;
  const topInstOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 4, horizontal: true } },
    colors: ["#06b6d4"],
    xaxis: { labels: { formatter: (v) => Number.isFinite(Number(v)) ? `${(Number(v) / 1000).toFixed(0)}k` : "" } },
    yaxis: { labels: { style: { fontSize: "11px" } } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const topInstSeries = hasTopInst ? [{
    name: "Enrollment",
    data: stats.topInstitutionsByEnrollment.map((d) => ({
      x: d.name.length > 30 ? d.name.slice(0, 30) + "..." : d.name,
      y: safeNumber(d.enrollment),
    })),
  }] : [];

  // Research by year chart
  const hasResearchByYear = stats.researchByYear && stats.researchByYear.length > 0;
  const researchYears = hasResearchByYear ? stats.researchByYear.map((d) => d.year.toString()) : [];
  const researchByYearOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#ec4899", "#8b5cf6"],
    xaxis: yearXaxisConfig(researchYears),
    yaxis: [
      { title: { text: "Avg Publications" }, labels: { formatter: (v) => Number.isFinite(v) ? v.toLocaleString() : "" } },
      { opposite: true, title: { text: "Avg Citations" }, labels: { formatter: (v) => Number.isFinite(v) ? v.toLocaleString() : "" } },
    ],
    legend: { position: "top" },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const researchByYearSeries = hasResearchByYear ? [
    { name: "Avg Publications", data: stats.researchByYear.map((d) => safeNumber(d.avgWorks)) },
    { name: "Avg Citations", data: stats.researchByYear.map((d) => safeNumber(d.avgCitations)) },
  ] : [];

  // Top research institutions
  const hasTopResearch = stats.topInstitutionsByResearch && stats.topInstitutionsByResearch.length > 0;
  const topResearchOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 4, horizontal: true } },
    colors: ["#ec4899"],
    xaxis: { labels: { formatter: (v) => Number.isFinite(Number(v)) ? `${(Number(v) / 1000000).toFixed(1)}M` : "" } },
    yaxis: { labels: { style: { fontSize: "11px" } } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const topResearchSeries = hasTopResearch ? [{
    name: "Citations",
    data: stats.topInstitutionsByResearch.map((d) => ({
      x: d.name.length > 28 ? d.name.slice(0, 28) + "..." : d.name,
      y: safeNumber(d.citations),
    })),
  }] : [];

  // Financial aid by year
  const hasAidByYear = stats.aidByYear && stats.aidByYear.length > 0;
  const aidYears = hasAidByYear ? stats.aidByYear.map((d) => d.year.toString()) : [];
  const aidPctValues = hasAidByYear ? stats.aidByYear.map((d) => safeNumber(d.avgPct)) : [];
  const aidPctMin = aidPctValues.length > 0 ? Math.max(0, Math.floor(Math.min(...aidPctValues.filter(v => v > 0)) - 10)) : 0;
  const aidPctMax = aidPctValues.length > 0 ? Math.min(100, Math.ceil(Math.max(...aidPctValues) + 10)) : 100;
  
  const aidByYearOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#10b981", "#f59e0b"],
    xaxis: yearXaxisConfig(aidYears),
    yaxis: [
      { title: { text: "% Students" }, labels: { formatter: (v) => Number.isFinite(v) ? `${v}%` : "" }, min: aidPctMin, max: aidPctMax },
      { opposite: true, title: { text: "Avg Amount" }, labels: { formatter: (v) => Number.isFinite(v) ? `$${(v / 1000).toFixed(0)}k` : "" } },
    ],
    legend: { position: "top" },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const aidByYearSeries = hasAidByYear ? [
    { name: "% Receiving Aid", data: aidPctValues },
    { name: "Avg Amount", data: stats.aidByYear.map((d) => safeNumber(d.avgAmount)) },
  ] : [];

  // Aid distribution
  const hasAidDist = stats.aidDistribution && stats.aidDistribution.length > 0;
  const aidDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: false } },
    colors: ["#10b981"],
    xaxis: { categories: hasAidDist ? stats.aidDistribution.map((d) => d.range) : [] },
    yaxis: { labels: { formatter: (v) => Number.isFinite(v) ? v.toLocaleString() : "" } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const aidDistSeries = hasAidDist 
    ? [{ name: "Institutions", data: stats.aidDistribution.map((d) => safeNumber(d.count)) }] 
    : [];

  // SAT trends
  const hasSatByYear = stats.satByYear && stats.satByYear.length > 0;
  const satYears = hasSatByYear ? stats.satByYear.map((d) => d.year.toString()) : [];
  const satValues = hasSatByYear ? [...stats.satByYear.map(d => d.avg25th), ...stats.satByYear.map(d => d.avg75th)].filter(v => Number.isFinite(v)) : [];
  const satMin = satValues.length > 0 ? Math.max(200, Math.floor(Math.min(...satValues) - 50)) : 400;
  const satMax = satValues.length > 0 ? Math.min(800, Math.ceil(Math.max(...satValues) + 50)) : 700;
  
  const satTrendOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#3b82f6", "#06b6d4"],
    xaxis: yearXaxisConfig(satYears),
    yaxis: { title: { text: "SAT Score" }, min: satMin, max: satMax },
    legend: { position: "top" },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const satTrendSeries = hasSatByYear ? [
    { name: "25th Percentile", data: stats.satByYear.map((d) => safeNumber(d.avg25th)) },
    { name: "75th Percentile", data: stats.satByYear.map((d) => safeNumber(d.avg75th)) },
  ] : [];

  // ACT trends
  const hasActByYear = stats.actByYear && stats.actByYear.length > 0;
  const actYears = hasActByYear ? stats.actByYear.map((d) => d.year.toString()) : [];
  const actValues = hasActByYear ? [...stats.actByYear.map(d => d.avg25th), ...stats.actByYear.map(d => d.avg75th)].filter(v => Number.isFinite(v)) : [];
  const actMin = actValues.length > 0 ? Math.max(1, Math.floor(Math.min(...actValues) - 3)) : 15;
  const actMax = actValues.length > 0 ? Math.min(36, Math.ceil(Math.max(...actValues) + 3)) : 30;
  
  const actTrendOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#f59e0b", "#ef4444"],
    xaxis: yearXaxisConfig(actYears),
    yaxis: { title: { text: "ACT Score" }, min: actMin, max: actMax },
    legend: { position: "top" },
    theme: { mode: "light" },
    noData: { text: "No data available", style: { fontSize: "14px", color: "#9ca3af" } },
  };

  const actTrendSeries = hasActByYear ? [
    { name: "25th Percentile", data: stats.actByYear.map((d) => safeNumber(d.avg25th)) },
    { name: "75th Percentile", data: stats.actByYear.map((d) => safeNumber(d.avg75th)) },
  ] : [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          IPEDS Data Overview
        </h1>
        <p className="text-gray-500 dark:text-gray-400">
          Exploratory Data Analysis of {stats.totalRecords.toLocaleString()} records from{" "}
          {stats.totalInstitutions.toLocaleString()} institutions ({stats.years[0]}-{stats.years[stats.years.length - 1]})
        </p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <MetricCard
          title="Total Institutions"
          value={stats.totalInstitutions.toLocaleString()}
          subtitle="Unique universities"
          color="blue"
        />
        <MetricCard
          title="Data Records"
          value={stats.totalRecords.toLocaleString()}
          subtitle={`${stats.years.length} years of data`}
          color="violet"
        />
        <MetricCard
          title="Avg Graduation Rate"
          value={`${stats.avgGraduationRate}%`}
          subtitle="Overall average"
          color="emerald"
        />
        <MetricCard
          title="Median Tuition"
          value={`$${stats.medianTuition.toLocaleString()}`}
          subtitle="Per year"
          color="amber"
        />
        <MetricCard
          title="Avg Enrollment"
          value={stats.avgEnrollment.toLocaleString()}
          subtitle="Students per institution"
          color="rose"
        />
      </div>

      {/* Trends Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <ChartCard title="Tuition Trends Over Time">
          {hasTuitionByYear && tuitionByYearSeries.length > 0 ? (
            <Chart options={tuitionByYearOptions} series={tuitionByYearSeries} type="line" height={280} />
          ) : (
            <ChartEmptyState message="No tuition trend data available" />
          )}
        </ChartCard>
        <ChartCard title="Graduation Rate Trend">
          {hasGradRateByYear && gradRateByYearSeries.length > 0 ? (
            <Chart options={gradRateByYearOptions} series={gradRateByYearSeries} type="area" height={280} />
          ) : (
            <ChartEmptyState message="No graduation rate trend data available" />
          )}
        </ChartCard>
      </div>

      {/* Distribution Row */}
      <div className="grid lg:grid-cols-3 gap-6">
        <ChartCard title="Tuition Distribution">
          {hasTuitionDist && tuitionDistSeries.length > 0 ? (
            <Chart options={tuitionDistOptions} series={tuitionDistSeries} type="bar" height={250} />
          ) : (
            <ChartEmptyState message="No tuition distribution data available" />
          )}
        </ChartCard>
        <ChartCard title="Enrollment Distribution">
          {hasEnrollmentDist && enrollmentDistSeries.length > 0 ? (
            <Chart options={enrollmentDistOptions} series={enrollmentDistSeries} type="bar" height={250} />
          ) : (
            <ChartEmptyState message="No enrollment distribution data available" />
          )}
        </ChartCard>
        <ChartCard title="Graduation Rate Distribution">
          {hasGradRateDist && gradRateDistSeries.length > 0 ? (
            <Chart options={gradRateDistOptions} series={gradRateDistSeries} type="bar" height={250} />
          ) : (
            <ChartEmptyState message="No graduation rate distribution data available" />
          )}
        </ChartCard>
      </div>

      {/* Type and Admission Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <ChartCard title="Institution Type Breakdown">
          {hasTypeDistribution && typeDistSeries.length > 0 ? (
            <Chart options={typeDistOptions} series={typeDistSeries} type="donut" height={300} />
          ) : (
            <ChartEmptyState message="No institution type data available" />
          )}
        </ChartCard>
        <ChartCard title="Admission Rate Distribution">
          {hasAdmissionDist && admissionDistSeries.length > 0 ? (
            <Chart options={admissionDistOptions} series={admissionDistSeries} type="bar" height={300} />
          ) : (
            <ChartEmptyState message="No admission rate data available" />
          )}
        </ChartCard>
      </div>

      {/* Top Institutions */}
      <ChartCard title="Top 10 Institutions by Enrollment">
        {hasTopInst && topInstSeries.length > 0 ? (
          <Chart options={topInstOptions} series={topInstSeries} type="bar" height={350} />
        ) : (
          <ChartEmptyState message="No enrollment data available" />
        )}
      </ChartCard>

      {/* Research Metrics Section */}
      <div className="bg-gradient-to-r from-pink-50 to-purple-50 dark:from-gray-900 dark:to-gray-900 rounded-2xl p-6 border border-pink-100 dark:border-gray-800">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Research Metrics</h2>
        
        {/* Research Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-pink-600">
              {Number.isFinite(stats.researchMetrics?.avgWorksCount) ? stats.researchMetrics.avgWorksCount.toLocaleString() : "N/A"}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Publications</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-purple-600">
              {Number.isFinite(stats.researchMetrics?.avgCitedByCount) ? stats.researchMetrics.avgCitedByCount.toLocaleString() : "N/A"}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Citations</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-violet-600">
              {Number.isFinite(stats.researchMetrics?.avgHIndex) ? stats.researchMetrics.avgHIndex : "N/A"}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg H-Index</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-fuchsia-600">
              {Number.isFinite(stats.researchMetrics?.totalResearchOutput) ? `${(stats.researchMetrics.totalResearchOutput / 1000000).toFixed(1)}M` : "N/A"}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Total Publications</p>
          </div>
        </div>

        {/* Research Charts */}
        <div className="grid lg:grid-cols-2 gap-6">
          <ChartCard title="Research Output Trends">
            {hasResearchByYear && researchByYearSeries.length > 0 ? (
              <Chart options={researchByYearOptions} series={researchByYearSeries} type="line" height={280} />
            ) : (
              <ChartEmptyState message="No research trend data available" />
            )}
          </ChartCard>
          <ChartCard title="Top Institutions by Citations">
            {hasTopResearch && topResearchSeries.length > 0 ? (
              <Chart options={topResearchOptions} series={topResearchSeries} type="bar" height={280} />
            ) : (
              <ChartEmptyState message="No citation data available" />
            )}
          </ChartCard>
        </div>
      </div>

      {/* Financial Aid Section */}
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-gray-900 dark:to-gray-900 rounded-2xl p-6 border border-green-100 dark:border-gray-800">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Financial Aid Overview</h2>
        
        {/* Aid Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">
              {Number.isFinite(stats.financialAid?.avgPctAwarded) ? `${stats.financialAid.avgPctAwarded}%` : "N/A"}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg % Receiving Aid</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-green-600">
              {Number.isFinite(stats.financialAid?.avgAmountAwarded) ? `$${stats.financialAid.avgAmountAwarded.toLocaleString()}` : "N/A"}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Aid Amount</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-teal-600">
              {Number.isFinite(stats.financialAid?.avgPellGrantPct) ? `${stats.financialAid.avgPellGrantPct}%` : "N/A"}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Pell Grant %</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-cyan-600">
              {Number.isFinite(stats.financialAid?.avgPellGrantAmount) ? `$${stats.financialAid.avgPellGrantAmount.toLocaleString()}` : "N/A"}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Pell Amount</p>
          </div>
        </div>

        {/* Aid Charts */}
        <div className="grid lg:grid-cols-2 gap-6">
          <ChartCard title="Financial Aid Trends">
            {hasAidByYear && aidByYearSeries.length > 0 ? (
              <Chart options={aidByYearOptions} series={aidByYearSeries} type="line" height={280} />
            ) : (
              <ChartEmptyState message="No financial aid trend data available" />
            )}
          </ChartCard>
          <ChartCard title="Aid Coverage Distribution">
            {hasAidDist && aidDistSeries.length > 0 ? (
              <Chart options={aidDistOptions} series={aidDistSeries} type="bar" height={280} />
            ) : (
              <ChartEmptyState message="No aid distribution data available" />
            )}
          </ChartCard>
        </div>
      </div>

      {/* SAT/ACT Section */}
      <div className="bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-gray-900 dark:to-gray-900 rounded-2xl p-6 border border-blue-100 dark:border-gray-800">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">SAT & ACT Score Trends</h2>
        
        <div className="grid lg:grid-cols-2 gap-6">
          <ChartCard title="SAT Score Trends (Reading & Writing)">
            {hasSatByYear && satTrendSeries.length > 0 ? (
              <Chart options={satTrendOptions} series={satTrendSeries} type="line" height={280} />
            ) : (
              <ChartEmptyState message="No SAT score data available" />
            )}
          </ChartCard>
          <ChartCard title="ACT Composite Score Trends">
            {hasActByYear && actTrendSeries.length > 0 ? (
              <Chart options={actTrendOptions} series={actTrendSeries} type="line" height={280} />
            ) : (
              <ChartEmptyState message="No ACT score data available" />
            )}
          </ChartCard>
        </div>
      </div>

      {/* Data Source Note */}
      <div className="text-center text-sm text-gray-400 dark:text-gray-500 py-4">
        Data source: IPEDS (Integrated Postsecondary Education Data System) • Last updated: 2023
      </div>
    </div>
  );
}
