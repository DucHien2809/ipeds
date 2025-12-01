// app/api/recommender/query/route.ts
import { NextResponse } from "next/server";
import { INSTITUTIONS } from "../../_data";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const prompt: string = (body?.prompt || "").toLowerCase();
  const k: number = Number(body?.k || 20);

  const crit = {
    tuition_max: /under\s*25k/.test(prompt) ? 25000 : null,
    state: /texas|tx/.test(prompt) ? ["TX"] : null,
    sector: /private/.test(prompt) ? ["Private"] : null,
  };

  const match = (inst: any) => {
    let ok = true;
    if (crit.state) ok &&= crit.state.includes(inst.state);
    if (crit.sector) ok &&= crit.sector.includes(inst.sector);
    return ok;
  };

  const results = INSTITUTIONS.filter(match).slice(0, k).map((inst) => ({
    unitid: inst.unitid,
    name: inst.name,
    score: 0.5,
    explanations: ["rule-match"],
  }));

  return NextResponse.json({ criteria: Object.fromEntries(Object.entries(crit).filter(([,v]) => v)), results });
}
