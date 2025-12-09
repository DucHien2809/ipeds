import { NextResponse } from "next/server";
import { getAllCountryCodes } from "../_csv";

export async function GET() {
  const countries = await getAllCountryCodes();
  return NextResponse.json({ countries });
}


