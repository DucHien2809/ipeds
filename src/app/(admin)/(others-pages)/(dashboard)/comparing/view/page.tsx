// src/app/(...)/comparing/view/page.tsx
"use client";

import dynamic from "next/dynamic";

const ComparingViewClient = dynamic(
  () => import("./ComparingViewClient"),
  {
    ssr: false,
    loading: () => (
      <div className="p-6 text-sm text-gray-500">
        Loading comparison data…
      </div>
    ),
  }
);

export default function ComparingViewPage() {
  return <ComparingViewClient />;
}
