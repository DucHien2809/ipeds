// src/app/(...)/comparing/view/page.tsx
import { Suspense } from "react";
import ComparingViewClient from "./ComparingViewClient";

export default function ComparingViewPage() {
  return (
    <Suspense fallback={
      <div className="p-6 text-sm text-gray-500">
        Loading comparison data…
      </div>
    }>
      <ComparingViewClient />
    </Suspense>
  );
}
