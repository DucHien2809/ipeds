// src/app/(dashboard)/recommendation/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// ---------- Types ----------

type AcademicProfile = {
  satRW: number | null;
  satMath: number | null;
  gpaBand: string;
  intendedMajor: string;
};

type FinancialProfile = {
  budgetPerYear: number;
  housing: "on-campus" | "off-campus" | "family" | "";
  maxTuition: number | null;
};

type PersonalPreferences = {
  researchImportance: number;      // 0–10
  affordabilityImportance: number; // 0–10
  gradRateImportance: number;      // 0–10
  campusSizePreference: number;    // 0–10
  diversityImportance: number;     // 0–10
  aidImportance: number;
  publicPreferred: boolean;
  privatePreferred: boolean;
  region: string;
  urbanity: "urban" | "suburban" | "rural" | "";
  researchIntensity: "low" | "medium" | "high" | "";
};

type RecommendationRequest = {
  academic: AcademicProfile;
  financial: FinancialProfile;
  personal: PersonalPreferences;
};

type FitBreakdown = {
  academicFit: number;    // 0–100
  financialFit: number;   // 0–100
  gradSuccess: number;    // 0–100
  campusMatch: number;    // 0–100
  researchMatch: number;  // 0–100
};

type UniversityRecommendation = {
  unitid: number;
  name: string;
  country: string;
  type: "Public" | "Private";
  estimatedCost: number;
  majorsHighlighted: string[];
  fitScore: number;  // 0–100
  safetyBand: "Safety" | "Match" | "Reach";
  tags: string[];    // e.g. ["High Research", "Affordable"]
  breakdown: FitBreakdown;
  explanation: string;
};

type RecommendationResponse = {
  recommendations: UniversityRecommendation[];
};


// Simple rounding helper for display
function roundTo(x: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(x * factor) / factor;
}


type CollapsibleCardProps = {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
};

function CollapsibleCard({
  title,
  subtitle,
  defaultOpen = true,
  children,
}: CollapsibleCardProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-lg border bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <div>
          <div className="text-sm font-semibold">{title}</div>
          {subtitle && (
            <div className="text-xs text-gray-500">{subtitle}</div>
          )}
        </div>
        <div className="text-xs text-gray-500">
          {open ? "Hide" : "Show"}
        </div>
      </button>
      {open && <div className="border-t px-4 py-4 space-y-3">{children}</div>}
    </div>
  );
}

// ---------- Main Page ----------
function normalizeMajorLabel(label: string): string {
  return label
    .trim()
    // drop leading/trailing brackets
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    // drop leading/trailing quotes
    .replace(/^['"]+/, "")
    .replace(/['"]+$/, "")
    .trim();
}

export default function RecommendationPage() {
  // Input state
  const [academic, setAcademic] = useState<AcademicProfile>({
    satRW: 500,
    satMath: 500,
    gpaBand: "",
    intendedMajor: "",
  });

  const [financial, setFinancial] = useState<FinancialProfile>({
    budgetPerYear: 30000,
    housing: "",
    maxTuition: null,
  });

  const [personal, setPersonal] = useState<PersonalPreferences>({
    researchImportance: 7,
    affordabilityImportance: 8,
    gradRateImportance: 7,
    campusSizePreference: 5,
    diversityImportance: 6,
    aidImportance: 7,
    publicPreferred: true,
    privatePreferred: true,
    region: "",
    urbanity: "",
    researchIntensity: "",
  });

  // Output state
  const [recommendations, setRecommendations] = useState<UniversityRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);

  const handleGetRecommendations = async () => {
  setLoading(true);
  setError(null);

  const payload: RecommendationRequest = {
      academic,
      financial,
      personal,
    };

    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        // If the server returned an error code (e.g. 400/500)
        const text = await res.text().catch(() => "");
        throw new Error(
          `Server error (${res.status}): ${
            text || "failed to compute recommendations"
          }`,
        );
      }

      const data = (await res.json()) as RecommendationResponse;

      setRecommendations(data.recommendations ?? []);
    } catch (e: any) {
      // Network error, invalid JSON, or explicit throw above
      console.error("Recommendation error:", e);
      setError(
        e?.message || "Failed to get recommendations. Please try again.",
      );
      setRecommendations([]);
    } finally {
      setLoading(false);

      // Scroll to results even on failure (so the user sees the error)
      if (resultsRef.current) {
        resultsRef.current.scrollIntoView({ behavior: "smooth" });
      }
    }
  };


  return (
    <div className="p-6 space-y-8">
      {/* 1. Page Header */}
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">
          Find Your Best-Fit University
        </h1>
        <p className="max-w-2xl text-sm text-gray-600">
          Enter your academic, financial, and personal preferences. Our
          recommendation system will build a ranked list of universities that
          match your profile.
        </p>
      </header>

      {/* 2. Input Section */}
      <section className="grid gap-6 lg:grid-cols-[3fr,2fr]">
        {/* Left: Questions / Inputs in collapsible cards */}
        <div className="space-y-4">
          {/* Section A: Academic Profile */}
          <CollapsibleCard
            title="Section A: Academic Profile"
            subtitle="Scores, GPA band, and intended major."
            defaultOpen={true}
          >
            {/* SAT inputs */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="flex items-center justify-between text-xs font-medium text-gray-700">
                  <span>SAT Reading & Writing</span>
                  <span className="text-gray-500">
                    {academic.satRW ?? "500"}
                  </span>
                </label>
                <input
                  type="range"
                  min={200}
                  max={800}
                  step={10}
                  value={academic.satRW ?? 500}
                  onChange={(e) =>
                    setAcademic((prev) => ({
                      ...prev,
                      satRW: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full"
                />
              </div>
              <div>
                <label className="flex items-center justify-between text-xs font-medium text-gray-700">
                  <span>SAT Math</span>
                  <span className="text-gray-500">
                    {academic.satMath ?? "500"}
                  </span>
                </label>
                <input
                  type="range"
                  min={200}
                  max={800}
                  step={10}
                  value={academic.satMath ?? 500}
                  onChange={(e) =>
                    setAcademic((prev) => ({
                      ...prev,
                      satMath: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full"
                />
              </div>
            </div>

            {/* GPA band */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-gray-700">
                  GPA band
                </label>
                <select
                  value={academic.gpaBand}
                  onChange={(e) =>
                    setAcademic((prev) => ({
                      ...prev,
                      gpaBand: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded border px-2 py-1 text-sm"
                >
                  <option value="">Select band…</option>
                  <option value="<3.0">&lt; 3.0</option>
                  <option value="3.0-3.5">3.0–3.5</option>
                  <option value="3.5-4.0">3.5–4.0</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-700">
                  Intended major
                </label>
                <input
                  type="text"
                  value={academic.intendedMajor}
                  onChange={(e) =>
                    setAcademic((prev) => ({
                      ...prev,
                      intendedMajor: e.target.value,
                    }))
                  }
                  placeholder="e.g. Computer Science"
                  className="mt-1 w-full rounded border px-2 py-1 text-sm"
                />
              </div>
            </div>
          </CollapsibleCard>

          {/* Section B: Financial Profile */}
          <CollapsibleCard
            title="Section B: Financial Profile"
            subtitle="Budget, housing, and tuition constraints."
            defaultOpen={true}
          >
            <div className="space-y-3">
              <div>
                <label className="flex items-center justify-between text-xs font-medium text-gray-700">
                  <span>Budget per year (USD)</span>
                  <span className="text-gray-500">
                    {new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 0,
                    }).format(financial.budgetPerYear)}
                  </span>
                </label>
                <input
                  type="range"
                  min={5000}
                  max={80000}
                  step={1000}
                  value={financial.budgetPerYear}
                  onChange={(e) =>
                    setFinancial((prev) => ({
                      ...prev,
                      budgetPerYear: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-gray-700">
                    Housing preference
                  </label>
                  <select
                    value={financial.housing}
                    onChange={(e) =>
                      setFinancial((prev) => ({
                        ...prev,
                        housing: e.target.value as FinancialProfile["housing"],
                      }))
                    }
                    className="mt-1 w-full rounded border px-2 py-1 text-sm"
                  >
                    <option value="">No preference</option>
                    <option value="on-campus">On-campus</option>
                    <option value="off-campus">Off-campus</option>
                    <option value="family">With family</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-700">
                    Maximum tuition (optional)
                  </label>
                  <input
                    type="number"
                    value={financial.maxTuition ?? ""}
                    onChange={(e) =>
                      setFinancial((prev) => ({
                        ...prev,
                        maxTuition:
                          e.target.value === ""
                            ? null
                            : Number(e.target.value),
                      }))
                    }
                    placeholder="e.g. 40000"
                    className="mt-1 w-full rounded border px-2 py-1 text-sm"
                  />
                </div>
              </div>
            </div>
          </CollapsibleCard>

          {/* Section C: Personal Preferences */}
          <CollapsibleCard
            title="Section C: Personal Preferences"
            subtitle="What matters most to you in your university experience."
            defaultOpen={true}
          >
            {/* Importance sliders */}
            <div className="space-y-3">
              {[
                {
                  key: "researchImportance" as const,
                  label: "Research importance",
                },
                {
                  key: "affordabilityImportance" as const,
                  label: "Affordability importance",
                },
                {
                  key: "gradRateImportance" as const,
                  label: "Graduation rate importance",
                },
                { key: "aidImportance" as const, 
                  label: "Aid & scholarships importance", 
                },
                {
                  key: "campusSizePreference" as const,
                  label: "Campus size preference",
                },
                {
                  key: "diversityImportance" as const,
                  label: "Diversity importance",
                },
              ].map((item) => (
                <div key={item.key}>
                  <label className="flex items-center justify-between text-xs font-medium text-gray-700">
                    <span>{item.label}</span>
                    <span className="text-gray-500">
                      {personal[item.key]}
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={personal[item.key]}
                    onChange={(e) =>
                      setPersonal((prev) => ({
                        ...prev,
                        [item.key]: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full"
                  />
                </div>
              ))}
            </div>

            {/* Checkboxes and dropdowns */}
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <input
                    id="pref-public"
                    type="checkbox"
                    checked={personal.publicPreferred}
                    onChange={(e) =>
                      setPersonal((prev) => ({
                        ...prev,
                        publicPreferred: e.target.checked,
                      }))
                    }
                    className="h-4 w-4"
                  />
                  <label htmlFor="pref-public">Public</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="pref-private"
                    type="checkbox"
                    checked={personal.privatePreferred}
                    onChange={(e) =>
                      setPersonal((prev) => ({
                        ...prev,
                        privatePreferred: e.target.checked,
                      }))
                    }
                    className="h-4 w-4"
                  />
                  <label htmlFor="pref-private">Private</label>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                {/* <div>
                  <label className="text-xs font-medium text-gray-700">
                    Country / Region
                  </label>
                  <input
                    type="text"
                    value={personal.region}
                    onChange={(e) =>
                      setPersonal((prev) => ({
                        ...prev,
                        region: e.target.value,
                      }))
                    }
                    placeholder="e.g. USA, Europe, Asia"
                    className="mt-1 w-full rounded border px-2 py-1 text-sm"
                  />
                </div> */}

                {/* <div>
                  <label className="text-xs font-medium text-gray-700">
                    Environment
                  </label>
                  <select
                    value={personal.urbanity}
                    onChange={(e) =>
                      setPersonal((prev) => ({
                        ...prev,
                        urbanity: e.target
                          .value as PersonalPreferences["urbanity"],
                      }))
                    }
                    className="mt-1 w-full rounded border px-2 py-1 text-sm"
                  >
                    <option value="">No preference</option>
                    <option value="urban">Urban</option>
                    <option value="suburban">Suburban</option>
                    <option value="rural">Rural</option>
                  </select>
                </div> */}

                <div>
                  <label className="text-xs font-medium text-gray-700">
                    Research intensity
                  </label>
                  <select
                    value={personal.researchIntensity}
                    onChange={(e) =>
                      setPersonal((prev) => ({
                        ...prev,
                        researchIntensity: e.target
                          .value as PersonalPreferences["researchIntensity"],
                      }))
                    }
                    className="mt-1 w-full rounded border px-2 py-1 text-sm"
                  >
                    <option value="">No preference</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>
            </div>
          </CollapsibleCard>

          {/* Get Recommendations button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleGetRecommendations}
              className="mx-auto flex w-full items-center justify-center rounded bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow hover:bg-emerald-700"
              disabled={loading}
            >
              {loading ? "Calculating recommendations…" : "Get My Recommendations"}
            </button>
          </div>
        </div>

        {/* Right side: Optional explanatory panel */}
        <aside className="space-y-3 rounded-lg border bg-white p-4 text-sm text-gray-700 shadow-sm">
          <div className="font-semibold">How this works</div>
          <p className="text-xs text-gray-600">
            The recommendation engine combines your academic profile,
            financial constraints, and personal preferences. It scores
            universities based on academic fit, affordability, graduation
            outcomes, campus characteristics, and research intensity.
          </p>
          <ul className="mt-2 list-disc pl-4 text-xs text-gray-600">
            <li>Scores are normalized to a 0–100 range.</li>
            <li>Financial fit considers tuition, fees, and reported costs.</li>
            <li>Safety / Match / Reach bands are approximate and model-based.</li>
          </ul>
        </aside>
      </section>

      {/* 3. Output Section */}
      <section ref={resultsRef} className="space-y-4">
        <h2 className="text-xl font-semibold">Recommended Universities</h2>

        {error && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {recommendations.length === 0 && !loading && (
          <p className="text-sm text-gray-500">
            No recommendations yet. Fill in your preferences above and click
            “Get My Recommendations”.
          </p>
        )}

        <div className="space-y-4">
          {recommendations.map((uni) => (
            <article
              key={uni.unitid}
              className="rounded-lg border bg-white p-4 shadow-sm"
            >
              {/* Overview + Fit Score row */}
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <Link href={`/institution/${uni.unitid}`} className="text-emerald-700 hover:underline">
                    {uni.name}
                  </Link>
                  <div className="text-xs text-gray-500">
                    {uni.country} · {uni.type}
                  </div>
                  <div className="mt-2 text-xs text-gray-600">
                    Estimated annual cost:{" "}
                    <span className="font-semibold">
                      {new Intl.NumberFormat("en-US", {
                        style: "currency",
                        currency: "USD",
                        maximumFractionDigits: 0,
                      }).format(uni.estimatedCost)}
                    </span>
                  </div>
                  {uni.majorsHighlighted.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      <div className="mt-2 text-xs text-gray-600">Major availability:</div>
                      {uni.majorsHighlighted.map((raw) => {
                        const m = normalizeMajorLabel(raw);
                        return (
                          <span
                            key={m}
                            className="rounded-full bg-indigo-50 px-2 py-2 text-[11px] font-semibold text-indigo-800"
                          >
                            {m}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded-full bg-gray-100 px-2 py-1 font-semibold text-gray-800">
                      {uni.safetyBand}
                    </span>
                    {uni.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-blue-50 px-2 py-1 font-medium text-blue-700"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col items-end">
                  {/* <div className="text-xs text-gray-500">
                    Personalized Fit Score
                  </div> */}
                  <div className="text-3xl font-bold text-emerald-600">
                    {roundTo(uni.fitScore, 0)}
                  </div>
                  <div className="text-xs text-gray-600">
                    {uni.fitScore >= 85
                      ? "Strong match"
                      : uni.fitScore >= 70
                      ? "Good match"
                      : "Possible fit"}
                  </div>
                </div>
              </div>

              {/* Breakdown row */}
              <div className="mt-4 grid gap-3 md:grid-cols-5">
                <BreakdownPill
                  label="Academic Fit"
                  value={uni.breakdown.academicFit}
                />
                <BreakdownPill
                  label="Financial Fit"
                  value={uni.breakdown.financialFit}
                />
                <BreakdownPill
                  label="Graduation Rate"
                  value={uni.breakdown.gradSuccess}
                />
                <BreakdownPill
                  label="Campus Match"
                  value={uni.breakdown.campusMatch}
                />
                <BreakdownPill
                  label="Research Match"
                  value={uni.breakdown.researchMatch}
                />
              </div>

              {/* Explanation */}
              <div className="mt-3 text-sm text-gray-700">
                {uni.explanation}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

// ---------- Small subcomponent for breakdown pills ----------

function BreakdownPill({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded border bg-gray-50 px-3 py-2 text-xs">
      <div className="text-gray-600">{label}</div>
      <div className="mt-1 text-lg font-semibold text-gray-900">
        {roundTo(value, 0)}
      </div>
    </div>
  );
}
