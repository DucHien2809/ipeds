import { NextResponse } from "next/server";
import { getAllMajors } from "../_csv";

export async function GET() {
  const majors = await getAllMajors();
  return NextResponse.json({ majors });
}


