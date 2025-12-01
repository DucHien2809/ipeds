// src/app/api/_csv.ts
import { readFile } from "fs/promises";
import path from "path";
import Papa from "papaparse";
import { lookupNcesByInstName } from "./_ncesLookup";
import { utimes } from "fs";
import { error } from "console";
import { requestToBodyStream } from "next/dist/server/body-streams";
import { reportWebVitals } from "next/dist/build/templates/pages";


export type CsvRow = Record<string, string | number | null | undefined>; // is a string, with these types

export type InstIndex = {unitid: number; name: string; availableYears: number[];};
export type SeriesPoint = { year: number; value: number | null };
export type VarSeries = { var: string; points: SeriesPoint[] };

type DataStore = {
  rows: CsvRow[];                             // all parsed rows
  institutions: InstIndex[];                  // unique institutions
  byInst: Map<number, CsvRow[]>;              // unitid -> rows
  nameById: Map<number, string>;              // unitid -> institution string
  idByName: Map<string, number>;              // institution string -> unitid
  numericColumns: Set<string>;                // inferred numeric columns
  yearsGlobal: number[];                      // union of all years
};

export type InstitutionHeader = {
  uid: number;
  name: string;
  city: string;
  state: string;
  adurl: string;
  level: string;
  control: string;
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


// ----------------------- helpers -----------------------

function toNumberOrNull(x: any): number | null {
  if (x === null || x === undefined) return null;
  const s = String(x).trim();
  if (s === "" || s.toLowerCase() === "na" || s.toLowerCase() === "nan") return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

function hashToInt(s: string): number {
  // Deterministic 32-bit djb2 variant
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
    const file = path.join(process.cwd(), "data", "ipeds_clean.csv");
    const raw = await readFile(file, "utf8");

    // Parse CSV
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

    const headers = Object.keys(rows0[0] as object); // Object.keys return the value of each key in a dict

    if (!headers.includes("institution") || !headers.includes("year")) {
      throw new Error("CSV must include 'institution' and 'year' columns.");
    }

    // Infer numeric columns (everything except institution/year)
    const numericColumns = new Set<string>(
      headers.filter(isLikelyNumericHeader)
    );

    // Coerce types and normalize
    const rows: CsvRow[] = rows0.map((r) => {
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

    // Build institution indices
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

    // Build institution list with available years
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

export async function searchInstitutions(
  q: string,
  page: number,
  pageSize: number
) {
  const ds = await loadData();
  const ql = q.toLowerCase();

  const hits = ds.institutions.filter((i) =>
    i.name.toLowerCase().includes(ql)
  );
  const total = hits.length;
  const start = Math.max(0, (page - 1) * pageSize);
  const pageItems = hits.slice(start, start + pageSize);

  // First build basic rows
  const basicResults = pageItems.map((i) => ({
    unitid: i.unitid,
    name: i.name,
    // these will be populated from NCES via getInstitutionHeader
    city: "",
    state: "",
    sector: "",
    level: "",
    control: "",
    slug: i.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  }));

  // Enrich with NCES data using your existing helper
  const results = await Promise.all(
    basicResults.map(async (inst) => {
      try {
        const header = await getInstitutionHeader(inst.unitid);
        return {
          ...inst,
          city: header.city,
          state: header.state,
          adurl: header.adurl,
          level: header.level,
          control: header.control,
        };
      } catch {
        return inst;
      }
    })
  );

  return { page, page_size: pageSize, total, results };
}

// export async function getInstitutionHeader(unitid: number) {
//   const ds = await loadData();
//   const name = ds.nameById.get(unitid);
//   if (!name) throw new Error("Institution not found");

//   const rows = ds.byInst.get(unitid)!;
//   // compute “latest year” and show a couple of headline fields
//   const lastYear = Math.max(...rows.map((r) => (r.year as number) ?? -Infinity));
//   const latestRow = rows.find((r) => r.year === lastYear) ?? null;

//   const nces = await lookupNcesByInstName(name);

//   const roundUp = (num: number, decimals = 2) => {
//   const factor = 10 ** decimals;
//   return Math.ceil(num * factor) / factor;
// };

//   const pick = (k: string) => {
//     if (!latestRow || !(k in latestRow)) return null;

//     const val = latestRow[k];
//     if (val == null) return null;

//     if (typeof val === "number") {
//       // keep integers as-is, round floats up to 2 decimals
//       if (Number.isInteger(val)) return val;
//       return roundUp(val, 3);
//     }

//     if (typeof val === "string") {
//       let s = val.trim();

//       // Handle stringified array like ["CS", "AI"]
//       if (s.startsWith("[") && s.endsWith("]")) {
//         // remove brackets
//         s = s.slice(1, -1).trim();

//         // remove quotes around items and split by commas
//         const parts = s
//           .split(",")
//           .map((p) => p.replace(/^["'\s]+|["'\s]+$/g, "")) // remove quotes + spaces
//           .filter(Boolean);

//         s = parts.join(", ");
//       }

//       return s;
//     }

//     return val;
//   };

//   // choose a small set for the header "latest.vars"
//   const latestVars = {
//     tuition_fee: pick("tuition_fee"),
//     total_enrollment: pick("total_enrollment"),
//     graduation_rate_pct: pick("graduation_rate_pct"),
//     top_concepts: pick("top_concepts"),
//     h_index: pick("h_index"),
//     i10_index: pick("i10_index"),
//     research_intensity: pick("research_intensity"),
//     citation_impact: pick("citation_impact"),
//     research_productivity: pick("research_productivity"),
//     research_efficiency: pick("research_efficiency"),
//   };

//   return {
//     unitid,
//     name,
//     city: nces?.city ?? "",
//     state: nces?.state ?? "",
//     adurl: nces?.adurl ?? "",
//     level: nces?.level ?? "",
//     control: nces?.control ?? "",
//     latest: {
//       year: Number.isFinite(lastYear) ? lastYear : null,
//       vars: Object.fromEntries(
//         Object.entries(latestVars).filter(([, v]) => v !== null)
//       ),
//     },
//   };
// }


export async function getInstitutionInfo(uid: number) : Promise<InstitutionKPIInfo>
{
  const data = await loadData();
  const name = data.nameById.get(uid);
  if (!name) throw Error("Institution not found");

  const nces = await lookupNcesByInstName(name);

  return {
    uid,
    name,
    city: nces?.city ?? "",
    state: nces?.state ?? "",
    adurl: nces?.adurl ?? "",
    level: nces?.level ?? "",
    control: nces?.control ?? "",
  };
}


export async function getInstitutionHeader(uid: number) : Promise<InstitutionHeader>
{
  const data = await loadData();
  const name = data.nameById.get(uid);
  if (!name) throw Error("Institution not found");

  const rows = data.byInst.get(uid) ?? [];

  const nces = await lookupNcesByInstName(name);

  return {
    uid,
    name,
    city: nces?.city ?? "",
    state: nces?.state ?? "",
    adurl: nces?.adurl ?? "",
    level: nces?.level ?? "",
    control: nces?.control ?? "",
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

  // init empty numeric features
  const features: Record<string, (number | null)[]> = {};
  for (const f of feature_header) {
    features[f] = [];
  }

  // fill numeric arrays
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

  // ------- NEW: research summary from latest row -------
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

    // normalize top_concepts if stored like ["Physics","CS"]
    if (key === "top_concepts") {
      // try JSON parse first
      try {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed)) {
          return parsed
            .map((x) => String(x).trim())
            .filter(Boolean)
            .join(", ");
        }
      } catch {
        // fallback: strip brackets & quotes, split by comma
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
      // non-numeric column requested → empty points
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

  // coverage by year = number of institutions having at least one row in that year
  const coverage = ds.yearsGlobal.map((y) => {
    const covered = new Set<number>();
    for (const [uid, rows] of ds.byInst.entries()) {
      if (rows.some((r) => r.year === y)) covered.add(uid);
    }
    return { year: y, count: covered.size };
  });

  return {
    institutions,
    by_sector: [], // CSV lacks these; can be added later when available
    by_state: [],
    years: { min: ds.yearsGlobal[0] ?? null, max: ds.yearsGlobal.at(-1) ?? null },
    coverage,
  };
}
