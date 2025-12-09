// src/app/api/_csv.ts
import { readFile } from "fs/promises";
import path from "path";
import Papa from "papaparse";
import { loadNcesLookup } from "./_ncesLookup";
type InstitutionIndexRow = {
  unitid: number;
  name: string;
  city: string;
  state: string;
  adurl: string;
  level: string;
  control: string;
  locale: string;
};

let INDEX_JSON_CACHE: Promise<InstitutionIndexRow[]> | null = null;
let FEATURES_JSON_CACHE: Promise<InstitutionFeatures[]> | null = null;

// Cache for normalized index to avoid re-normalizing on every search
type NormalizedIndexRow = InstitutionIndexRow & {
  nameNorm: string;
  cityNorm: string;
  stateNorm: string;
};
let NORMALIZED_INDEX_CACHE: NormalizedIndexRow[] | null = null;

async function loadIndexJson(): Promise<InstitutionIndexRow[]> {
  if (INDEX_JSON_CACHE) return INDEX_JSON_CACHE;

  INDEX_JSON_CACHE = (async () => {
    const file = path.join(process.cwd(), "data", "institution_index.json");
    const raw = await readFile(file, "utf8");
    const parsed = JSON.parse(raw) as InstitutionIndexRow[];
    return parsed;
  })();

  return INDEX_JSON_CACHE;
}

async function loadFeaturesJson(): Promise<InstitutionFeatures[]> {
  if (FEATURES_JSON_CACHE) return FEATURES_JSON_CACHE;

  FEATURES_JSON_CACHE = (async () => {
    const file = path.join(process.cwd(), "data", "institution_features_2.json");
    const raw = await readFile(file, "utf8");
    const parsed = JSON.parse(raw) as any[];

    const index = await loadIndexJson();
    const indexByUnitid = new Map<number, InstitutionIndexRow>(
      index.map((row) => [row.unitid, row]),
    );

    const normalized: InstitutionFeatures[] = parsed.map((row) => {
      const indexRow = indexByUnitid.get(row.unitid);

      return {
        ...row,

        country: row.country ?? "USA",
        state: row.state ?? indexRow?.state ?? "",
        control: row.control ?? indexRow?.control ?? "",
        locale: row.locale ?? indexRow?.locale ?? null,

        sat_rw_25th:
          row.sat_rw_25th ?? row["25th_pct_sat_rw"] ?? null,
        sat_rw_75th:
          row.sat_rw_75th ?? row["75th_pct_sat_rw"] ?? null,
        sat_math_25th:
          row.sat_math_25th ?? row["25th_pct_sat_math"] ?? null,
        sat_math_75th:
          row.sat_math_75th ?? row["75th_pct_sat_math"] ?? null,
      } as InstitutionFeatures;
    });

    return normalized;
  })();

  return FEATURES_JSON_CACHE;
}


export type CsvRow = Record<string, string | number | null | undefined>;

export type InstIndex = {unitid: number; name: string; availableYears: number[];};
export type SeriesPoint = { year: number; value: number | null };
export type VarSeries = { var: string; points: SeriesPoint[] };

type DataStore = {
  rows: CsvRow[];
  institutions: InstIndex[];
  byInst: Map<number, CsvRow[]>;
  nameById: Map<number, string>;
  idByName: Map<string, number>;
  numericColumns: Set<string>;
  yearsGlobal: number[];
};

export type InstitutionHeader = {
  uid: number;
  name: string;
  city: string;
  state: string;
  adurl: string;
  level: string;
  control: string;
  locale: string;
  rows: CsvRow[];
};

export type InstitutionKPIInfo = {
  uid: number;
  name: string;
  city: string;
  state: string;
  adurl: string;
  level: string;
  control: string;
};

export type InstitutionFeatures = {
  unitid: number;
  name: string;
  country: string;
  state: string;
  control: string;

  tuition_fee: number | null;
  graduation_rate_pct: number | null;
  total_enrollment: number | null;
  total_percent_admitted?: number | null;

  sat_rw_25th: number | null;
  sat_rw_75th: number | null;
  sat_math_25th: number | null;
  sat_math_75th: number | null;

  research_intensity: number | null;
  h_index: number | null;
  i10_index: number | null;
  top_concepts: string[] | null;

  international_student_percent: number | null;
  female_percentage?: number | null;
  locale?: number | string | null;
  book_and_supplies?: number | null;
  food_housing_on_campus?: number | null;
  other_expenses_on_campus?: number | null;
  food_housing_off_campus?: number | null;
  other_expenses_off_campus?: number | null;
  other_expenses_off_campus_family?: number | null;
  num_awarded_aid?: number | null;
  pct_awarded_aid?: number | null;
  avg_amount_awarded_aid?: number | null;
};


function toNumberOrNull(x: any): number | null {
  if (x === null || x === undefined) return null;
  const s = String(x).trim();
  if (s === "" || s.toLowerCase() === "na" || s.toLowerCase() === "nan") return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

function hashToInt(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h) + s.charCodeAt(i);
    h |= 0;
  }
  // make positive
  return Math.abs(h);
}

const nonNumericHeaders = new Set([
  "year",
  "institution",
  "top_concepts",
  "country_code",
  "type",
  "missing_count",
  "works_count",
  "cited_by_count",
  "h_index",
  "i10_index",
  "research_intensity",
  "citation_impact",
  "research_productivity",
  "research_efficiency",
]);

function isLikelyNumericHeader(h: string): boolean {
  return !nonNumericHeaders.has(h);
}

let CACHE: Promise<DataStore> | null = null;

export async function loadData(): Promise<DataStore> {
  if (CACHE) return CACHE;

  CACHE = (async () => {
    const baseFile = path.join(process.cwd(), "data", "ipeds_clean.csv");
    const raw = await readFile(baseFile, "utf8");

    // Parse CSV (base)
    const parsed = Papa.parse<CsvRow>(raw, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
    });

    if (parsed.errors?.length) {
      throw new Error(`CSV parse error: ${parsed.errors[0].message}`);
    }

    const rows0 = parsed.data;
    if (!rows0.length) throw new Error("CSV is empty or headers not found.");

    // Optionally merge predicted data (years 2024-2025) from ipeds_predicted_ultimate.csv
    const predictedFile = path.join(
      process.cwd(),
      "data",
      "ipeds_predicted_ultimate.csv",
    );
    let predictedRows: CsvRow[] = [];
    try {
      const predRaw = await readFile(predictedFile, "utf8");
      const predParsed = Papa.parse<CsvRow>(predRaw, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: false,
      });
      if (predParsed.errors?.length) {
        console.warn(
          "CSV parse warning for ipeds_predicted_ultimate.csv:",
          predParsed.errors[0].message,
        );
      }
      // Keep only 2024-2025; drop 2026+
      predictedRows = predParsed.data.filter((r) => {
        const y = toNumberOrNull((r as any)["year"]);
        return y != null && y >= 2024 && y <= 2025;
      });
    } catch (err) {
      // If file missing or unreadable, continue with base data only
      console.warn("Predicted CSV not loaded:", err);
    }

    // Merge base + predicted
    const combinedRows = [...rows0, ...predictedRows];

    const headers = Object.keys(rows0[0] as object);

    if (!headers.includes("institution") || !headers.includes("year")) {
      throw new Error("CSV must include 'institution' and 'year' columns.");
    }

    const numericColumns = new Set<string>(
      headers.filter(isLikelyNumericHeader)
    );

    const rows: CsvRow[] = combinedRows.map((r) => {
      const out: CsvRow = {};
      for (const k of headers) {
        if (k === "institution") {
          out[k] = (r[k] ?? "").toString().trim();
        } else if (k === "year") {
          out[k] = toNumberOrNull(r[k] ?? null);
        } else if (numericColumns.has(k)) {
          out[k] = toNumberOrNull(r[k] ?? null);
        } else {
          out[k] = (r[k] ?? null) as any;
        }
      }
      return out;
    });

    const idByName = new Map<string, number>();
    const nameById = new Map<number, string>();
    const rowsById = new Map<number, CsvRow[]>();

    for (const row of rows) {
      const inst = String(row["institution"] ?? "").trim();
      if (!inst) continue;
      let uid = idByName.get(inst);
      if (uid === undefined) {
        uid = hashToInt(inst);
        idByName.set(inst, uid);
        nameById.set(uid, inst);
        rowsById.set(uid, []);
      }
      rowsById.get(uid)!.push(row);
    }
    const institutions: InstIndex[] = [];
    const yearsGlobalSet = new Set<number>();
    for (const [uid, arr] of rowsById.entries()) {
      const years = Array.from(
        new Set(
          arr
            .map((r) => r.year as number | null)
            .filter((y): y is number => Number.isFinite(y as number))
        )
      ).sort((a, b) => a - b);
      years.forEach((y) => yearsGlobalSet.add(y));
      institutions.push({
        unitid: uid,
        name: nameById.get(uid)!,
        availableYears: years,
      });
    }
    institutions.sort((a, b) => a.name.localeCompare(b.name));
    const yearsGlobal = Array.from(yearsGlobalSet).sort((a, b) => a - b);

    return {
      rows,
      institutions,
      byInst: rowsById,
      nameById,
      idByName,
      numericColumns,
      yearsGlobal,
    };
  })();

  return CACHE;
}

// Normalize function: lowercase + remove accents
const normalize = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

// Get or create normalized index cache
async function getNormalizedIndex(): Promise<NormalizedIndexRow[]> {
  if (NORMALIZED_INDEX_CACHE) {
    return NORMALIZED_INDEX_CACHE;
  }

  const index = await loadIndexJson();
  NORMALIZED_INDEX_CACHE = index.map((i) => ({
    ...i,
    nameNorm: normalize(i.name),
    cityNorm: normalize(i.city ?? ""),
    stateNorm: normalize(i.state ?? ""),
  }));

  return NORMALIZED_INDEX_CACHE;
}

export async function searchInstitutions(
  q: string,
  page: number,
  pageSize: number,
) {
  const source = await getNormalizedIndex();
  const qNorm = normalize(q.trim());

  let hits: NormalizedIndexRow[] = [];
  
  if (qNorm) {
    // Use Sets for O(1) membership checks instead of O(n) array.includes()
    const prefixMatches = new Set<NormalizedIndexRow>();
    const nameContainsMatches = new Set<NormalizedIndexRow>();
    const locationMatches = new Set<NormalizedIndexRow>();

    // Single pass through source array - O(n) instead of multiple passes
    for (const item of source) {
      if (item.nameNorm.startsWith(qNorm)) {
        prefixMatches.add(item);
      } else if (item.nameNorm.includes(qNorm)) {
        nameContainsMatches.add(item);
      } else if (item.cityNorm.includes(qNorm) || item.stateNorm.includes(qNorm)) {
        locationMatches.add(item);
      }
    }

    // Combine results in priority order
    hits = [
      ...Array.from(prefixMatches),
      ...Array.from(nameContainsMatches),
      ...Array.from(locationMatches),
    ];
  } else {
    // Empty query: return all
    hits = source;
  }

  const total = hits.length;
  const start = Math.max(0, (page - 1) * pageSize);
  const pageItems = hits.slice(start, start + pageSize);

  const results = pageItems.map((i) => ({
    unitid: i.unitid,
    name: i.name,
    city: i.city,
    state: i.state,
    adurl: i.adurl,
    level: i.level,
    control: i.control,
    locale: i.locale,
    sector: "",
    slug: i.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  }));

  return { page, page_size: pageSize, total, results };
}

export async function getInstitutionInfo(uid: number): Promise<InstitutionKPIInfo> {
  const index = await loadIndexJson();
  const inst = index.find((row) => row.unitid === uid);

  if (!inst) {
    throw new Error("Institution not found");
  }

  return {
    uid,
    name: inst.name,
    city: inst.city,
    state: inst.state,
    adurl: inst.adurl,
    level: inst.level,
    control: inst.control,
  };
}



// export async function getInstitutionHeader(uid: number) : Promise<InstitutionHeader>
// {
//   const data = await loadData();
//   const name = data.nameById.get(uid);
//   if (!name) throw Error("Institution not found");

//   const rows = data.byInst.get(uid) ?? [];

//   const nces = await lookupNcesByInstName(name);

//   return {
//     uid,
//     name,
//     city: nces?.city ?? "",
//     state: nces?.state ?? "",
//     adurl: nces?.adurl ?? "",
//     level: nces?.level ?? "",
//     control: nces?.control ?? "",
//     locale: nces?.locale ?? "",
//     rows,
//   };
// }

export async function getInstitutionHeader(uid: number): Promise<InstitutionHeader> {
  // we still need the raw rows for time series / features
  const ds = await loadData();
  const rows = ds.byInst.get(uid) ?? [];

  // get header/meta info from precomputed index JSON
  const index = await loadIndexJson();
  const inst = index.find((row) => row.unitid === uid);

  if (!inst) {
    // fallback to name only if somehow not in index
    const name = ds.nameById.get(uid);
    if (!name) throw new Error("Institution not found");

    return {
      uid,
      name,
      city: "",
      state: "",
      adurl: "",
      level: "",
      control: "",
      locale: "",
      rows,
    };
  }

  return {
    uid,
    name: inst.name,
    city: inst.city,
    state: inst.state,
    adurl: inst.adurl,
    level: inst.level,
    control: inst.control,
    locale: inst.locale,
    rows,
  };
}



export function getInstitutionFeature(header: InstitutionHeader) {
  const row_copy = [...header.rows];

  row_copy.sort((a, b) => {
    const year_a = typeof a["year"] === "number" ? (a.year as number) : Number(a.year);
    const year_b = typeof b["year"] === "number" ? (b.year as number) : Number(b.year);
    return year_a - year_b;
  });

  if (!row_copy.length) {
    return { years: [], features: {}, research: null };
  }

  const years = row_copy.map((r) => Number(r.year));
  const allKeys = Object.keys(row_copy[0]);
  const feature_header = allKeys.filter((k) => isLikelyNumericHeader(k));

  const features: Record<string, (number | null)[]> = {};
  for (const f of feature_header) {
    features[f] = [];
  }

  for (const row of row_copy) {
    for (const f of feature_header) {
      const value = (row as any)[f];

      if (value == null) {
        features[f].push(null);
      } else if (typeof value === "number") {
        features[f].push(value);
      } else {
        const n = Number(value);
        features[f].push(Number.isFinite(n) ? n : null);
      }
    }
  }

  const latestRow = row_copy[row_copy.length - 1];

  const getNum = (key: string): number | null => {
    if (!latestRow || !(key in latestRow)) return null;
    return toNumberOrNull((latestRow as any)[key]);
  };

  const getStr = (key: string): string | null => {
    if (!latestRow || !(key in latestRow)) return null;
    const raw = (latestRow as any)[key];
    if (raw == null) return null;
    let s = String(raw).trim();
    if (!s) return null;

    if (key === "top_concepts") {
      try {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed)) {
          return parsed
            .map((x) => String(x).trim())
            .filter(Boolean)
            .join(", ");
        }
      } catch {
        if (s.startsWith("[") && s.endsWith("]")) {
          s = s.slice(1, -1);
        }
        s = s
          .split(",")
          .map((p) => p.replace(/^["'\s]+|["'\s]+$/g, ""))
          .filter(Boolean)
          .join(", ");
      }
    }

    return s;
  };

  const round3 = (x: number | null): number | null => x == null ? null : Math.round(x * 1000) / 1000;

  const research = {
    works_count: round3(getNum("works_count")),
    cited_by_count: round3(getNum("cited_by_count")),
    h_index: round3(getNum("h_index")),
    i10_index: round3(getNum("i10_index")),
    research_intensity: round3(getNum("research_intensity")),
    citation_impact: round3(getNum("citation_impact")),
    research_productivity: round3(getNum("research_productivity")),
    research_efficiency: round3(getNum("research_efficiency")),
    missing_count: round3(getNum("missing_count")),
    country_code: getStr("country_code"),
    type: getStr("type"),
    top_concepts: getStr("top_concepts"),
  };


  return { years, features, research };
}


export async function getAllInstitutionFeatures(): Promise<InstitutionFeatures[]> {
  return loadFeaturesJson();
}

let MAJORS_CACHE: Promise<string[]> | null = null;
let COUNTRY_CODES_CACHE: Promise<string[]> | null = null;
let TYPES_CACHE: Promise<string[]> | null = null;

export async function getAllMajors(): Promise<string[]> {
  if (MAJORS_CACHE) return MAJORS_CACHE;

  MAJORS_CACHE = (async () => {
    const features = await loadFeaturesJson();
    const set = new Set<string>();

    for (const inst of features) {
      const concepts = inst.top_concepts;
      if (!concepts || !Array.isArray(concepts)) continue;
      for (const c of concepts) {
        const v = String(c).trim();
        if (v) set.add(v);
      }
    }

    return Array.from(set).sort((a, b) => a.localeCompare(b));
  })();

  return MAJORS_CACHE;
}

export async function getAllCountryCodes(): Promise<string[]> {
  if (COUNTRY_CODES_CACHE) return COUNTRY_CODES_CACHE;

  COUNTRY_CODES_CACHE = (async () => {
    const csvPath = path.join(process.cwd(), "data", "ipeds_predicted_ultimate.csv");
    const raw = await readFile(csvPath, "utf8");
    const parsed = Papa.parse(raw, { header: true, skipEmptyLines: true });
    const set = new Set<string>();
    const rows = parsed.data as any[];
    rows.forEach((row) => {
      const c = row["country_code"];
      if (!c) return;
      const v = String(c).trim();
      if (v) set.add(v);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  })();

  return COUNTRY_CODES_CACHE;
}

export async function getAllTypes(): Promise<string[]> {
  if (TYPES_CACHE) return TYPES_CACHE;

  TYPES_CACHE = (async () => {
    const csvPath = path.join(process.cwd(), "data", "ipeds_predicted_ultimate.csv");
    const raw = await readFile(csvPath, "utf8");
    const parsed = Papa.parse(raw, { header: true, skipEmptyLines: true });
    const set = new Set<string>();
    const rows = parsed.data as any[];
    rows.forEach((row) => {
      const t = row["type"];
      if (!t) return;
      const v = String(t).trim();
      if (v) set.add(v);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  })();

  return TYPES_CACHE;
}


export async function getInstitutionSeries(unitid: number, varList: string[], yearFrom?: number, yearTo?: number) {
  const ds = await loadData();
  if (!ds.nameById.get(unitid)) throw new Error("Institution not found");
  const rows = ds.byInst.get(unitid)!;

  const inRange = (y: number | null): boolean => {
    if (y === null) return false;
    if (yearFrom !== undefined && y < yearFrom) return false;
    if (yearTo !== undefined && y > yearTo) return false;
    return true;
  };

  const series: VarSeries[] = varList.map((v) => {
    if (!ds.numericColumns.has(v)) {
      return { var: v, points: [] };
    }
    const points = rows
      .map((r) => {
        const y = (r.year as number) ?? null;
        if (!inRange(y)) return null;
        const val = r[v] as number | null;
        return { year: y!, value: val };
      })
      .filter(Boolean) as SeriesPoint[];
    points.sort((a, b) => a.year - b.year);
    return { var: v, points };
  });

  return { unitid, series };
}

export async function getAnalyticsSummary() {
  const ds = await loadData();
  const institutions = ds.institutions.length;
  const coverage = ds.yearsGlobal.map((y) => {
    const covered = new Set<number>();
    for (const [uid, rows] of ds.byInst.entries()) {
      if (rows.some((r) => r.year === y)) covered.add(uid);
    }
    return { year: y, count: covered.size };
  });

  return {
    institutions,
    by_sector: [],
    by_state: [],
    years: { min: ds.yearsGlobal[0] ?? null, max: ds.yearsGlobal.at(-1) ?? null },
    coverage,
  };
}

export type InstitutionLocation = {
  unitid: number;
  name: string;
  lat: number;
  lng: number;
  city: string;
  state: string;
  control: string;
};
function num(x: unknown): number | null {
  if (x == null) return null;
  const n = typeof x === "number" ? x : parseFloat(String(x));
  return Number.isFinite(n) ? n : null;
}

export async function getAllInstitutionLocations(): Promise<InstitutionLocation[]> {
  const data = await loadData();
  const nameToUnitid = new Map<string, number>();

  for (const [uid, name] of data.nameById.entries()) {
    if (!name) continue;
    const n = name.toString().trim();
    if (!n) continue;
    nameToUnitid.set(n, uid);
  }

  const { byName } = await loadNcesLookup();

  const out: InstitutionLocation[] = [];
  for (const row of byName.values()) {
    if (!row) continue;

    const instName = row.instName?.toString().trim();
    if (!instName) continue;

    const unitid = nameToUnitid.get(instName);
    if (unitid == null) {
      continue;
    }
    const lat = num((row as any).lat ?? (row as any).LATITUDE);
    const lng = num((row as any).long ?? (row as any).LONGITUD);

    if (lat == null || lng == null) {
      continue;
    }

    out.push({
      unitid,
      name: instName,
      lat,
      lng,
      city: row.city ?? "",
      state: row.state ?? "",
      control: row.control ?? "",
    });
  }

  return out;
}
