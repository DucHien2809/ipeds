// src/app/api/institutions/[unitid]/snapshot/route.ts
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
  const varList = (searchParams.get("vars") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  // Snapshot = latest point per var (we can reuse series and just pick last)
  const payload = await getInstitutionSeries(uid, varList);
  const snapshot: Record<string, { year: number; value: number | null }> = {};
  for (const s of payload.series) {
    const last = s.points.at(-1);
    if (last) snapshot[s.var] = { year: last.year, value: last.value };
  }
  return NextResponse.json({ unitid: uid, snapshot });
}
