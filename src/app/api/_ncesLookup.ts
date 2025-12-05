// src/app/api/_ncesLookup.ts
import { readFile } from "fs/promises";
import path from "path";
import Papa from "papaparse";

export type NcesLookupRow = {
  instName: string;
  city: string;
  state: string;
  adurl: string;
  level: string;
  control: string;
  locale: string;
  long: number,
  lat: number,
};

type NcesStore = {
  byName: Map<string, NcesLookupRow>;
};

let NCES_CACHE: Promise<NcesStore> | null = null;

function normalizeName(name: string): string {
  // your names are exact, so trim is enough; feel free to add .toUpperCase()
  return name.trim();
}


export function decodeSector(v?: string | number): string {
  if (v == null) return "";
  const map: Record<string, string> = {
    "1": "Public, 4-year or above",
    "2": "Private nonprofit, 4-year or above",
    "3": "Private for-profit, 4-year or above",
    "4": "Public, 2-year",
    "5": "Private nonprofit, 2-year",
    "6": "Private for-profit, 2-year",
    "7": "Public, less than 2-year",
    "8": "Private nonprofit, less than 2-year",
    "9": "Private for-profit, less than 2-year",
  };
  return map[String(v).trim()] ?? "";
}

export function decodeIclevel(v?: string | number): string {
  if (v == null) return "";
  const map: Record<string, string> = {
    "1": "4-year or above",
    "2": "2-year",
    "3": "Less than 2-year",
  };
  return map[String(v).trim()] ?? "";
}

export function decodeControl(v?: string | number): string {
  if (v == null) return "";
  const map: Record<string, string> = {
    "1": "Public",
    "2": "Private nonprofit",
    "3": "Private for-profit",
  };
  return map[String(v).trim()] ?? "";
}

export function decodeLocale(v?: string | number): string {
  if (v == null) return "";

  const map: Record<number, string> = {
    11: "City – Large",
    12: "City – Midsize",
    13: "City – Small",
    21: "Suburb",
    22: "Suburb",
    23: "Suburb",
    31: "Town",
    32: "Town",
    33: "Town",
    41: "Rural",
    42: "Rural",
    43: "Rural",
  };


  return map[Number(String(v).trim())] ?? "";
}


export async function loadNcesLookup(): Promise<NcesStore> {
  if (NCES_CACHE) return NCES_CACHE;

  NCES_CACHE = (async () => {
    const file = path.join(process.cwd(), "data", "HD2023_filtered.csv"); // adjust filename
    const raw = await readFile(file, "utf8");

    const parsed = Papa.parse<any>(raw, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
    });

    if (parsed.errors?.length) {
      throw new Error(
        `NCES CSV parse error: ${parsed.errors[0].message}`,
      );
    }

    const byName = new Map<string, NcesLookupRow>();

    for (const r of parsed.data) {
      if (!r) continue;

      // adjust column names to your NCES CSV
      const inst = (r.INSTNM ?? r.institution ?? "").toString().trim();
      if (!inst) continue;

      const key = normalizeName(inst);

      byName.set(key, {
        instName: inst,
        city: (r.CITY ?? r.city ?? "").toString().trim(),
        state: (r.STABBR ?? r.state ?? "").toString().trim(),
        adurl: (r.ADMINURL ?? r.adurl ?? "").toString().trim(),
        level: decodeIclevel(r.ICLEVEL ?? r.level),
        control: decodeControl(r.CONTROL ?? r.control),
        locale: decodeLocale(r.LOCALE ?? r.locale),
        long: r.LONGITUD,
        lat: r.LATITUDE,
      });
    }

    return { byName };
  })();

  return NCES_CACHE;
}

export async function lookupNcesByInstName(
  instName: string,
): Promise<NcesLookupRow | null> {
  const store = await loadNcesLookup();
  const key = normalizeName(instName);
  return store.byName.get(key) ?? null;
}
