// app/(dashboard)/institution-map/page.tsx

"use client";

import dynamic from "next/dynamic";

const LeafletInstitutionMap = dynamic(
  () => import("./leaflet_map"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[600px] rounded-2xl bg-gray-100 dark:bg-gray-800 animate-pulse flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-8 w-8 text-violet-500" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-sm text-gray-500 dark:text-gray-400">Loading map...</span>
        </div>
      </div>
    ),
  }
);

export default function InstitutionMapPage() {
  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 px-6 py-10 mb-6">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIyIi8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
        <div className="relative max-w-6xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/20 text-white/90 text-sm font-medium mb-4 backdrop-blur-sm">
            <span className="text-lg">🗺️</span>
            Interactive Geographic Data
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">
            US Institution Map
          </h1>
          <p className="text-lg text-white/80 max-w-2xl">
            Explore universities and colleges across the United States. 
            Click on markers to view institution details or use filters to find specific schools.
          </p>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 pb-12">
        <LeafletInstitutionMap />
      </div>
    </div>
  );
}
