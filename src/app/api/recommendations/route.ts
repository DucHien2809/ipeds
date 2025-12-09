// src/app/api/recommendations/route.ts
import { NextRequest, NextResponse } from "next/server";

import { getAllInstitutionFeatures, InstitutionFeatures } from "../_csv";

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
  academic: AcademicProfile;
  financial: FinancialProfile;
  personal: PersonalPreferences;
  topK?: number;
};

type FitBreakdown = {
  academicFit: number;
  financialFit: number;
  gradSuccess: number;
  campusMatch: number;
  researchMatch: number;
  prestige: number;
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
  institutionPath: string;
};

type RecommendationResponse = {
  recommendations: UniversityRecommendation[];
};

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

function roundTo(x: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(x * factor) / factor;
}

function normalizeControl(
  raw: string | number | null | undefined,
): "Public" | "Private" {
  if (raw == null) return "Private";

  const num = Number(raw);
  if (!Number.isNaN(num) && num > 0) {
    if (num === 1) return "Public";
    return "Private";
  }
  const s = String(raw).toLowerCase();
  if (s.includes("public")) return "Public";
  return "Private";
}


function normalizeGradRate(raw: number | null): number | null {
  if (raw == null || Number.isNaN(raw)) return null;
  if (raw > 1.0001) return clamp(raw / 100, 0, 1);
  return clamp(raw, 0, 1);
}

function normalizeMajorLabel(label: string): string {
  return label
    .trim()
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .replace(/^['"]+/, "")
    .replace(/['"]+$/, "")
    .replace(/['"]/g, "")
    .trim();
}


function normalizeResearchScore(hIndex: number | null): number {
  if (hIndex == null || isNaN(hIndex) || hIndex <= 0) return 0.3;
  
  const score = Math.log10(hIndex + 1) / Math.log10(200 + 1);
  return clamp(score, 0, 1);
}

function passesControlFilter(
  inst: InstitutionFeatures,
  personal: PersonalPreferences,
): boolean {
  const ct = normalizeControl(inst.control);

  const wantPublic = personal.publicPreferred;
  const wantPrivate = personal.privatePreferred;

  if (wantPublic && wantPrivate) return true;

  if (wantPublic && !wantPrivate) return ct === "Public";

  if (!wantPublic && wantPrivate) return ct === "Private";

  return true;
}

function passesRegionFilter(inst: InstitutionFeatures,personal: PersonalPreferences): boolean {
  const pref = personal.region?.trim();
  if (!pref) return true;

  if (!inst.state) return false;

  const prefLower = pref.toLowerCase();
  const stateLower = String(inst.state).toLowerCase();

  return stateLower.includes(prefLower);
}



function topicMatch(intended: string, concepts: string[] | null): number {
  if (!intended) return 0.5;
  if (!concepts || !concepts.length) return 0.3;
  const q = intended.toLowerCase();
  const hit = concepts.some((c) => c.toLowerCase().includes(q));
  return hit ? 1.0 : 0.3;
}

function normalizeAdmissionRate(raw: number | null | undefined): number | null {
  if (raw == null || Number.isNaN(raw)) return null;
  const val = raw > 1.0001 ? raw / 100 : raw;
  return clamp(val, 0, 1);
}


function scorePrestige(inst: InstitutionFeatures): number {
  const grad = normalizeGradRate(inst.graduation_rate_pct) ?? 0.5;
  const research = normalizeResearchScore(inst.h_index);
  const admit = normalizeAdmissionRate(inst.total_percent_admitted);

  let selectivity = 0.5;
  if (admit != null) {
    selectivity = 1 - admit;
  }

  const raw =
    0.4 * selectivity +
    0.3 * research +
    0.3 * grad;

  return 100 * clamp(raw, 0, 1);
}


function inferLocaleCategory(
  locale: number | string | null | undefined,
): "urban" | "suburban" | "rural" | null {
  if (locale == null) return null;
  const n = typeof locale === "number" ? locale : parseInt(locale, 10);
  if (!Number.isFinite(n)) return null;

  if (n >= 11 && n <= 13) return "urban";
  if (n >= 21 && n <= 23) return "suburban";
  if ((n >= 31 && n <= 33) || (n >= 41 && n <= 43)) return "rural";

  return null;
}

function computeAidGenerosity(inst: InstitutionFeatures): number {
  const pct = inst.pct_awarded_aid;
  const avg = inst.avg_amount_awarded_aid;
  const tuition = inst.tuition_fee;

  let score = 0.5;

  if (typeof pct === "number") {
    const p = clamp(pct <= 1.0001 ? pct : pct / 100, 0, 1);
    if (p >= 0.8) score += 0.2;
    else if (p >= 0.5) score += 0.1;
    else if (p < 0.2) score -= 0.1;
  }

  if (avg != null && tuition != null && tuition > 0) {
    const ratio = clamp(avg / tuition, 0, 1);
    if (ratio >= 0.6) score += 0.2;
    else if (ratio >= 0.3) score += 0.1;
    else if (ratio < 0.1) score -= 0.1;
  }

  return clamp(score, 0, 1);
}

function gpaBandToScore(band: string): number | null {
  switch (band) {
    case "3.5-4.0":
      return 0.9;
    case "3.0-3.5":
      return 0.75;
    case "<3.0":
      return 0.6;
    default:
      return null;
  }
}

function nullIfNonPositive(value: number | null | undefined): number | null {
  if (value == null) return null;
  if (value <= 0) return null;
  return value;
}

function scoreAcademic(inst: InstitutionFeatures, academic: AcademicProfile): number {
  const { satRW, satMath, gpaBand } = academic;

  const rw25 = nullIfNonPositive(inst.sat_rw_25th);
  const rw75 = nullIfNonPositive(inst.sat_rw_75th);
  const m25  = nullIfNonPositive(inst.sat_math_25th);
  const m75  = nullIfNonPositive(inst.sat_math_75th);

  const gpaScore = gpaBandToScore(gpaBand);

  function satSectionScore(
    score: number | null,
    p25: number | null,
    p75: number | null,
  ): number | null {
    if (
      score == null ||
      p25 == null ||
      p75 == null ||
      p25 <= 0 ||
      p75 <= 0
    ) {
      return null;
    }

    let v: number;

    if (score >= p75) {
      const extra = (score - p75) / 50;
      v = 0.95 + 0.05 * clamp(extra, 0, 1);
    } else {
      const mid = (p25 + p75) / 2;

      if (score >= mid) {
        const t = (score - mid) / (p75 - mid);
        v = 0.85 + 0.10 * t;
      } else if (score >= p25) {
        const t = (score - p25) / (mid - p25);
        v = 0.70 + 0.15 * t;
      } else {
        const t = Math.max((score - (p25 - 150)) / 150, 0);
        v = 0.30 + 0.40 * t;
      }
    }

    return clamp(v, 0, 1);
  }

  const rRW = satSectionScore(satRW, rw25, rw75);
  const rM  = satSectionScore(satMath, m25, m75);

  let rSAT: number | null = null;
  if (rRW != null && rM != null) rSAT = (rRW + rM) / 2;
  else rSAT = rRW ?? rM;

  if (rSAT != null && gpaScore != null) {
    const combined = clamp(0.65 * rSAT + 0.35 * gpaScore, 0, 1);
    return Math.round(100 * combined);
  }
  if (rSAT != null) {
    return Math.round(100 * clamp(rSAT, 0, 1));
  }
  if (gpaScore != null) {
    return Math.round(100 * clamp(gpaScore, 0, 1));
  }

  return 50;
}


function scoreFinancial(
  inst: InstitutionFeatures,
  financial: FinancialProfile,
  personal: PersonalPreferences,
): number {
  const { tuition_fee } = inst;
  const { budgetPerYear, maxTuition } = financial;

  if (tuition_fee == null || tuition_fee <= 0 || budgetPerYear <= 0) {
    return 60;
  }

  if (maxTuition != null && tuition_fee > maxTuition) {
    return 0;
  }
  if (tuition_fee > 2 * budgetPerYear) {
    return 5;
  }

  let base: number;
  if (tuition_fee <= budgetPerYear) {
    const ratio = clamp(tuition_fee / budgetPerYear, 0, 1);
    base = 80 + 20 * (1 - ratio);
  } else {
    const ratio = (tuition_fee - budgetPerYear) / budgetPerYear;
    const r = Math.exp(-ratio);
    base = 100 * clamp(r, 0, 1);
  }

  const generosity = computeAidGenerosity(inst);
  const aidImportance = clamp(personal.aidImportance / 10, 0, 1);

  const factor = 1 + (generosity - 0.5) * 0.2 * aidImportance;
  const adjusted = base * factor;

  return clamp(adjusted, 0, 100);
}

function scoreHousing(inst: InstitutionFeatures, financial: FinancialProfile): number {
  const pref = financial.housing;
  if (!pref) return 0.5;

  let hasPreferred = false;

  if (pref === "on-campus") {
    hasPreferred = inst.food_housing_on_campus != null || inst.other_expenses_on_campus != null;
  } else if (pref === "off-campus") {
    hasPreferred = inst.food_housing_off_campus != null || inst.other_expenses_off_campus != null;
  } else if (pref === "family") {
    hasPreferred = inst.other_expenses_off_campus_family != null;
  }

  return hasPreferred ? 1.0 : 0.4;
}

function scoreDiversity(inst: InstitutionFeatures, personal: PersonalPreferences): number {
  const importance = clamp(personal.diversityImportance / 10, 0, 1);
  if (importance === 0) return 0.5;

  let base = 0.5;
  const intl = inst.international_student_percent;
  if (typeof intl === "number") {
    const pct = clamp(intl, 0, 1);
    if (pct >= 0.20) base = 1.0;
    else if (pct >= 0.10) base = 0.8;
    else if (pct >= 0.05) base = 0.6;
    else base = 0.3;
  }

  const locCategory = inferLocaleCategory(inst.locale);
  if (locCategory === "urban") {
    base = clamp(base + 0.05, 0, 1);
  }
  return importance * base + (1 - importance) * 0.5;
}


function scoreGraduation(inst: InstitutionFeatures): number {
  const g = normalizeGradRate(inst.graduation_rate_pct);
  if (g == null) return 50;
  return 100 * g;
}

function scoreCampus(
  inst: InstitutionFeatures,
  personal: PersonalPreferences,
  financial: FinancialProfile,
): number {
  const sizePref = clamp(personal.campusSizePreference, 0, 10) / 10;
  const N = inst.total_enrollment;

  let sizeScore = 0.5;
  if (N && N > 0) {
    const a = Math.log(1 + 100);
    const b = Math.log(1 + 100000);
    const s = clamp((Math.log(1 + N) - a) / (b - a), 0, 1);
    sizeScore = 1 - Math.abs(s - sizePref);
  }

  const housingScore = scoreHousing(inst, financial);
  const diversityScore = scoreDiversity(inst, personal);

  let r =
    0.55 * sizeScore +
    0.15 * housingScore +
    0.30 * diversityScore;

  const ct = normalizeControl(inst.control);
  if (!personal.publicPreferred && ct === "Public") r -= 0.15;
  if (!personal.privatePreferred && ct === "Private") r -= 0.15;

  return 100 * clamp(r, 0, 1);
}

function scoreResearch(
  inst: InstitutionFeatures,
  academic: AcademicProfile,
): number {
  const rInt = normalizeResearchScore(inst.h_index);
  const tMatch = topicMatch(academic.intendedMajor, inst.top_concepts);
  const r = 0.6 * rInt + 0.4 * tMatch;
  return 100 * clamp(r, 0, 1);
}

function computeWeights(personal: PersonalPreferences) {
  const I_afford = clamp(personal.affordabilityImportance / 10, 0, 1);
  const I_research = clamp(personal.researchImportance / 10, 0, 1);
  const I_grad = clamp(personal.gradRateImportance / 10, 0, 1);
  const I_campus = clamp(personal.campusSizePreference / 10, 0, 1);
  const I_div = clamp(personal.diversityImportance / 10, 0, 1);
  const I_aid = clamp(personal.aidImportance / 10, 0, 1);
  const I_prestige = 0.7;

  let w_acad = 0.40;
  let w_fin = 0.30;
  let w_grad = 0.10;
  let w_campus = 0.10;
  let w_research = 0.10;
  let w_prestige = 0.10;

  w_fin += 0.10 * I_afford + 0.05 * I_aid;        
  w_research += 0.10 * I_research;  
  w_grad += 0.05 * I_grad;
  w_campus += 0.05 * I_campus + 0.05 * I_div;
  w_prestige += 0.20 * I_prestige;

  const sum = w_acad + w_fin + w_grad + w_campus + w_research + w_prestige;

  return {
    acad: w_acad / sum,
    fin: w_fin / sum,
    grad: w_grad / sum,
    campus: w_campus / sum,
    research: w_research / sum,
    prestige: w_prestige / sum,
  };
}
function buildTagsAndExplanation(
  inst: InstitutionFeatures,
  breakdown: FitBreakdown,
  fitScore: number,
  academic: AcademicProfile,
  financial: FinancialProfile,
  personal: PersonalPreferences,
): { safetyBand: "Safety" | "Match" | "Reach"; tags: string[]; explanation: string } {
  const {
    academicFit,
    financialFit,
    gradSuccess,
    campusMatch,
    researchMatch,
    prestige
  } = breakdown;
  let safety: "Safety" | "Match" | "Reach";
  if (academicFit >= 80) safety = "Safety";
  else if (academicFit >= 60) safety = "Match";
  else safety = "Reach";
  const tags: string[] = [];

  // Academic tag
  if (academicFit >= 85) tags.push("Strong Academic Fit");
  else if (academicFit >= 70) tags.push("Competitive for Your Stats");
  else tags.push("Reach for Your Stats");

  // Prestige tag
  if (prestige >= 85) tags.push("Highly Prestigious");
  else if (prestige >= 70) tags.push("Well-Recognized");

  // Financial tag
  if (financialFit >= 80) tags.push("Budget-Friendly");
  else if (financialFit <= 40) tags.push("Above Budget");

  // Aid generosity tag
  const aidImportance = clamp(personal.aidImportance / 10, 0, 1);
  const generosity = computeAidGenerosity(inst);
  if (aidImportance > 0.4 && generosity >= 0.65) {
    tags.push("Strong Aid / Scholarships");
  }

  // Graduation + research tags
  if (gradSuccess >= 80) tags.push("High Graduation Rate");
  if (researchMatch >= 80) tags.push("High Research");

  if (inst.total_enrollment != null) {
    if (inst.total_enrollment < 5000) tags.push("Small Campus");
    else if (inst.total_enrollment < 15000) tags.push("Medium Campus");
    else tags.push("Large Campus");
  }

  // International student tag
  if (inst.international_student_percent != null) {
    if (inst.international_student_percent >= 15) {
      tags.push("Internationally Diverse");
    }
  }

  // Major / concept tag
  if (
    academic.intendedMajor &&
    inst.top_concepts &&
    topicMatch(academic.intendedMajor, inst.top_concepts) > 0.8
  ) {
    tags.push("Strong for Your Major");
  }

  tags.push(`Type: ${normalizeControl(inst.control)}`);

  const parts: string[] = [];

  // Location + type
  const locParts: string[] = [];
  if (inst.state) locParts.push(inst.state);
  if (inst.country && inst.country !== inst.state) locParts.push(inst.country);

  const { satRW, satMath } = academic;

  const rw25 = nullIfNonPositive(inst.sat_rw_25th);
  const rw75 = nullIfNonPositive(inst.sat_rw_75th);
  const m25  = nullIfNonPositive(inst.sat_math_25th);
  const m75  = nullIfNonPositive(inst.sat_math_75th);

    if (rw25 != null && rw75 != null && m25 != null && m75 != null) {
    parts.push(
      `Typical SAT ranges for admitted students are about ${rw25}–${rw75} in Evidence-Based Reading & Writing and ${m25}–${m75} in Math.`,
    );

    const describePosition = (score: number, p25: number, p75: number) => {
      if (score >= p75) return "above the typical range";
      if (score >= p25 && score < p75) return "within the typical range";
      if (score >= p25 - 50) return "slightly below the typical range";
      return "below the typical range";
    };

    const details: string[] = [];

    if (satRW != null) {
      const posRW = describePosition(satRW, rw25, rw75);
      details.push(
        `Your SAT Evidence-Based Reading & Writing score (${satRW}) is ${posRW} for this school.`,
      );
    }

    if (satMath != null) {
      const posMath = describePosition(satMath, m25, m75);
      details.push(
        `Your SAT Math score (${satMath}) is ${posMath} for this school.`,
      );
    }

    if (satRW != null && satMath != null) {
      const aboveCount =
        (satRW >= rw75 ? 1 : 0) + (satMath >= m75 ? 1 : 0);
      const withinCount =
        (satRW >= rw25 && satRW < rw75 ? 1 : 0) +
        (satMath >= m25 && satMath < m75 ? 1 : 0);

      if (aboveCount === 2) {
        details.push(
          "Overall, your SAT scores are stronger than the typical admitted student here.",
        );
      } else if (withinCount + aboveCount === 2) {
        details.push(
          "Overall, your SAT scores are in line with typical admitted students at this school.",
        );
      } else if (withinCount + aboveCount === 1) {
        details.push(
          "Overall, one section is in range while the other is lower, so admission could still be competitive.",
        );
      } else {
        details.push(
          "Overall, both sections are below the school’s usual ranges, so this would be a reach academically.",
        );
      }
    }

    parts.push(details.join(" "));
  } else {
    parts.push("This institution is lacking reliable SAT range data for latest year.");
  }


  // Tuition + your budget
  if (financial.budgetPerYear && inst.tuition_fee != null && inst.tuition_fee > 0) {
    const budget = financial.budgetPerYear;
    const tuition = inst.tuition_fee;
    const ratio = tuition / budget;

    if (ratio <= 0.8) {
      parts.push(
        `Estimated tuition of about $${tuition.toLocaleString()} per year is well below your budget of $${budget.toLocaleString()}, which is very favorable financially.`,
      );
    } else if (ratio <= 1.05) {
      parts.push(
        `Estimated tuition of about $${tuition.toLocaleString()} per year is roughly in line with your budget of $${budget.toLocaleString()}.`,
      );
    } else if (ratio <= 1.3) {
      parts.push(
        `Estimated tuition of about $${tuition.toLocaleString()} per year is somewhat above your budget of $${budget.toLocaleString()} and may require scholarships or financial aid.`,
      );
    } else {
      parts.push(
        `Estimated tuition of about $${tuition.toLocaleString()} per year is significantly above your budget of $${budget.toLocaleString()}, so affordability could be a concern.`,
      );
    }
  }

  const aidImportance_2 = clamp(personal.aidImportance / 10, 0, 1);
  const pctAid = inst.pct_awarded_aid;
  const numAid = inst.num_awarded_aid;
  const avgAid = inst.avg_amount_awarded_aid;

  if (aidImportance_2 > 0) {
    const details: string[] = [];

    if (pctAid != null) {
      const pRaw =
        typeof pctAid === "number"
          ? pctAid
          : Number(pctAid);
      const pNorm = clamp(
        pRaw <= 1.0001 ? pRaw : pRaw / 100,
        0,
        1,
      );
      const pct = Math.round(pNorm * 100);
      details.push(`${pct}% of students receive some form of aid`);
    }

    if (numAid != null) {
      const n = Math.round(
        typeof numAid === "number"
          ? numAid
          : Number(numAid),
      );
      if (Number.isFinite(n)) {
        details.push(`${n.toLocaleString()} students are awarded aid each year`);
      }
    }

    if (avgAid != null) {
      const a = Math.round(
        typeof avgAid === "number"
          ? avgAid
          : Number(avgAid),
      );
      if (Number.isFinite(a)) {
        details.push(
          `the average award is about $${a.toLocaleString()}`,
        );
      }
    }

    if (details.length) {
      parts.push(
        `In terms of financial aid, ${details.join(
          ", ",
        )}.`,
      );
    } else {
      parts.push(
        "`In terms of financial aid,, this institution does not report detailed aid reliable statistics.",
      );
    }
  }


  // Graduation rate from inst
  const g = normalizeGradRate(inst.graduation_rate_pct);
  if (g != null) {
    const gPct = Math.round(g * 100);
    if (gPct >= 80) {
      parts.push(
        `Around ${gPct}% of students graduate, which is high and suggests strong academic support and outcomes.`,
      );
    } else if (gPct >= 60) {
      parts.push(
        `About ${gPct}% of students graduate, which is around average.`,
      );
    } else {
      parts.push(
        `Only about ${gPct}% of students graduate, which is on the lower side and worth looking into further.`,
      );
    }
  }

  // International students
  if (inst.international_student_percent != null) {
    const intlPct = Math.round(inst.international_student_percent);
    if (intlPct >= 20) {
      parts.push(
        `Approximately ${intlPct}% of students are international, so the campus is quite globally diverse.`,
      );
    } else if (intlPct >= 5) {
      parts.push(
        `Approximately ${intlPct}% of students are international, providing some global diversity on campus.`,
      );
    } else {
      parts.push(
        'Majority of students attending are natives.'
      )
    }
  }

  const researchScore = normalizeResearchScore(inst.h_index);
  if (inst.top_concepts && inst.top_concepts.length > 0) {
    const majorsHighlighted = normalizeMajorLabel(
      inst.top_concepts.slice(0, 3).join(", "),
    );
  }

  if (researchScore >= 0.70) {
    parts.push(
      "Overall research activity is very strong, so there are likely to be plenty of opportunities to work with professors on projects, labs, or independent research.",
    );
  } else if (researchScore >= 0.45) {
    parts.push(
      "Research activity is solid but not at the level of the most research-intensive universities. You should still be able to find good research opportunities, especially in stronger departments.",
    );
  } else {
    parts.push(
      "Research activity appears more limited compared with major research universities, The institution may lean more toward teaching than large-scale research."
    );
  }


  const explanation =
    parts.length > 0
      ? parts.join(" ")
      : "This university provides a reasonable balance between academic, financial, and campus factors given your profile.";

  return { safetyBand: safety, tags, explanation };
}

// Early filter: removes institutions that clearly don't match BEFORE expensive scoring
function earlyFilter(
  inst: InstitutionFeatures,
  financial: FinancialProfile,
  personal: PersonalPreferences,
): boolean {
  // 1. Control type filter (Public/Private)
  if (!passesControlFilter(inst, personal)) return false;

  // 2. Region filter
  if (!passesRegionFilter(inst, personal)) return false;

  // 3. Max tuition hard limit - skip expensive scoring if way over budget
  if (financial.maxTuition != null && inst.tuition_fee != null) {
    if (inst.tuition_fee > financial.maxTuition * 1.5) return false;
  }

  // 4. Budget sanity check - skip if tuition is more than 3x budget
  if (inst.tuition_fee != null && inst.tuition_fee > financial.budgetPerYear * 3) {
    return false;
  }

  return true;
}

export async function POST(req: NextRequest) {
  let payload: RecommendationRequest;
  try {
    payload = (await req.json()) as RecommendationRequest;
  } catch (e) {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const allInstitutions: InstitutionFeatures[] = await getAllInstitutionFeatures();

  // Early filtering - O(n) pass to eliminate obvious non-matches
  const candidates = allInstitutions.filter((inst) =>
    earlyFilter(inst, payload.financial, payload.personal)
  );

  // Pre-compute weights once
  const weights = computeWeights(payload.personal);

  // Score remaining candidates
  const scored: { inst: InstitutionFeatures; fitScore: number; breakdown: FitBreakdown }[] = [];

  for (const inst of candidates) {
    const academicFit = scoreAcademic(inst, payload.academic);
    const financialFit = scoreFinancial(inst, payload.financial, payload.personal);

    // Skip if financial fit is too low
    if (financialFit < 10) continue;

    const gradSuccess = scoreGraduation(inst);
    const campusMatch = scoreCampus(inst, payload.personal, payload.financial);
    const researchMatch = scoreResearch(inst, payload.academic);
    const prestige = scorePrestige(inst);

    const fitScore =
      weights.acad * academicFit +
      weights.fin * financialFit +
      weights.grad * gradSuccess +
      weights.campus * campusMatch +
      weights.research * researchMatch +
      weights.prestige * prestige;

    scored.push({
      inst,
      fitScore,
      breakdown: {
        academicFit: roundTo(academicFit, 1),
        financialFit: roundTo(financialFit, 1),
        gradSuccess: roundTo(gradSuccess, 1),
        campusMatch: roundTo(campusMatch, 1),
        researchMatch: roundTo(researchMatch, 1),
        prestige: roundTo(prestige, 1),
      },
    });
  }

  // Sort by fitScore descending
  scored.sort((a, b) => b.fitScore - a.fitScore);

  // Take top K and build full response objects only for those
  const topK = payload.topK && payload.topK > 0 ? payload.topK : 20;
  const topCandidates = scored.slice(0, topK);

  // Build full recommendation objects only for top results
  const recommendations: UniversityRecommendation[] = topCandidates.map(({ inst, fitScore, breakdown }) => {
    const { safetyBand, tags, explanation } = buildTagsAndExplanation(
      inst,
      breakdown,
      fitScore,
      payload.academic,
      payload.financial,
      payload.personal,
    );

    const majorsHighlighted =
      inst.top_concepts && inst.top_concepts.length
        ? inst.top_concepts.slice(0, 3)
        : payload.academic.intendedMajor
        ? [payload.academic.intendedMajor]
        : [];

    return {
      unitid: inst.unitid,
      name: inst.name,
      country: inst.state || "Unknown",
      type: normalizeControl(inst.control),
      estimatedCost: inst.tuition_fee ?? 0,
      majorsHighlighted,
      fitScore: roundTo(fitScore, 1),
      safetyBand,
      tags,
      breakdown,
      explanation,
      institutionPath: `/institution/${inst.unitid}`,
    };
  });

  const body: RecommendationResponse = {
    recommendations,
  };

  return NextResponse.json(body, { status: 200 });
}
