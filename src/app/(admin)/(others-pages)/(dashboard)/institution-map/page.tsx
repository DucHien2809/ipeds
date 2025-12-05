// app/(dashboard)/institution-map/page.tsx

"use client";

import dynamic from "next/dynamic";

const LeafletInstitutionMap = dynamic(
  () => import("./leaflet_map"),
  {
    ssr: false,
  }
);

export default function InstitutionMapPage() {
  return (
    <div className="p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Institution Map (US)</h1>
        <p className="text-sm text-gray-600 max-w-xl">
          Drag and zoom the map to explore institutions.
        </p>
      </header>

      <LeafletInstitutionMap />
    </div>
  );
}
