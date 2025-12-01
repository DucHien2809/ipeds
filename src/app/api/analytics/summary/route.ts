// src/app/api/analytics/summary/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getAnalyticsSummary } from "../../_csv";

export async function GET() {
  const payload = await getAnalyticsSummary();
  return NextResponse.json(payload);
}
