// src/app/api/institutions/[unitid]/series/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getInstitutionSeries } from "../../../_csv";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ unitid: string }> }
) {
  const { unitid } = await ctx.params;
  const uid = Number(unitid);

  const { searchParams } = new URL(req.url);
  const vars = (searchParams.get("vars") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const year_from = searchParams.get("year_from")
    ? Number(searchParams.get("year_from"))
    : undefined;
  const year_to = searchParams.get("year_to")
    ? Number(searchParams.get("year_to"))
    : undefined;

  const payload = await getInstitutionSeries(uid, vars, year_from, year_to);
  return NextResponse.json(payload);
}
