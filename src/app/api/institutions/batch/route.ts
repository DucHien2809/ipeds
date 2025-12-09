// src/app/api/institutions/batch/route.ts
// Batch endpoint to fetch multiple institutions at once for comparison
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getInstitutionFeature, getInstitutionHeader } from "../../_csv";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const idsParam = searchParams.get("ids") || "";
  
  const ids = idsParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isFinite(n));

  if (!ids.length) {
    return NextResponse.json({ error: "No valid ids provided" }, { status: 400 });
  }

  // Fetch all institutions in parallel
  const results = await Promise.all(
    ids.map(async (uid) => {
      try {
        const header = await getInstitutionHeader(uid);
        const features = await getInstitutionFeature(header);
        
        return {
          unitid: uid,
          name: header.name,
          city: header.city,
          state: header.state,
          level: header.level,
          control: header.control,
          years: features.years,
          features: features.features,
          research: features.research,
        };
      } catch (e) {
        return {
          unitid: uid,
          error: `Failed to load institution ${uid}`,
          name: null,
          years: [],
          features: {},
          research: null,
        };
      }
    })
  );

  return NextResponse.json({ institutions: results });
}

