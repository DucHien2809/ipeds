// src/app/(dashboard)/recommendation/page.tsx
"use client";

import Link from "next/link";
import { useRef, useState, useMemo, useEffect } from "react";

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
type AcademicProfile = {
  satRW: number | null;
  satMath: number | null;
  gpaBand: string;
  intendedMajor: string[];
};

type FinancialProfile = {
  budgetPerYear: number;
  housing: "on-campus" | "off-campus" | "family" | "";
  maxTuition: number | null;
};

type PersonalPreferences = {
  researchImportance: number;
  affordabilityImportance: number;
  gradRateImportance: number;
  campusSizePreference: number;
  diversityImportance: number;
  aidImportance: number;
  publicPreferred: boolean;
  privatePreferred: boolean;
  region: string;
  urbanity: "urban" | "suburban" | "rural" | "";
  researchIntensity: "low" | "medium" | "high" | "";
};

type RecommendationRequest = {
  academic: Omit<AcademicProfile, "intendedMajor"> & { intendedMajor: string };
  financial: FinancialProfile;
  personal: PersonalPreferences;
};

type FitBreakdown = {
  academicFit: number;
  financialFit: number;
  gradSuccess: number;
  campusMatch: number;
  researchMatch: number;
};

type UniversityRecommendation = {
  unitid: number;
  name: string;
  country: string;
  type: "Public" | "Private";
  estimatedCost: number;
  majorsHighlighted: string[];
  fitScore: number;
  safetyBand: "Safety" | "Match" | "Reach";
  tags: string[];
  breakdown: FitBreakdown;
  explanation: string;
};

type RecommendationResponse = {
  recommendations: UniversityRecommendation[];
};

// ─────────────────────────────────────────────────────────────
// Utils
// ─────────────────────────────────────────────────────────────
function roundTo(x: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(x * factor) / factor;
}

function normalizeMajorLabel(label: string): string {
  return label
    .trim()
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .replace(/^['"]+/, "")
    .replace(/['"]+$/, "")
    .trim();
}

// ─────────────────────────────────────────────────────────────
// Step Indicator Component
// ─────────────────────────────────────────────────────────────
function StepIndicator({
  currentStep,
  onStepClick,
}: {
  currentStep: number;
  onStepClick: (step: number) => void;
}) {
  const steps = [
    { num: 1, label: "Academic" },
    { num: 2, label: "Financial" },
    { num: 3, label: "Preferences" },
  ];

  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {steps.map((step, idx) => (
        <div key={step.num} className="flex items-center">
          <button
            type="button"
            onClick={() => onStepClick(step.num)}
            suppressHydrationWarning
            className={`
              flex items-center gap-2 px-4 py-2 rounded-full transition-all duration-300
              ${
                currentStep === step.num
                  ? "bg-violet-600 text-white"
                  : currentStep > step.num
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                  : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
              }
            `}
          >
            <span className="w-5 h-5 rounded-full bg-current/20 flex items-center justify-center text-xs font-bold">
              {currentStep > step.num ? "✓" : step.num}
            </span>
            <span className="font-medium text-sm hidden sm:inline">{step.label}</span>
          </button>
          {idx < steps.length - 1 && (
            <div className={`w-8 h-0.5 mx-2 transition-colors ${currentStep > step.num ? "bg-emerald-400" : "bg-gray-300 dark:bg-gray-700"}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Custom Slider Component
// ─────────────────────────────────────────────────────────────
function StyledSlider({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  formatValue,
  gradient = "from-violet-500 to-indigo-500",
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min: number;
  max: number;
  step?: number;
  formatValue?: (val: number) => string;
  gradient?: string;
}) {
  const percentage = ((value - min) / (max - min)) * 100;

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </label>
        <span className={`text-sm font-bold bg-gradient-to-r ${gradient} bg-clip-text text-transparent`}>
          {formatValue ? formatValue(value) : value}
        </span>
      </div>
      <div className="relative">
        <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div
            className={`h-full bg-gradient-to-r ${gradient} transition-all duration-150`}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          suppressHydrationWarning
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Score Bar Component
// ─────────────────────────────────────────────────────────────
function ScoreBar({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-gray-600 dark:text-gray-400">{label}</span>
        <span className="font-semibold text-gray-900 dark:text-gray-100">{roundTo(value, 0)}</span>
      </div>
      <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
        <div
          className={`h-full ${color} transition-all duration-500`}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Safety Badge Component
// ─────────────────────────────────────────────────────────────
function SafetyBadge({ band }: { band: "Safety" | "Match" | "Reach" }) {
  const config = {
    Safety: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
    Match: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    Reach: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${config[band]}`}>
      {band}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────
// Main Page Component
// ─────────────────────────────────────────────────────────────
export default function RecommendationPage() {
  const [currentStep, setCurrentStep] = useState(1);

  const [academic, setAcademic] = useState<AcademicProfile>({
    satRW: 550,
    satMath: 550,
    gpaBand: "3.0-3.5",
  intendedMajor: [],
  });

  const [financial, setFinancial] = useState<FinancialProfile>({
    budgetPerYear: 35000,
    housing: "",
    maxTuition: null,
  });

  const [personal, setPersonal] = useState<PersonalPreferences>({
    researchImportance: 6,
    affordabilityImportance: 7,
    gradRateImportance: 7,
    campusSizePreference: 5,
    diversityImportance: 5,
    aidImportance: 6,
    publicPreferred: true,
    privatePreferred: true,
    region: "",
    urbanity: "",
    researchIntensity: "",
  });

  const [recommendations, setRecommendations] = useState<UniversityRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [majorOptions, setMajorOptions] = useState<string[]>([]);
  const [majorSearch, setMajorSearch] = useState("");
  const [majorDropdownOpen, setMajorDropdownOpen] = useState(false);

  const resultsRef = useRef<HTMLDivElement | null>(null);

  // Composite SAT score display
  const compositeSAT = useMemo(() => {
    return (academic.satRW ?? 0) + (academic.satMath ?? 0);
  }, [academic.satRW, academic.satMath]);

  useEffect(() => {
    const loadMajors = async () => {
      try {
        const res = await fetch("/api/majors");
        if (!res.ok) throw new Error("Failed to load majors");
        const data = await res.json();
        setMajorOptions(data.majors ?? []);
      } catch (e) {
        console.error("Major list load error:", e);
        setMajorOptions([]);
      }
    };
    loadMajors();
  }, []);

  const handleGetRecommendations = async () => {
  setLoading(true);
  setError(null);

  const payload: RecommendationRequest = {
      academic: { ...academic, intendedMajor: academic.intendedMajor.join(", ") },
      financial,
      personal,
    };

    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`Server error (${res.status}): ${text || "failed to compute recommendations"}`);
      }

      const data = (await res.json()) as RecommendationResponse;
      setRecommendations(data.recommendations ?? []);
      setShowResults(true);

      // Scroll to results after a brief delay
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (e: any) {
      console.error("Recommendation error:", e);
      setError(e?.message || "Failed to get recommendations. Please try again.");
      setRecommendations([]);
    } finally {
      setLoading(false);
    }
  };

  const nextStep = () => setCurrentStep((s) => Math.min(s + 1, 3));
  const prevStep = () => setCurrentStep((s) => Math.max(s - 1, 1));

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-indigo-600 to-purple-700 px-6 py-10 mb-8">
        <div className="relative max-w-4xl mx-auto text-center">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">
            University Recommendations
        </h1>
          <p className="text-white/80 max-w-2xl mx-auto">
            Answer a few questions about your academic profile, budget, and preferences to find matching universities.
          </p>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-6 pb-12">
        {/* Step Indicator */}
        <StepIndicator currentStep={currentStep} onStepClick={setCurrentStep} />

        {/* Form Container */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          {/* Step 1: Academic Profile */}
          {currentStep === 1 && (
            <div className="p-6 md:p-8 space-y-6 animate-fadeIn">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Academic Profile</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Tell us about your test scores and academic interests</p>
              </div>

              {/* SAT Scores */}
              <div className="grid md:grid-cols-2 gap-6">
                <StyledSlider
                  label="SAT Reading & Writing"
                  value={academic.satRW ?? 500}
                  onChange={(val) => setAcademic((prev) => ({ ...prev, satRW: val }))}
                  min={200}
                  max={800}
                  step={10}
                  gradient="from-blue-500 to-cyan-500"
                />
                <StyledSlider
                  label="SAT Math"
                  value={academic.satMath ?? 500}
                  onChange={(val) => setAcademic((prev) => ({ ...prev, satMath: val }))}
                  min={200}
                  max={800}
                  step={10}
                  gradient="from-purple-500 to-pink-500"
                />
              </div>

              {/* Composite Score Display */}
              <div className="bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-900/20 dark:to-indigo-900/20 rounded-xl p-4 border border-violet-100 dark:border-violet-800/50">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Composite SAT Score</span>
                  <span className="text-2xl font-bold bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">
                    {compositeSAT}
                  </span>
                </div>
                <div className="mt-2 h-2 bg-white dark:bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-500 to-indigo-500"
                    style={{ width: `${((compositeSAT - 400) / 1200) * 100}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>400</span>
                  <span>1600</span>
              </div>
            </div>

              {/* GPA and Major */}
              <div className="grid md:grid-cols-2 gap-6">
              <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    GPA Band
                </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: "<3.0", label: "< 3.0" },
                      { value: "3.0-3.5", label: "3.0 - 3.5" },
                      { value: "3.5-4.0", label: "3.5 - 4.0" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAcademic((prev) => ({ ...prev, gpaBand: opt.value }))}
                        suppressHydrationWarning
                        className={`
                          px-3 py-2.5 rounded-lg text-sm font-medium transition-all
                          ${
                            academic.gpaBand === opt.value
                              ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-500/30"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                          }
                        `}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Intended Majors
                </label>
                
                {/* Selected chips */}
                {academic.intendedMajor.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {academic.intendedMajor.map((m) => (
                      <span
                        key={m}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 text-sm rounded-full"
                      >
                        {m}
                        <button
                          type="button"
                          onClick={() => setAcademic((prev) => ({
                            ...prev,
                            intendedMajor: prev.intendedMajor.filter((x) => x !== m),
                          }))}
                          className="hover:bg-violet-200 dark:hover:bg-violet-800 rounded-full p-0.5 transition-colors"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAcademic((prev) => ({ ...prev, intendedMajor: [] }))}
                      className="text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 underline"
                    >
                      Clear all
                    </button>
                  </div>
                )}

                {/* Search and select */}
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search and select majors..."
                    value={majorSearch}
                    onChange={(e) => setMajorSearch(e.target.value)}
                    onFocus={() => setMajorDropdownOpen(true)}
                    suppressHydrationWarning
                    className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
                  />
                  {majorDropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setMajorDropdownOpen(false)}
                      />
                      <div className="absolute z-20 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                        {majorOptions
                          .filter((m) => m.toLowerCase().includes(majorSearch.toLowerCase()))
                          .slice(0, 20)
                          .map((m) => {
                            const isSelected = academic.intendedMajor.includes(m);
                            return (
                              <button
                                key={m}
                                type="button"
                                onClick={() => {
                                  if (isSelected) {
                                    setAcademic((prev) => ({
                                      ...prev,
                                      intendedMajor: prev.intendedMajor.filter((x) => x !== m),
                                    }));
                                  } else {
                                    setAcademic((prev) => ({
                                      ...prev,
                                      intendedMajor: [...prev.intendedMajor, m],
                                    }));
                                  }
                                }}
                                className={`
                                  w-full px-4 py-2.5 text-left text-sm flex items-center justify-between
                                  hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors
                                  ${isSelected ? "bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300" : "text-gray-700 dark:text-gray-300"}
                                `}
                              >
                                <span>{m}</span>
                                {isSelected && (
                                  <svg className="w-4 h-4 text-violet-600" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                  </svg>
                                )}
                              </button>
                            );
                          })}
                        {majorOptions.filter((m) => m.toLowerCase().includes(majorSearch.toLowerCase())).length === 0 && (
                          <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                            No majors found
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  {academic.intendedMajor.length === 0
                    ? "Select one or more majors (optional)"
                    : `${academic.intendedMajor.length} major${academic.intendedMajor.length > 1 ? "s" : ""} selected`}
                </p>
              </div>
              </div>
            </div>
          )}

          {/* Step 2: Financial Profile */}
          {currentStep === 2 && (
            <div className="p-6 md:p-8 space-y-6 animate-fadeIn">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Financial Profile</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Help us understand your budget constraints</p>
              </div>

              <StyledSlider
                label="Annual Budget"
                value={financial.budgetPerYear}
                onChange={(val) => setFinancial((prev) => ({ ...prev, budgetPerYear: val }))}
                  min={5000}
                  max={80000}
                  step={1000}
                formatValue={(val) => `$${val.toLocaleString()}`}
                gradient="from-emerald-500 to-teal-500"
              />

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Housing Preference
                  </label>
                  <div className="space-y-2">
                    {[
                      { value: "", label: "No preference" },
                      { value: "on-campus", label: "On-campus" },
                      { value: "off-campus", label: "Off-campus" },
                      { value: "family", label: "With family" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFinancial((prev) => ({ ...prev, housing: opt.value as FinancialProfile["housing"] }))}
                        suppressHydrationWarning
                        className={`
                          w-full px-4 py-2.5 rounded-lg text-sm font-medium transition-all text-left
                          ${
                            financial.housing === opt.value
                              ? "bg-emerald-600 text-white"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                          }
                        `}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Maximum Tuition (Optional)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">$</span>
                  <input
                    type="number"
                    value={financial.maxTuition ?? ""}
                      onChange={(e) => setFinancial((prev) => ({ ...prev, maxTuition: e.target.value === "" ? null : Number(e.target.value) }))}
                      placeholder="No limit"
                      suppressHydrationWarning
                      className="w-full pl-8 pr-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                    />
                  </div>
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    Leave empty for no maximum limit
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Personal Preferences */}
          {currentStep === 3 && (
            <div className="p-6 md:p-8 space-y-6 animate-fadeIn">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Personal Preferences</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">What matters most to you in a university?</p>
              </div>

              {/* Importance Sliders */}
              <div className="grid md:grid-cols-2 gap-6">
                <StyledSlider
                  label="Affordability"
                  value={personal.affordabilityImportance}
                  onChange={(val) => setPersonal((prev) => ({ ...prev, affordabilityImportance: val }))}
                  min={0}
                  max={10}
                  gradient="from-emerald-500 to-teal-500"
                />
                <StyledSlider
                  label="Graduation Rate"
                  value={personal.gradRateImportance}
                  onChange={(val) => setPersonal((prev) => ({ ...prev, gradRateImportance: val }))}
                  min={0}
                  max={10}
                  gradient="from-blue-500 to-cyan-500"
                />
                <StyledSlider
                  label="Research Opportunities"
                  value={personal.researchImportance}
                  onChange={(val) => setPersonal((prev) => ({ ...prev, researchImportance: val }))}
                  min={0}
                  max={10}
                  gradient="from-purple-500 to-pink-500"
                />
                <StyledSlider
                  label="Financial Aid"
                  value={personal.aidImportance}
                  onChange={(val) => setPersonal((prev) => ({ ...prev, aidImportance: val }))}
                  min={0}
                  max={10}
                  gradient="from-amber-500 to-orange-500"
                />
                <StyledSlider
                  label="Campus Size"
                  value={personal.campusSizePreference}
                  onChange={(val) => setPersonal((prev) => ({ ...prev, campusSizePreference: val }))}
                  min={0}
                  max={10}
                  formatValue={(val) => (val < 4 ? "Small" : val < 7 ? "Medium" : "Large")}
                  gradient="from-rose-500 to-red-500"
                />
                <StyledSlider
                  label="Diversity"
                  value={personal.diversityImportance}
                  onChange={(val) => setPersonal((prev) => ({ ...prev, diversityImportance: val }))}
                    min={0}
                    max={10}
                  gradient="from-indigo-500 to-violet-500"
                  />
            </div>

              {/* Institution Type */}
                <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  Institution Type
                  </label>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setPersonal((prev) => ({ ...prev, publicPreferred: !prev.publicPreferred }))}
                    suppressHydrationWarning
                    className={`
                      px-4 py-2 rounded-lg text-sm font-medium transition-all
                      ${
                        personal.publicPreferred
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                      }
                    `}
                  >
                    Public
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersonal((prev) => ({ ...prev, privatePreferred: !prev.privatePreferred }))}
                    suppressHydrationWarning
                    className={`
                      px-4 py-2 rounded-lg text-sm font-medium transition-all
                      ${
                        personal.privatePreferred
                          ? "bg-purple-600 text-white"
                          : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                      }
                    `}
                  >
                    Private
                  </button>
                </div>
              </div>

              {/* Region */}
                <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Preferred State (Optional)
                  </label>
                  <input
                    type="text"
                    value={personal.region}
                  onChange={(e) => setPersonal((prev) => ({ ...prev, region: e.target.value }))}
                  placeholder="e.g. CA, NY, TX..."
                  suppressHydrationWarning
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
                />
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="px-6 md:px-8 py-4 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
            <button
              type="button"
              onClick={prevStep}
              disabled={currentStep === 1}
              suppressHydrationWarning
              className={`
                flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
                ${
                  currentStep === 1
                    ? "text-gray-400 cursor-not-allowed"
                    : "text-gray-700 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-700"
                }
              `}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back
            </button>

            {currentStep < 3 ? (
              <button
                type="button"
                onClick={nextStep}
                suppressHydrationWarning
                className="flex items-center gap-2 px-6 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-sm font-semibold transition-all"
              >
                Continue
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGetRecommendations}
                disabled={loading}
                suppressHydrationWarning
                className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Finding...
                  </>
                ) : (
                  "Find Universities"
                )}
              </button>
            )}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
            <p className="text-red-700 dark:text-red-300 text-sm">{error}</p>
          </div>
        )}

        {/* Results Section */}
        <section ref={resultsRef} className="mt-12 space-y-6">
          {showResults && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    Your Matches
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    {recommendations.length} universities found based on your profile
                  </p>
                </div>
                {recommendations.length > 0 && (
                  <div className="flex gap-2">
                    <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-medium rounded-full">
                      {recommendations.filter((r) => r.safetyBand === "Safety").length} Safety
                    </span>
                    <span className="px-3 py-1 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-xs font-medium rounded-full">
                      {recommendations.filter((r) => r.safetyBand === "Match").length} Match
                    </span>
                    <span className="px-3 py-1 bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-xs font-medium rounded-full">
                      {recommendations.filter((r) => r.safetyBand === "Reach").length} Reach
                    </span>
                  </div>
                )}
              </div>

        {recommendations.length === 0 && !loading && (
                <div className="text-center py-12 bg-gray-50 dark:bg-gray-800/50 rounded-2xl">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    No matches found
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400 text-sm max-w-md mx-auto">
                    Try adjusting your filters or increasing your budget to see more options.
                  </p>
                </div>
        )}

        <div className="space-y-4">
                {recommendations.map((uni, index) => (
            <article
              key={uni.unitid}
                    className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden group"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <div className="p-6">
                      {/* Header Row */}
                      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/institution/${uni.unitid}`}
                            className="text-lg font-bold text-gray-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-400 transition-colors line-clamp-1"
                          >
                    {uni.name}
                  </Link>
                          <div className="flex items-center gap-2 mt-1 text-sm text-gray-500 dark:text-gray-400">
                            <span>{uni.country}</span>
                            <span>•</span>
                            <span>{uni.type}</span>
                            <span>•</span>
                            <span className="font-medium text-gray-700 dark:text-gray-300">
                      {new Intl.NumberFormat("en-US", {
                        style: "currency",
                        currency: "USD",
                        maximumFractionDigits: 0,
                              }).format(uni.estimatedCost)}/yr
                    </span>
                  </div>

                          {/* Tags */}
                          <div className="flex flex-wrap gap-2 mt-3">
                            <SafetyBadge band={uni.safetyBand} />
                            {uni.tags.slice(0, 4).map((tag) => (
                              <span
                                key={tag}
                                className="px-2.5 py-1 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 text-xs font-medium rounded-full"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>

                          {/* Majors */}
                  {uni.majorsHighlighted.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 mt-3">
                              <span className="text-xs text-gray-500 dark:text-gray-400">Top programs:</span>
                      {uni.majorsHighlighted.map((raw) => {
                        const m = normalizeMajorLabel(raw);
                        return (
                          <span
                            key={m}
                                    className="px-2 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs font-medium rounded-md"
                          >
                            {m}
                          </span>
                        );
                      })}
                    </div>
                  )}
                        </div>

                        {/* Fit Score */}
                        <div className="flex lg:flex-col items-center lg:items-end gap-2">
                          <div className="relative">
                            <svg className="w-20 h-20 transform -rotate-90">
                              <circle cx="40" cy="40" r="36" fill="none" strokeWidth="6" className="stroke-gray-200 dark:stroke-gray-700" />
                              <circle
                                cx="40"
                                cy="40"
                                r="36"
                                fill="none"
                                strokeWidth="6"
                                strokeLinecap="round"
                                className="stroke-violet-500"
                                strokeDasharray={`${(uni.fitScore / 100) * 226.2} 226.2`}
                              />
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="text-xl font-bold text-gray-900 dark:text-white">
                                {roundTo(uni.fitScore, 0)}
                    </span>
                            </div>
                          </div>
                          <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                            {uni.fitScore >= 85 ? "Excellent" : uni.fitScore >= 70 ? "Good" : "Fair"} Match
                      </span>
                  </div>
                </div>

                      {/* Score Breakdown */}
                      <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                          <ScoreBar label="Academic" value={uni.breakdown.academicFit} color="bg-blue-500" />
                          <ScoreBar label="Financial" value={uni.breakdown.financialFit} color="bg-emerald-500" />
                          <ScoreBar label="Graduation" value={uni.breakdown.gradSuccess} color="bg-amber-500" />
                          <ScoreBar label="Campus" value={uni.breakdown.campusMatch} color="bg-purple-500" />
                          <ScoreBar label="Research" value={uni.breakdown.researchMatch} color="bg-rose-500" />
                </div>
              </div>

              {/* Explanation */}
                      <details className="mt-4 group/details">
                        <summary className="cursor-pointer text-sm text-violet-600 dark:text-violet-400 font-medium hover:text-violet-700 dark:hover:text-violet-300 transition-colors flex items-center gap-1">
                          <span>View detailed analysis</span>
                          <svg className="w-4 h-4 transition-transform group-open/details:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </summary>
                        <p className="mt-3 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {uni.explanation}
                        </p>
                      </details>
              </div>
            </article>
          ))}
        </div>
            </>
          )}
      </section>

      </div>

      {/* Animation Styles */}
      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
