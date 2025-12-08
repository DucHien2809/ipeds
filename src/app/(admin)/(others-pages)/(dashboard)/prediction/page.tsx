"use client";
import React, { useState, useRef, useEffect } from "react";

const API_BASE_URL = "http://localhost:8000";

type PredictionFormData = {
  tuition_fee: number;
  book_and_supplies: number;
  food_housing_on_campus: number;
  other_expenses_on_campus: number;
  food_housing_off_campus: number;
  other_expenses_off_campus: number;
  other_expenses_off_campus_family: number;
  total_num_applicant: number;
  total_percent_admitted: number;
  total_percent_admitted_enrolled: number;
  num_submitted_sat: number;
  pct_submitted_sat: number;
  num_submitted_act: number;
  pct_submitted_act: number;
  sat_25th_pct_rw: number;
  total_enrollment: number;
  international_student_percent: number;
  bs_2nd_major: number;
  ms_2nd_major: number;
  phd_2nd_major: number;
  pct_awarded_aid: number;
  pct_awarded_pell_grant: number;
  avg_amount_awarded_pell_grant: number;
  tuition_revenue_per_fte: number;
  private_revenue_per_fte: number;
  academic_affairs_num_fte: number;
  physical_item_circulation: number;
  digital_item_circulation: number;
  works_count: number;
  cited_by_count: number;
  top_concepts: string;
  research_intensity: number;
  citation_impact: number;
  research_efficiency: number;
  year: number;
  institution: string;
  country_code: string;
  type: string;
};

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
    <div className="rounded-lg border bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <div>
          <div className="text-sm font-semibold text-gray-900 dark:text-white">{title}</div>
          {subtitle && (
            <div className="text-xs text-gray-500 dark:text-gray-400">{subtitle}</div>
          )}
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-400">
          {open ? "Hide" : "Show"}
        </div>
      </button>
      {open && <div className="border-t dark:border-gray-800 px-4 py-4 space-y-3">{children}</div>}
    </div>
  );
}

type NumberInputProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
};

function NumberInput({ label, value, onChange, min, max, step }: NumberInputProps) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label}
      </label>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        min={min}
        max={max}
        step={step}
        className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
      />
    </div>
  );
}

type InstitutionSelectorProps = {
  value: string;
  onChange: (value: string) => void;
  institutions: string[];
};

function InstitutionSelector({ value, onChange, institutions }: InstitutionSelectorProps) {
  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filtered = institutions.filter((inst) =>
    inst.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
        Institution Name
      </label>
      <input
        type="text"
        value={search || value}
        onChange={(e) => {
          setSearch(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        placeholder="Search institution..."
        className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
      />
      {isOpen && filtered.length > 0 && (
        <div className="absolute z-10 mt-1 w-full max-h-60 overflow-auto rounded-md border border-gray-300 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800">
          {filtered.slice(0, 100).map((inst) => (
            <button
              key={inst}
              type="button"
              onClick={() => {
                onChange(inst);
                setSearch("");
                setIsOpen(false);
              }}
              className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-white"
            >
              {inst}
            </button>
          ))}
          {filtered.length > 100 && (
            <div className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
              Showing first 100 results. Type to narrow search.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PredictionPage() {
  const [formData, setFormData] = useState<PredictionFormData>({
    tuition_fee: 25000,
    book_and_supplies: 1200,
    food_housing_on_campus: 12000,
    other_expenses_on_campus: 2000,
    food_housing_off_campus: 10000,
    other_expenses_off_campus: 1500,
    other_expenses_off_campus_family: 1000,
    total_num_applicant: 15000,
    total_percent_admitted: 65,
    total_percent_admitted_enrolled: 45,
    num_submitted_sat: 8000,
    pct_submitted_sat: 75,
    num_submitted_act: 5000,
    pct_submitted_act: 45,
    sat_25th_pct_rw: 550,
    total_enrollment: 10000,
    international_student_percent: 15,
    bs_2nd_major: 50,
    ms_2nd_major: 30,
    phd_2nd_major: 15,
    pct_awarded_aid: 85,
    pct_awarded_pell_grant: 40,
    avg_amount_awarded_pell_grant: 5500,
    tuition_revenue_per_fte: 15000,
    private_revenue_per_fte: 5000,
    academic_affairs_num_fte: 500,
    physical_item_circulation: 100000,
    digital_item_circulation: 250000,
    works_count: 5000,
    cited_by_count: 50000,
    top_concepts: "Computer Science, Biology, Engineering",
    research_intensity: 0.75,
    citation_impact: 1.25,
    research_efficiency: 0.85,
    year: 2024,
    institution: "",
    country_code: "US",
    type: "education",
  });

  const [institutions, setInstitutions] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("random_forest");
  const [prediction, setPrediction] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Load institutions list
    fetch("/api/institutions/list")
      .then((res) => res.json())
      .then((data) => setInstitutions(data.institutions || []))
      .catch((err) => console.error("Failed to load institutions:", err));
  }, []);

  const updateField = <K extends keyof PredictionFormData>(field: K, value: PredictionFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handlePredict = async () => {
    setLoading(true);
    setError(null);

    try {
      //Implement API call 
      const payload = {
        data: { ...formData },
        model_name: selectedModel,
      }
      console.log("payload", payload)
      const response = await fetch(`${API_BASE_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }

      const data = await response.json();
      console.log(data);
      setPrediction(data.prediction);
      setLoading(false);

      // Mock prediction for now
      setTimeout(() => {
        setPrediction(data.prediction);
        setLoading(false);
        if (resultsRef.current) {
          resultsRef.current.scrollIntoView({ behavior: "smooth" });
        }
      }, 1000);
    } catch (err) {
      setError("Failed to get prediction. Please try again.");
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      tuition_fee: 25000,
      book_and_supplies: 1200,
      food_housing_on_campus: 12000,
      other_expenses_on_campus: 2000,
      food_housing_off_campus: 10000,
      other_expenses_off_campus: 1500,
      other_expenses_off_campus_family: 1000,
      total_num_applicant: 15000,
      total_percent_admitted: 65,
      total_percent_admitted_enrolled: 45,
      num_submitted_sat: 8000,
      pct_submitted_sat: 75,
      num_submitted_act: 5000,
      pct_submitted_act: 45,
      sat_25th_pct_rw: 550,
      total_enrollment: 10000,
      international_student_percent: 15,
      bs_2nd_major: 50,
      ms_2nd_major: 30,
      phd_2nd_major: 15,
      pct_awarded_aid: 85,
      pct_awarded_pell_grant: 40,
      avg_amount_awarded_pell_grant: 5500,
      tuition_revenue_per_fte: 15000,
      private_revenue_per_fte: 5000,
      academic_affairs_num_fte: 500,
      physical_item_circulation: 100000,
      digital_item_circulation: 250000,
      works_count: 5000,
      cited_by_count: 50000,
      top_concepts: "Computer Science, Biology, Engineering",
      research_intensity: 0.75,
      citation_impact: 1.25,
      research_efficiency: 0.85,
      year: 2024,
      institution: "",
      country_code: "US",
      type: "education",
    });
    setPrediction(null);
    setError(null);
  };

  return (
    <div className="p-6 space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-gray-900 dark:text-white">
          Graduation Rate Prediction
        </h1>
        <p className="max-w-2xl text-sm text-gray-600 dark:text-gray-400">
          Enter institution data to predict the graduation rate percentage using our machine learning models.
        </p>
      </header>

      {/* Model Selection Section */}
      <section className="max-w-5xl">
        <div className="rounded-lg border bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 border-blue-200 dark:border-blue-800 p-6 shadow-md">
          <div className="flex items-center justify-between gap-6">
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-300 mb-2">
                Select Prediction Model
              </h3>
              <p className="text-xs text-blue-700 dark:text-blue-400">
                Choose the machine learning model you want to use for graduation rate prediction
              </p>
            </div>
            <div className="flex-1">
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full rounded-lg border border-blue-300 px-4 py-3 text-sm font-medium dark:border-blue-700 dark:bg-gray-800 dark:text-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="linear_regression">Linear Regression</option>
                <option value="poly_elasticnet">Polynomial + ElasticNet</option>
                <option value="random_forest">Random Forest</option>
                <option value="extra_trees">Extra Tree</option>
                <option value="xgb">XGBoost</option>
                <option value="lgbm">LightGBM</option>
                <option value="knn">K-Nearest Neighbors</option>
                <option value="svr">Support Vector Regression</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-5xl space-y-4">
        {/* Section A: Financial Information */}
        <CollapsibleCard
          title="Section A: Financial Information"
          subtitle="Tuition, fees, and living expenses."
          defaultOpen={true}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput
              label="Tuition & Fees ($)"
              value={formData.tuition_fee}
              onChange={(val) => updateField("tuition_fee", val)}
              min={0}
              step={100}
            />
            <NumberInput
              label="Books & Supplies ($)"
              value={formData.book_and_supplies}
              onChange={(val) => updateField("book_and_supplies", val)}
              min={0}
              step={10}
            />
            <NumberInput
              label="On-Campus Housing ($)"
              value={formData.food_housing_on_campus}
              onChange={(val) => updateField("food_housing_on_campus", val)}
              min={0}
              step={100}
            />
            <NumberInput
              label="Off-Campus Housing ($)"
              value={formData.food_housing_off_campus}
              onChange={(val) => updateField("food_housing_off_campus", val)}
              min={0}
              step={100}
            />
            <NumberInput
              label="Other On-Campus ($)"
              value={formData.other_expenses_on_campus}
              onChange={(val) => updateField("other_expenses_on_campus", val)}
              min={0}
              step={10}
            />
            <NumberInput
              label="Other Off-Campus ($)"
              value={formData.other_expenses_off_campus}
              onChange={(val) => updateField("other_expenses_off_campus", val)}
              min={0}
              step={10}
            />
            <NumberInput
              label="Family Off-Campus ($)"
              value={formData.other_expenses_off_campus_family}
              onChange={(val) => updateField("other_expenses_off_campus_family", val)}
              min={0}
              step={10}
            />
          </div>
        </CollapsibleCard>

        {/* Section B: Admission Statistics */}
        <CollapsibleCard
          title="Section B: Admission Statistics"
          subtitle="Applicants, admission rates, and test scores."
          defaultOpen={true}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput
              label="Total Applicants"
              value={formData.total_num_applicant}
              onChange={(val) => updateField("total_num_applicant", val)}
              min={0}
              step={100}
            />
            <NumberInput
              label="Percent Admitted (%)"
              value={formData.total_percent_admitted}
              onChange={(val) => updateField("total_percent_admitted", val)}
              min={0}
              max={100}
              step={1}
            />
            <NumberInput
              label="Percent Enrolled (%)"
              value={formData.total_percent_admitted_enrolled}
              onChange={(val) => updateField("total_percent_admitted_enrolled", val)}
              min={0}
              max={100}
              step={1}
            />
            <NumberInput
              label="SAT Submitted"
              value={formData.num_submitted_sat}
              onChange={(val) => updateField("num_submitted_sat", val)}
              min={0}
              step={10}
            />
            <NumberInput
              label="SAT Percent (%)"
              value={formData.pct_submitted_sat}
              onChange={(val) => updateField("pct_submitted_sat", val)}
              min={0}
              max={100}
              step={1}
            />
            <NumberInput
              label="ACT Submitted"
              value={formData.num_submitted_act}
              onChange={(val) => updateField("num_submitted_act", val)}
              min={0}
              step={10}
            />
            <NumberInput
              label="ACT Percent (%)"
              value={formData.pct_submitted_act}
              onChange={(val) => updateField("pct_submitted_act", val)}
              min={0}
              max={100}
              step={1}
            />
            <NumberInput
              label="SAT 25th Percentile (R&W)"
              value={formData.sat_25th_pct_rw}
              onChange={(val) => updateField("sat_25th_pct_rw", val)}
              min={200}
              max={800}
              step={10}
            />
          </div>
        </CollapsibleCard>

        {/* Section C: Enrollment & Demographics */}
        <CollapsibleCard
          title="Section C: Enrollment & Demographics"
          subtitle="Student body size and diversity."
          defaultOpen={true}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput
              label="Total Enrollment"
              value={formData.total_enrollment}
              onChange={(val) => updateField("total_enrollment", val)}
              min={0}
              step={100}
            />
            <NumberInput
              label="International Students (%)"
              value={formData.international_student_percent}
              onChange={(val) => updateField("international_student_percent", val)}
              min={0}
              max={100}
              step={1}
            />
          </div>
        </CollapsibleCard>

        {/* Section D: Academic Programs */}
        <CollapsibleCard
          title="Section D: Academic Programs"
          subtitle="Degree programs offered."
          defaultOpen={false}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput
              label="Bachelor's Programs"
              value={formData.bs_2nd_major}
              onChange={(val) => updateField("bs_2nd_major", val)}
              min={0}
              step={1}
            />
            <NumberInput
              label="Master's Programs"
              value={formData.ms_2nd_major}
              onChange={(val) => updateField("ms_2nd_major", val)}
              min={0}
              step={1}
            />
            <NumberInput
              label="PhD Programs"
              value={formData.phd_2nd_major}
              onChange={(val) => updateField("phd_2nd_major", val)}
              min={0}
              step={1}
            />
          </div>
        </CollapsibleCard>

        {/* Section E: Financial Aid */}
        <CollapsibleCard
          title="Section E: Financial Aid"
          subtitle="Scholarships and financial support."
          defaultOpen={false}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput
              label="Awarded Aid (%)"
              value={formData.pct_awarded_aid}
              onChange={(val) => updateField("pct_awarded_aid", val)}
              min={0}
              max={100}
              step={1}
            />
            <NumberInput
              label="Pell Grant (%)"
              value={formData.pct_awarded_pell_grant}
              onChange={(val) => updateField("pct_awarded_pell_grant", val)}
              min={0}
              max={100}
              step={1}
            />
            <NumberInput
              label="Avg Pell Grant Amount ($)"
              value={formData.avg_amount_awarded_pell_grant}
              onChange={(val) => updateField("avg_amount_awarded_pell_grant", val)}
              min={0}
              step={100}
            />
            <NumberInput
              label="Tuition Revenue/FTE ($)"
              value={formData.tuition_revenue_per_fte}
              onChange={(val) => updateField("tuition_revenue_per_fte", val)}
              min={0}
              step={100}
            />
            <NumberInput
              label="Private Revenue/FTE ($)"
              value={formData.private_revenue_per_fte}
              onChange={(val) => updateField("private_revenue_per_fte", val)}
              min={0}
              step={100}
            />
          </div>
        </CollapsibleCard>

        {/* Section F: Academic Resources */}
        <CollapsibleCard
          title="Section F: Academic Resources"
          subtitle="Staff and library resources."
          defaultOpen={false}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput
              label="Academic Affairs FTE"
              value={formData.academic_affairs_num_fte}
              onChange={(val) => updateField("academic_affairs_num_fte", val)}
              min={0}
              step={10}
            />
            <NumberInput
              label="Physical Circulation"
              value={formData.physical_item_circulation}
              onChange={(val) => updateField("physical_item_circulation", val)}
              min={0}
              step={1000}
            />
            <NumberInput
              label="Digital Circulation"
              value={formData.digital_item_circulation}
              onChange={(val) => updateField("digital_item_circulation", val)}
              min={0}
              step={1000}
            />
          </div>
        </CollapsibleCard>

        {/* Section G: Research Metrics */}
        <CollapsibleCard
          title="Section G: Research Metrics"
          subtitle="Research output and impact."
          defaultOpen={false}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput
              label="Works Count"
              value={formData.works_count}
              onChange={(val) => updateField("works_count", val)}
              min={0}
              step={100}
            />
            <NumberInput
              label="Cited By Count"
              value={formData.cited_by_count}
              onChange={(val) => updateField("cited_by_count", val)}
              min={0}
              step={100}
            />
            <NumberInput
              label="Research Intensity"
              value={formData.research_intensity}
              onChange={(val) => updateField("research_intensity", val)}
              min={0}
              max={1}
              step={0.01}
            />
            <NumberInput
              label="Citation Impact"
              value={formData.citation_impact}
              onChange={(val) => updateField("citation_impact", val)}
              min={0}
              step={0.01}
            />
            <NumberInput
              label="Research Efficiency"
              value={formData.research_efficiency}
              onChange={(val) => updateField("research_efficiency", val)}
              min={0}
              max={1}
              step={0.01}
            />
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Top Research Concepts
              </label>
              <input
                type="text"
                value={formData.top_concepts}
                onChange={(e) => updateField("top_concepts", e.target.value)}
                placeholder="e.g. Computer Science, Biology, Engineering"
                className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
            </div>
          </div>
        </CollapsibleCard>

        {/* Section H: Institution Information */}
        <CollapsibleCard
          title="Section H: Institution Information"
          subtitle="Basic institution details."
          defaultOpen={false}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <InstitutionSelector
              value={formData.institution}
              onChange={(val) => updateField("institution", val)}
              institutions={institutions}
            />
            <NumberInput
              label="Year"
              value={formData.year}
              onChange={(val) => updateField("year", val)}
              min={2000}
              max={2030}
              step={1}
            />
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Country Code
              </label>
              <input
                type="text"
                value={formData.country_code}
                onChange={(e) => updateField("country_code", e.target.value)}
                placeholder="e.g. US"
                className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Institution Type
              </label>
              <select
                value={formData.type}
                onChange={(e) => updateField("type", e.target.value)}
                className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              >
                <option value="education">Education</option>
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>
        </CollapsibleCard>

        {/* Action Buttons */}
        <div className="flex gap-4 pt-4">
          <button
            onClick={handlePredict}
            disabled={loading}
            className="flex-1 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Predicting...
              </span>
            ) : (
              "Predict Graduation Rate"
            )}
          </button>
          <button
            onClick={handleReset}
            disabled={loading}
            className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 transition-all"
          >
            Reset to Defaults
          </button>
        </div>
      </section>

      {/* Results Section */}
      <div ref={resultsRef} className="max-w-5xl">
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-4 dark:bg-red-900/20 dark:border-red-800">
            <div className="flex items-center">
              <div>
                <h3 className="text-sm font-semibold text-red-800 dark:text-red-400">Error</h3>
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{error}</p>
              </div>
            </div>
          </div>
        )}

        {prediction !== null && (
          <div className="rounded-lg bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 p-6 shadow-md dark:from-green-900/20 dark:to-emerald-900/20 dark:border-green-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-green-900 dark:text-green-400 mb-1">
                  Prediction Result
                </h3>
                <p className="text-xs text-green-600 dark:text-green-400">
                  Model: {selectedModel.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                </p>
              </div>
              <div className="text-right">
                <div className="text-4xl font-bold text-green-700 dark:text-green-300">
                  {(prediction * 100).toFixed(2)}%
                </div>
                <div className="text-xs text-green-600 dark:text-green-400 mt-1">
                  Graduation Rate
                </div>
              </div>
            </div>
            
          </div>
        )}
      </div>
    </div>
  );
}
