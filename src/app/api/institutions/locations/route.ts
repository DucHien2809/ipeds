// src/app/api/institutions/locations/route.ts
import { NextResponse } from "next/server";
import { getAllInstitutionLocations, type InstitutionLocation } from "@/app/api/_csv";

export type InstitutionLocationResponse = {
  locations: InstitutionLocation[];
};

export async function GET() {
  try {
    const locations: InstitutionLocation[] = await getAllInstitutionLocations();
    const body: InstitutionLocationResponse = { locations };
    return NextResponse.json(body, { status: 200 });
  } catch (e: any) {
    console.error("Error in /api/institutions/locations:", e);
    return NextResponse.json(
      { error: "Failed to load institution locations" },
      { status: 500 },
    );
  }
}
