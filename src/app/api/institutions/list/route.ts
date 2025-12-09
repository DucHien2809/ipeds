import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    // Load from JSON (faster than CSV parsing)
    const jsonPath = path.join(process.cwd(), "data", "Data_new_075.json");
    const jsonContent = fs.readFileSync(jsonPath, "utf-8");
    const data = JSON.parse(jsonContent);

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
