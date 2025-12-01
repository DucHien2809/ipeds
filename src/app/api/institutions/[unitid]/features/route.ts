// src/app/api/institutions/[unitid]/feature/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getInstitutionFeature, getInstitutionHeader } from "../../../_csv";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ unitid: string }> }
) {
  const { unitid } = await ctx.params;
  const uid = Number(unitid);
  const inst_data = await getInstitutionHeader(uid);
  const data = await getInstitutionFeature(inst_data);
  return NextResponse.json(data);
}
