// app/api/recommender/filter/route.ts
import { NextResponse } from "next/server";
import { INSTITUTIONS } from "../../_data";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const filters = body?.filters || {};
  const k = Number(body?.k || 20);

  const results = INSTITUTIONS.filter((inst) => {
    let ok = true;
    if (filters.state) ok &&= filters.state.includes(inst.state);
    if (filters.sector) ok &&= filters.sector.includes(inst.sector);
    return ok;
  }).slice(0, k).map((inst) => ({ unitid: inst.unitid, name: inst.name }));

  return NextResponse.json({ filters, results });
}
