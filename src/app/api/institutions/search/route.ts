// src/app/api/institutions/search/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { searchInstitutions } from "../../_csv";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").toLowerCase();
  const page = Number(searchParams.get("page") || 1);
  const page_size = Number(searchParams.get("page_size") || 10);

  const payload = await searchInstitutions(q, page, page_size);
  return NextResponse.json(payload);
}
