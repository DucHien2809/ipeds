import { NextResponse } from "next/server";
import { getAllTypes } from "../_csv";

export async function GET() {
  const types = await getAllTypes();
  return NextResponse.json({ types });
}


