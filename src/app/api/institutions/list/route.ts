import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import Papa from "papaparse";

export async function GET() {
  try {
    const csvPath = path.join(process.cwd(), "data", "Data_new_075.csv");
    const csvContent = fs.readFileSync(csvPath, "utf-8");

    const { data } = Papa.parse(csvContent, {
      header: true,
      skipEmptyLines: true,
    });

    // Extract unique institution names
    const institutions = Array.from(
      new Set(
        data
          .map((row: any) => row.institution)
          .filter((name: string) => name && name.trim() !== "")
      )
    ).sort();

    return NextResponse.json({ institutions });
  } catch (error) {
    console.error("Error reading institutions:", error);
    return NextResponse.json(
      { error: "Failed to load institutions" },
      { status: 500 }
    );
  }
}
