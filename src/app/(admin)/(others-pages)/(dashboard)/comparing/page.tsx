// src/app/(dashboard)/comparing/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type InstOption = {
  unitid: number;
  name: string;
  city?: string;
  state?: string;
};

type BoxState = {
  id: number;
  query: string;
  loading: boolean;
  results: InstOption[];
  selected?: InstOption;
  error?: string | null;
};

export default function ComparingPage() {
  const router = useRouter();
  const [boxes, setBoxes] = useState<BoxState[]>([
    { id: 1, query: "", loading: false, results: [], selected: undefined, error: null },
    { id: 2, query: "", loading: false, results: [], selected: undefined, error: null },
  ]);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const updateBox = (id: number, patch: Partial<BoxState>) => {
    setBoxes((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    );
  };

  // NEW: search by id + query, can be called from onChange
  const handleSearch = async (boxId: number, rawQuery: string) => {
    const query = rawQuery.trim();
    // very short query: just clear results, do not spam API
    if (query.length < 2) {
      updateBox(boxId, { results: [], loading: false, error: null });
      return;
    }

    updateBox(boxId, { loading: true, error: null });

    try {
      const res = await fetch(
        `/api/institutions/search?q=${encodeURIComponent(
          query,
        )}&page=1&page_size=10`,
      );
      const data = await res.json();
      const items: InstOption[] = (data.items || data.results || []).map(
        (r: any) => ({
          unitid: r.unitid,
          name: r.name,
          city: r.city,
          state: r.state,
        }),
      );
      updateBox(boxId, { results: items, loading: false });
      if (!items.length) {
        updateBox(boxId, { error: "No institutions found." });
      }
    } catch (e) {
      updateBox(boxId, {
        loading: false,
        error: "Failed to search. Please try again.",
      });
    }
  };

  const handleSelect = (boxId: number, inst: InstOption) => {
    updateBox(boxId, {
      selected: inst,
      results: [],
      query: inst.name, // show chosen name in input
      error: null,
    });
  };

  const handleAddBox = () => {
    const nextId =
      boxes.length === 0 ? 1 : Math.max(...boxes.map((b) => b.id)) + 1;
    setBoxes((prev) => [
      ...prev,
      { id: nextId, query: "", loading: false, results: [], selected: undefined, error: null },
    ]);
  };

  const handleCompare = () => {
    const chosen = boxes
      .map((b) => b.selected?.unitid)
      .filter((v): v is number => v != null);

    if (chosen.length < 2) {
      setGlobalError("Please select at least two institutions to compare.");
      return;
    }
    setGlobalError(null);
    router.push(`/comparing/view?ids=${encodeURIComponent(chosen.join(","))}`);
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Compare Institutions</h1>

      {globalError && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {globalError}
        </div>
      )}

      <div className="space-y-4">
        {boxes.map((box) => (
          <div
            key={box.id}
            className="rounded border bg-white p-4 shadow-sm space-y-2"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={box.query}
                onChange={(e) => {
                  const q = e.target.value;
                  // update the query immediately
                  updateBox(box.id, { query: q, error: null });
                  // trigger search-as-you-type
                  handleSearch(box.id, q);
                }}
                placeholder="Search institution by name…"
                className="flex-1 rounded border px-3 py-2 text-sm"
              />
              {/* Button kept as optional manual refresh; can be removed if desired */}
              <button
                type="button"
                onClick={() => handleSearch(box.id, box.query)}
                className="rounded bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {box.loading ? "Searching…" : "Search"}
              </button>
            </div>

            {box.selected && (
              <div className="text-xs text-gray-700">
                Selected:{" "}
                <span className="font-semibold">{box.selected.name}</span>
                {box.selected.city && (
                  <>
                    {" "}
                    · {box.selected.city}, {box.selected.state}
                  </>
                )}
              </div>
            )}

            {box.error && (
              <div className="text-xs text-red-600">{box.error}</div>
            )}

            {/* This dropdown now appears while typing, as soon as results arrive */}
            {box.results.length > 0 && (
              <div className="mt-2 rounded border bg-gray-50 max-h-60 overflow-y-auto">
                {box.results.map((inst) => (
                  <button
                    key={inst.unitid}
                    type="button"
                    onClick={() => handleSelect(box.id, inst)}
                    className="block w-full px-3 py-2 text-left text-xs hover:bg-blue-50"
                  >
                    <span className="font-semibold">{inst.name}</span>
                    {inst.city && (
                      <span className="text-gray-500">
                        {" "}
                        · {inst.city}, {inst.state}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={handleAddBox}
          className="rounded border border-dashed border-gray-400 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          + Add institution
        </button>

        <button
          type="button"
          onClick={handleCompare}
          className="rounded bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Compare
        </button>
      </div>
    </div>
  );
}
