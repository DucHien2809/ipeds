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

  // Chart configurations
  const tuitionByYearOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#3b82f6", "#10b981"],
    xaxis: { categories: stats.tuitionByYear.map((d) => d.year.toString()) },
    yaxis: { labels: { formatter: (v) => `$${(v / 1000).toFixed(0)}k` } },
    legend: { position: "top" },
    theme: { mode: "light" },
    tooltip: { y: { formatter: (v) => `$${v.toLocaleString()}` } },
  };

  const tuitionByYearSeries = [
    { name: "Average", data: stats.tuitionByYear.map((d) => d.avg) },
    { name: "Median", data: stats.tuitionByYear.map((d) => d.median) },
  ];

  const gradRateByYearOptions: ApexCharts.ApexOptions = {
    chart: { type: "area", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 2 },
    fill: { type: "gradient", gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0.1 } },
    colors: ["#8b5cf6"],
    xaxis: { categories: stats.gradRateByYear.map((d) => d.year.toString()) },
    yaxis: { labels: { formatter: (v) => `${v}%` }, min: 40, max: 60 },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
  };

  const gradRateByYearSeries = [{ name: "Avg Graduation Rate", data: stats.gradRateByYear.map((d) => d.avg) }];

  const typeDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "donut", background: "transparent" },
    labels: Object.keys(stats.typeDistribution),
    colors: ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#84cc16", "#6366f1"],
    legend: { position: "bottom" },
    plotOptions: { pie: { donut: { size: "65%" } } },
    theme: { mode: "light" },
  };

  const typeDistSeries = Object.values(stats.typeDistribution);

  const tuitionDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: false } },
    colors: ["#3b82f6"],
    xaxis: { categories: stats.tuitionDistribution.map((d) => d.range) },
    yaxis: { labels: { formatter: (v) => v.toLocaleString() } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
  };

  const tuitionDistSeries = [{ name: "Count", data: stats.tuitionDistribution.map((d) => d.count) }];

  const enrollmentDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: false } },
    colors: ["#10b981"],
    xaxis: { categories: stats.enrollmentDistribution.map((d) => d.range) },
    yaxis: { labels: { formatter: (v) => v.toLocaleString() } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
  };

  const enrollmentDistSeries = [{ name: "Count", data: stats.enrollmentDistribution.map((d) => d.count) }];

  const gradRateDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: true } },
    colors: ["#8b5cf6"],
    xaxis: { labels: { formatter: (v) => v.toLocaleString() } },
    yaxis: { categories: stats.gradRateDistribution.map((d) => d.range) },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
  };

  const gradRateDistSeries = [{ name: "Count", data: stats.gradRateDistribution.map((d) => d.count) }];

  const admissionDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: false } },
    colors: ["#f59e0b"],
    xaxis: { categories: stats.admissionRateDistribution.map((d) => d.range) },
    yaxis: { labels: { formatter: (v) => v.toLocaleString() } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
  };

  const admissionDistSeries = [{ name: "Count", data: stats.admissionRateDistribution.map((d) => d.count) }];

  const topInstOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 4, horizontal: true } },
    colors: ["#06b6d4"],
    xaxis: { labels: { formatter: (v) => `${(Number(v) / 1000).toFixed(0)}k` } },
    yaxis: { labels: { style: { fontSize: "11px" } } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
  };

  const topInstSeries = [{
    name: "Enrollment",
    data: stats.topInstitutionsByEnrollment.map((d) => ({
      x: d.name.length > 30 ? d.name.slice(0, 30) + "..." : d.name,
      y: d.enrollment,
    })),
  }];

  // Research by year chart
  const researchByYearOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#ec4899", "#8b5cf6"],
    xaxis: { categories: stats.researchByYear.map((d) => d.year.toString()) },
    yaxis: [
      { title: { text: "Avg Publications" }, labels: { formatter: (v) => v.toLocaleString() } },
      { opposite: true, title: { text: "Avg Citations" }, labels: { formatter: (v) => v.toLocaleString() } },
    ],
    legend: { position: "top" },
    theme: { mode: "light" },
  };

  const researchByYearSeries = [
    { name: "Avg Publications", data: stats.researchByYear.map((d) => d.avgWorks) },
    { name: "Avg Citations", data: stats.researchByYear.map((d) => d.avgCitations) },
  ];

  // Top research institutions
  const topResearchOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 4, horizontal: true } },
    colors: ["#ec4899"],
    xaxis: { labels: { formatter: (v) => `${(Number(v) / 1000000).toFixed(1)}M` } },
    yaxis: { labels: { style: { fontSize: "11px" } } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
  };

  const topResearchSeries = [{
    name: "Citations",
    data: stats.topInstitutionsByResearch.map((d) => ({
      x: d.name.length > 28 ? d.name.slice(0, 28) + "..." : d.name,
      y: d.citations,
    })),
  }];

  // Financial aid by year
  const aidByYearOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#10b981", "#f59e0b"],
    xaxis: { categories: stats.aidByYear.map((d) => d.year.toString()) },
    yaxis: [
      { title: { text: "% Students" }, labels: { formatter: (v) => `${v}%` }, min: 60, max: 80 },
      { opposite: true, title: { text: "Avg Amount" }, labels: { formatter: (v) => `$${(v / 1000).toFixed(0)}k` } },
    ],
    legend: { position: "top" },
    theme: { mode: "light" },
  };

  const aidByYearSeries = [
    { name: "% Receiving Aid", data: stats.aidByYear.map((d) => d.avgPct) },
    { name: "Avg Amount", data: stats.aidByYear.map((d) => d.avgAmount) },
  ];

  // Aid distribution
  const aidDistOptions: ApexCharts.ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, background: "transparent" },
    plotOptions: { bar: { borderRadius: 8, horizontal: false } },
    colors: ["#10b981"],
    xaxis: { categories: stats.aidDistribution.map((d) => d.range) },
    yaxis: { labels: { formatter: (v) => v.toLocaleString() } },
    dataLabels: { enabled: false },
    theme: { mode: "light" },
  };

  const aidDistSeries = [{ name: "Institutions", data: stats.aidDistribution.map((d) => d.count) }];

  // SAT trends
  const satTrendOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#3b82f6", "#06b6d4"],
    xaxis: { categories: stats.satByYear.map((d) => d.year.toString()) },
    yaxis: { title: { text: "SAT Score" }, min: 400, max: 650 },
    legend: { position: "top" },
    theme: { mode: "light" },
  };

  const satTrendSeries = [
    { name: "25th Percentile", data: stats.satByYear.map((d) => d.avg25th) },
    { name: "75th Percentile", data: stats.satByYear.map((d) => d.avg75th) },
  ];

  // ACT trends
  const actTrendOptions: ApexCharts.ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, background: "transparent" },
    stroke: { curve: "smooth", width: 3 },
    colors: ["#f59e0b", "#ef4444"],
    xaxis: { categories: stats.actByYear.map((d) => d.year.toString()) },
    yaxis: { title: { text: "ACT Score" }, min: 15, max: 30 },
    legend: { position: "top" },
    theme: { mode: "light" },
  };

  const actTrendSeries = [
    { name: "25th Percentile", data: stats.actByYear.map((d) => d.avg25th) },
    { name: "75th Percentile", data: stats.actByYear.map((d) => d.avg75th) },
  ];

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
          <Chart options={tuitionByYearOptions} series={tuitionByYearSeries} type="line" height={280} />
        </ChartCard>
        <ChartCard title="Graduation Rate Trend">
          <Chart options={gradRateByYearOptions} series={gradRateByYearSeries} type="area" height={280} />
        </ChartCard>
      </div>

      {/* Distribution Row */}
      <div className="grid lg:grid-cols-3 gap-6">
        <ChartCard title="Tuition Distribution">
          <Chart options={tuitionDistOptions} series={tuitionDistSeries} type="bar" height={250} />
        </ChartCard>
        <ChartCard title="Enrollment Distribution">
          <Chart options={enrollmentDistOptions} series={enrollmentDistSeries} type="bar" height={250} />
        </ChartCard>
        <ChartCard title="Graduation Rate Distribution">
          <Chart options={gradRateDistOptions} series={gradRateDistSeries} type="bar" height={250} />
        </ChartCard>
      </div>

      {/* Type and Admission Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <ChartCard title="Institution Type Breakdown">
          <Chart options={typeDistOptions} series={typeDistSeries} type="donut" height={300} />
        </ChartCard>
        <ChartCard title="Admission Rate Distribution">
          <Chart options={admissionDistOptions} series={admissionDistSeries} type="bar" height={300} />
        </ChartCard>
      </div>

      {/* Top Institutions */}
      <ChartCard title="Top 10 Institutions by Enrollment">
        <Chart options={topInstOptions} series={topInstSeries} type="bar" height={350} />
      </ChartCard>

      {/* Research Metrics Section */}
      <div className="bg-gradient-to-r from-pink-50 to-purple-50 dark:from-gray-900 dark:to-gray-900 rounded-2xl p-6 border border-pink-100 dark:border-gray-800">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Research Metrics</h2>
        
        {/* Research Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-pink-600">{stats.researchMetrics.avgWorksCount.toLocaleString()}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Publications</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-purple-600">{stats.researchMetrics.avgCitedByCount.toLocaleString()}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Citations</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-violet-600">{stats.researchMetrics.avgHIndex}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg H-Index</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-fuchsia-600">{(stats.researchMetrics.totalResearchOutput / 1000000).toFixed(1)}M</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Total Publications</p>
          </div>
        </div>

        {/* Research Charts */}
        <div className="grid lg:grid-cols-2 gap-6">
          <ChartCard title="Research Output Trends">
            <Chart options={researchByYearOptions} series={researchByYearSeries} type="line" height={280} />
          </ChartCard>
          <ChartCard title="Top Institutions by Citations">
            <Chart options={topResearchOptions} series={topResearchSeries} type="bar" height={280} />
          </ChartCard>
        </div>
      </div>

      {/* Financial Aid Section */}
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-gray-900 dark:to-gray-900 rounded-2xl p-6 border border-green-100 dark:border-gray-800">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Financial Aid Overview</h2>
        
        {/* Aid Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">{stats.financialAid.avgPctAwarded}%</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg % Receiving Aid</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-green-600">${stats.financialAid.avgAmountAwarded.toLocaleString()}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Aid Amount</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-teal-600">{stats.financialAid.avgPellGrantPct}%</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Pell Grant %</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-cyan-600">${stats.financialAid.avgPellGrantAmount.toLocaleString()}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Avg Pell Amount</p>
          </div>
        </div>

        {/* Aid Charts */}
        <div className="grid lg:grid-cols-2 gap-6">
          <ChartCard title="Financial Aid Trends">
            <Chart options={aidByYearOptions} series={aidByYearSeries} type="line" height={280} />
          </ChartCard>
          <ChartCard title="Aid Coverage Distribution">
            <Chart options={aidDistOptions} series={aidDistSeries} type="bar" height={280} />
          </ChartCard>
        </div>
      </div>

      {/* SAT/ACT Section */}
      <div className="bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-gray-900 dark:to-gray-900 rounded-2xl p-6 border border-blue-100 dark:border-gray-800">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">SAT & ACT Score Trends</h2>
        
        <div className="grid lg:grid-cols-2 gap-6">
          <ChartCard title="SAT Score Trends (Reading & Writing)">
            <Chart options={satTrendOptions} series={satTrendSeries} type="line" height={280} />
          </ChartCard>
          <ChartCard title="ACT Composite Score Trends">
            <Chart options={actTrendOptions} series={actTrendSeries} type="line" height={280} />
          </ChartCard>
        </div>
      </div>

      {/* Summary Stats Table */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Geographic Distribution</h3>
        <div className="grid md:grid-cols-5 gap-4">
          {Object.entries(stats.countryDistribution)
            .sort((a, b) => b[1] - a[1])
            .map(([code, count]) => (
              <div key={code} className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{code}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">{count.toLocaleString()} records</p>
              </div>
            ))}
        </div>
      </div>

      {/* Data Source Note */}
      <div className="text-center text-sm text-gray-400 dark:text-gray-500 py-4">
        Data source: IPEDS (Integrated Postsecondary Education Data System) • Last updated: 2023
      </div>
    </div>
  );
}
