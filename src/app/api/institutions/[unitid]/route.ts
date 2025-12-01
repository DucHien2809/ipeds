// src/app/api/institutions/[unitid]/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getInstitutionHeader } from "../../_csv";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ unitid: string }> }
) {
  const { unitid } = await ctx.params;
  const uid = Number(unitid);
  const header = await getInstitutionHeader(uid);
  return NextResponse.json(header);
}
