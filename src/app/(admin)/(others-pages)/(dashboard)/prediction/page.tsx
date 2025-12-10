"use client";
import React, { useState, useRef, useMemo, useEffect } from "react";

// Prediction API - uses Vercel serverless function (no external backend needed)
// This works both in development and production on Vercel

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
type PredictionFormData = {
  tuition_fee: number | null;
  book_and_supplies: number | null;
  food_housing_on_campus: number | null;
  other_expenses_on_campus: number | null;
  food_housing_off_campus: number | null;
  other_expenses_off_campus: number | null;
  other_expenses_off_campus_family: number | null;
  total_num_applicant: number | null;
  total_percent_admitted: number | null;
  total_percent_admitted_enrolled: number | null;
  num_submitted_sat: number | null;
  pct_submitted_sat: number | null;
  num_submitted_act: number | null;
  pct_submitted_act: number | null;
  sat_25th_pct_rw: number | null;
  total_enrollment: number | null;
  international_student_percent: number | null;
  bs_2nd_major: number | null;
  ms_2nd_major: number | null;
  phd_2nd_major: number | null;
  pct_awarded_aid: number | null;
  pct_awarded_pell_grant: number | null;
  avg_amount_awarded_pell_grant: number | null;
  tuition_revenue_per_fte: number | null;
  private_revenue_per_fte: number | null;
  academic_affairs_num_fte: number | null;
  physical_item_circulation: number | null;
  digital_item_circulation: number | null;
  works_count: number | null;
  cited_by_count: number | null;
  research_intensity: number | null;
  citation_impact: number | null;
  research_efficiency: number | null;
  country_code: string;
  type: string;
};

// ─────────────────────────────────────────────────────────────
// Model Options
// ─────────────────────────────────────────────────────────────
const MODELS = [
  { id: "linear_regression", name: "Linear Regression" },
  { id: "random_forest", name: "Random Forest" },
  { id: "extra_trees", name: "Extra Trees" },
  { id: "xgb", name: "XGBoost" },
  { id: "lgbm", name: "LightGBM" },
  { id: "stacking_regressor", name: "Stacking Regressor" },
  { id: "knn", name: "KNN" },
  { id: "svr", name: "SVR" },
];

// ─────────────────────────────────────────────────────────────
// Default Form Data
// ─────────────────────────────────────────────────────────────
const DEFAULT_FORM_DATA: PredictionFormData = {
    tuition_fee: 24524.5,
    book_and_supplies: 1200,
    food_housing_on_campus: 10400,
    other_expenses_on_campus: 2821,
    food_housing_off_campus: 10140,
    other_expenses_off_campus: 3520,
    other_expenses_off_campus_family: 3689,
    total_num_applicant: 4305.5,
    total_percent_admitted: 73,
    total_percent_admitted_enrolled: 25,
    num_submitted_sat: 91,
    pct_submitted_sat: 21,
    num_submitted_act: 135,
    pct_submitted_act: 31,
    sat_25th_pct_rw: 460,
    total_enrollment: 6397,
    international_student_percent: 3,
    bs_2nd_major: 18,
    ms_2nd_major: 0,
    phd_2nd_major: 0,
    pct_awarded_aid: 73,
    pct_awarded_pell_grant: 32,
    avg_amount_awarded_pell_grant: 4440,
    tuition_revenue_per_fte: 19300,
    private_revenue_per_fte: 20720.5,
    academic_affairs_num_fte: 49,
    physical_item_circulation: 10639.5,
    digital_item_circulation: 76471,
    works_count: 89,
    cited_by_count: 1787.5,
    research_intensity: 0.4634433962264151,
    citation_impact: 18.30926916221033,
    research_efficiency: 173.81592039800995,
    country_code: "US",
    type: "education",
};

// ─────────────────────────────────────────────────────────────
// Components
// ─────────────────────────────────────────────────────────────
function StyledNumberInput({
  label,
  value,
  onChange,
  min,
  max,
  step,
  prefix,
  suffix,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">{prefix}</span>
        )}
      <input
        type="number"
          value={value ?? ""}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") {
              onChange(null);
              return;
            }
            const n = Number(raw);
            onChange(Number.isNaN(n) ? null : n);
          }}
        min={min}
        max={max}
        step={step}
          suppressHydrationWarning
          className={`
            w-full rounded-lg border border-gray-200 dark:border-gray-700 
            bg-white dark:bg-gray-800 text-gray-900 dark:text-white
            py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all
            ${prefix ? "pl-7 pr-3" : suffix ? "pl-3 pr-8" : "px-3"}
          `}
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">{suffix}</span>
        )}
      </div>
    </div>
  );
}

function SectionCard({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <button
              type="button"
        onClick={() => setOpen((v) => !v)}
        suppressHydrationWarning
        className="w-full flex items-center justify-between px-5 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
      >
        <span className="font-medium text-gray-900 dark:text-white text-sm">{title}</span>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
            </button>
      {open && (
        <div className="px-5 pb-5 pt-2 border-t border-gray-100 dark:border-gray-800">
          {children}
        </div>
      )}
    </div>
  );
}

function CircularGauge({ value, size = 160 }: { value: number; size?: number }) {
  const percentage = Math.min(Math.max(value, 0), 100);
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  // Color based on percentage
  const getColor = () => {
    if (percentage >= 70) return { stroke: "#10b981", bg: "from-emerald-500 to-green-500" };
    if (percentage >= 50) return { stroke: "#f59e0b", bg: "from-amber-500 to-yellow-500" };
    return { stroke: "#ef4444", bg: "from-red-500 to-rose-500" };
  };
  const colors = getColor();

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-gray-200 dark:text-gray-700"
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-4xl font-bold bg-gradient-to-r ${colors.bg} bg-clip-text text-transparent`}>
          {percentage.toFixed(1)}%
        </span>
        <span className="text-xs text-gray-500 dark:text-gray-400 mt-1">Graduation Rate</span>
      </div>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────
export default function PredictionPage() {
  const [formData, setFormData] = useState<PredictionFormData>(DEFAULT_FORM_DATA);
  const [isAutoMode, setIsAutoMode] = useState<boolean>(true);
  const [selectedModel, setSelectedModel] = useState<string>("stacking_regressor");
  const [prediction, setPrediction] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countryOptions, setCountryOptions] = useState<string[]>([]);
  const [typeOptions, setTypeOptions] = useState<string[]>([]);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const selectedModelName = useMemo(
    () => MODELS.find((m) => m.id === selectedModel)?.name || selectedModel,
    [selectedModel]
  );

  // Khi auto mode thay đổi, tự động set model thành stacking_regressor
  useEffect(() => {
    if (isAutoMode) {
      setSelectedModel("stacking_regressor");
    }
  }, [isAutoMode]);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const [countriesRes, typesRes] = await Promise.all([
          fetch("/api/countries"),
          fetch("/api/types"),
        ]);
        const countriesJson = countriesRes.ok ? await countriesRes.json() : { countries: [] };
        const typesJson = typesRes.ok ? await typesRes.json() : { types: [] };
        setCountryOptions(countriesJson.countries ?? []);
        setTypeOptions(typesJson.types ?? []);
      } catch (e) {
        console.error("Option load error:", e);
        setCountryOptions([]);
        setTypeOptions([]);
      }
    };
    loadOptions();
  }, []);

  const updateField = <K extends keyof PredictionFormData>(field: K, value: PredictionFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handlePredict = async () => {
    setLoading(true);
    setError(null);
    setPrediction(null);

    try {
      const payload = {
        data: { ...formData },
        model_name: selectedModel,
      };

      // Use Vercel serverless function - no external backend needed
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error! Status: ${response.status}`);
      }

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || "Prediction failed");
      }
      
      setPrediction(data.prediction);

      // Scroll to results
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
    } catch (err: any) {
      setError(err.message || "Failed to get prediction. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData(DEFAULT_FORM_DATA);
    setPrediction(null);
    setError(null);
  };

  const handleClear = () => {
    setFormData({
      tuition_fee: null,
      book_and_supplies: null,
      food_housing_on_campus: null,
      other_expenses_on_campus: null,
      food_housing_off_campus: null,
      other_expenses_off_campus: null,
      other_expenses_off_campus_family: null,
      total_num_applicant: null,
      total_percent_admitted: null,
      total_percent_admitted_enrolled: null,
      num_submitted_sat: null,
      pct_submitted_sat: null,
      num_submitted_act: null,
      pct_submitted_act: null,
      sat_25th_pct_rw: null,
      total_enrollment: null,
      international_student_percent: null,
      bs_2nd_major: null,
      ms_2nd_major: null,
      phd_2nd_major: null,
      pct_awarded_aid: null,
      pct_awarded_pell_grant: null,
      avg_amount_awarded_pell_grant: null,
      tuition_revenue_per_fte: null,
      private_revenue_per_fte: null,
      academic_affairs_num_fte: null,
      physical_item_circulation: null,
      digital_item_circulation: null,
      works_count: null,
      cited_by_count: null,
      research_intensity: null,
      citation_impact: null,
      research_efficiency: null,
      country_code: "",
      type: "",
    });
    setPrediction(null);
    setError(null);
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 px-6 py-10 mb-6">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIyIi8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
        <div className="relative max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/20 text-white/90 text-sm font-medium mb-4 backdrop-blur-sm">
            <span className="text-lg">🤖</span>
            Machine Learning Prediction
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">
            Graduation Rate Predictor
        </h1>
          <p className="text-lg text-white/80 max-w-2xl">
            Enter institution characteristics and use our trained ML models to predict 
            the expected graduation rate with high accuracy.
        </p>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 pb-12 space-y-8">
        {/* Model Selection */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Select ML Model
            </label>
            {/* Auto Mode Toggle */}
            <div className="flex items-center gap-3">
              <span className={`text-sm ${isAutoMode ? 'text-blue-600 dark:text-blue-400 font-medium' : 'text-gray-500 dark:text-gray-400'}`}>
                Auto
              </span>
              <button
                type="button"
                onClick={() => setIsAutoMode(!isAutoMode)}
                suppressHydrationWarning
                className={`
                  relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
                  ${isAutoMode 
                    ? 'bg-blue-600' 
                    : 'bg-gray-300 dark:bg-gray-600'
                  }
                `}
                aria-label="Toggle auto mode"
              >
                <span
                  className={`
                    inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                    ${isAutoMode ? 'translate-x-6' : 'translate-x-1'}
                  `}
                />
              </button>
            </div>
          </div>
          {!isAutoMode && (
            <div className="flex flex-wrap gap-2">
              {MODELS.map((model) => (
                <button
                  key={model.id}
                  type="button"
                  onClick={() => setSelectedModel(model.id)}
                  suppressHydrationWarning
                  className={`
                    px-4 py-2 rounded-lg text-sm font-medium transition-all
                    ${selectedModel === model.id
                      ? "bg-blue-600 text-white shadow-md"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                    }
                  `}
                >
                  {model.name}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Input Sections */}
        <section className="space-y-3">
          {/* Financial Information */}
          <SectionCard title="Financial Information" defaultOpen={true}>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              <StyledNumberInput label="Tuition & Fees" value={formData.tuition_fee} onChange={(v) => updateField("tuition_fee", v)} prefix="$" min={0} step={100} />
              <StyledNumberInput label="Books & Supplies" value={formData.book_and_supplies} onChange={(v) => updateField("book_and_supplies", v)} prefix="$" min={0} step={10} />
              <StyledNumberInput label="On-Campus Housing" value={formData.food_housing_on_campus} onChange={(v) => updateField("food_housing_on_campus", v)} prefix="$" min={0} step={100} />
              <StyledNumberInput label="Off-Campus Housing" value={formData.food_housing_off_campus} onChange={(v) => updateField("food_housing_off_campus", v)} prefix="$" min={0} step={100} />
              <StyledNumberInput label="Other On-Campus" value={formData.other_expenses_on_campus} onChange={(v) => updateField("other_expenses_on_campus", v)} prefix="$" min={0} step={10} />
              <StyledNumberInput label="Other Off-Campus" value={formData.other_expenses_off_campus} onChange={(v) => updateField("other_expenses_off_campus", v)} prefix="$" min={0} step={10} />
              <StyledNumberInput label="Family Off-Campus" value={formData.other_expenses_off_campus_family} onChange={(v) => updateField("other_expenses_off_campus_family", v)} prefix="$" min={0} step={10} />
          </div>
          </SectionCard>

          {/* Admission Statistics */}
          <SectionCard title="Admission Statistics" defaultOpen={true}>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              <StyledNumberInput label="Total Applicants" value={formData.total_num_applicant} onChange={(v) => updateField("total_num_applicant", v)} min={0} step={100} />
              <StyledNumberInput label="Admitted" value={formData.total_percent_admitted} onChange={(v) => updateField("total_percent_admitted", v)} suffix="%" min={0} max={100} step={1} />
              <StyledNumberInput label="Enrolled" value={formData.total_percent_admitted_enrolled} onChange={(v) => updateField("total_percent_admitted_enrolled", v)} suffix="%" min={0} max={100} step={1} />
              <StyledNumberInput label="SAT Submitted" value={formData.num_submitted_sat} onChange={(v) => updateField("num_submitted_sat", v)} min={0} step={10} />
              <StyledNumberInput label="SAT Percent" value={formData.pct_submitted_sat} onChange={(v) => updateField("pct_submitted_sat", v)} suffix="%" min={0} max={100} step={1} />
              <StyledNumberInput label="ACT Submitted" value={formData.num_submitted_act} onChange={(v) => updateField("num_submitted_act", v)} min={0} step={10} />
              <StyledNumberInput label="ACT Percent" value={formData.pct_submitted_act} onChange={(v) => updateField("pct_submitted_act", v)} suffix="%" min={0} max={100} step={1} />
              <StyledNumberInput label="SAT 25th %ile R&W" value={formData.sat_25th_pct_rw} onChange={(v) => updateField("sat_25th_pct_rw", v)} min={200} max={800} step={10} />
          </div>
          </SectionCard>

          {/* Enrollment & Demographics */}
          <SectionCard title="Enrollment & Demographics" defaultOpen={true}>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <StyledNumberInput label="Total Enrollment" value={formData.total_enrollment} onChange={(v) => updateField("total_enrollment", v)} min={0} step={100} />
              <StyledNumberInput label="International Students" value={formData.international_student_percent} onChange={(v) => updateField("international_student_percent", v)} suffix="%" min={0} max={100} step={1} />
          </div>
          </SectionCard>

          {/* Academic Programs */}
          <SectionCard title="Academic Programs" defaultOpen={false}>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <StyledNumberInput label="Bachelor's Programs" value={formData.bs_2nd_major} onChange={(v) => updateField("bs_2nd_major", v)} min={0} step={1} />
              <StyledNumberInput label="Master's Programs" value={formData.ms_2nd_major} onChange={(v) => updateField("ms_2nd_major", v)} min={0} step={1} />
              <StyledNumberInput label="PhD Programs" value={formData.phd_2nd_major} onChange={(v) => updateField("phd_2nd_major", v)} min={0} step={1} />
          </div>
          </SectionCard>

          {/* Financial Aid */}
          <SectionCard title="Financial Aid" defaultOpen={false}>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <StyledNumberInput label="Awarded Aid" value={formData.pct_awarded_aid} onChange={(v) => updateField("pct_awarded_aid", v)} suffix="%" min={0} max={100} step={1} />
              <StyledNumberInput label="Pell Grant" value={formData.pct_awarded_pell_grant} onChange={(v) => updateField("pct_awarded_pell_grant", v)} suffix="%" min={0} max={100} step={1} />
              <StyledNumberInput label="Avg Pell Grant" value={formData.avg_amount_awarded_pell_grant} onChange={(v) => updateField("avg_amount_awarded_pell_grant", v)} prefix="$" min={0} step={100} />
              <StyledNumberInput label="Tuition Revenue/FTE" value={formData.tuition_revenue_per_fte} onChange={(v) => updateField("tuition_revenue_per_fte", v)} prefix="$" min={0} step={100} />
              <StyledNumberInput label="Private Revenue/FTE" value={formData.private_revenue_per_fte} onChange={(v) => updateField("private_revenue_per_fte", v)} prefix="$" min={0} step={100} />
          </div>
          </SectionCard>

          {/* Academic Resources */}
          <SectionCard title="Academic Resources" defaultOpen={false}>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <StyledNumberInput label="Academic Affairs FTE" value={formData.academic_affairs_num_fte} onChange={(v) => updateField("academic_affairs_num_fte", v)} min={0} step={10} />
              <StyledNumberInput label="Physical Circulation" value={formData.physical_item_circulation} onChange={(v) => updateField("physical_item_circulation", v)} min={0} step={1000} />
              <StyledNumberInput label="Digital Circulation" value={formData.digital_item_circulation} onChange={(v) => updateField("digital_item_circulation", v)} min={0} step={1000} />
          </div>
          </SectionCard>

          {/* Research Metrics */}
          <SectionCard title="Research Metrics" defaultOpen={false}>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <StyledNumberInput label="Works Count" value={formData.works_count} onChange={(v) => updateField("works_count", v)} min={0} step={100} />
              <StyledNumberInput label="Cited By Count" value={formData.cited_by_count} onChange={(v) => updateField("cited_by_count", v)} min={0} step={100} />
              <StyledNumberInput label="Research Intensity" value={formData.research_intensity} onChange={(v) => updateField("research_intensity", v)} min={0} max={1} step={0.01} />
              <StyledNumberInput label="Citation Impact" value={formData.citation_impact} onChange={(v) => updateField("citation_impact", v)} min={0} step={0.01} />
              <StyledNumberInput label="Research Efficiency" value={formData.research_efficiency} onChange={(v) => updateField("research_efficiency", v)} min={0} max={1} step={0.01} />
            </div>
          </SectionCard>

          {/* Institution Info */}
          <SectionCard title="Institution Info" defaultOpen={false}>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
                  Country Code
                </label>
                <select
                  value={formData.country_code}
                  onChange={(e) => updateField("country_code", e.target.value)}
                  suppressHydrationWarning
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                >
                  <option value="">Select country</option>
                  {countryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
                  Institution Type
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => updateField("type", e.target.value)}
                  suppressHydrationWarning
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                >
                  <option value="">Select type</option>
                  {typeOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
          </div>
          </SectionCard>
        </section>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handlePredict}
            disabled={loading}
            suppressHydrationWarning
            className="flex-1 min-w-[180px] flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-sm font-semibold shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Predicting...</span>
              </>
            ) : (
              <span>Predict Graduation Rate</span>
            )}
          </button>
          <button
            onClick={handleReset}
            disabled={loading}
            suppressHydrationWarning
            className="px-6 py-4 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-semibold hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            Reset to Default
          </button>
          <button
            onClick={handleClear}
            disabled={loading}
            suppressHydrationWarning
            className="px-6 py-4 bg-white text-gray-700 border border-gray-300 dark:bg-gray-900 dark:text-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            Clear All
          </button>
        </div>

      {/* Results Section */}
        <div ref={resultsRef}>
        {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-6">
              <div className="flex items-center gap-3">
                <span className="text-2xl">⚠️</span>
              <div>
                  <h3 className="font-semibold text-red-800 dark:text-red-400">Prediction Error</h3>
                  <p className="text-sm text-red-600 dark:text-red-400 mt-1">{error}</p>
              </div>
            </div>
          </div>
        )}

        {prediction !== null && (
            <div className="bg-gradient-to-br from-emerald-50 via-green-50 to-teal-50 dark:from-emerald-900/20 dark:via-green-900/20 dark:to-teal-900/20 rounded-2xl border border-emerald-200 dark:border-emerald-800 p-8 shadow-xl">
              <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-emerald-900 dark:text-emerald-300 mb-2">
                  Prediction Result
                </h3>
                  {!isAutoMode && (
                    <p className="text-sm text-emerald-700 dark:text-emerald-400 mb-2">
                      Model: <span className="font-medium">{selectedModelName}</span>
                    </p>
                  )}
                  <p className="text-sm text-emerald-600 dark:text-emerald-400">
                    Based on the provided institution characteristics.
                  </p>
                </div>
                <div className="flex-shrink-0">
                  <CircularGauge value={prediction * 100} size={160} />
                </div>
              </div>
            </div>
          )}
            </div>
            
      </div>
    </div>
  );
}
