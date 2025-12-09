// src/app/(dashboard)/comparing/page.tsx
"use client";

import { useState, useRef } from "react";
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

// Color palette for institution cards
const CARD_COLORS = [
  { bg: "from-blue-500/10 to-indigo-500/10", border: "border-blue-300 dark:border-blue-700", accent: "bg-blue-500", text: "text-blue-600 dark:text-blue-400" },
  { bg: "from-emerald-500/10 to-teal-500/10", border: "border-emerald-300 dark:border-emerald-700", accent: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" },
  { bg: "from-purple-500/10 to-pink-500/10", border: "border-purple-300 dark:border-purple-700", accent: "bg-purple-500", text: "text-purple-600 dark:text-purple-400" },
  { bg: "from-orange-500/10 to-amber-500/10", border: "border-orange-300 dark:border-orange-700", accent: "bg-orange-500", text: "text-orange-600 dark:text-orange-400" },
  { bg: "from-rose-500/10 to-red-500/10", border: "border-rose-300 dark:border-rose-700", accent: "bg-rose-500", text: "text-rose-600 dark:text-rose-400" },
  { bg: "from-cyan-500/10 to-sky-500/10", border: "border-cyan-300 dark:border-cyan-700", accent: "bg-cyan-500", text: "text-cyan-600 dark:text-cyan-400" },
];

export default function ComparingPage() {
  const router = useRouter();
  const [boxes, setBoxes] = useState<BoxState[]>([
    { id: 1, query: "", loading: false, results: [], selected: undefined, error: null },
    { id: 2, query: "", loading: false, results: [], selected: undefined, error: null },
  ]);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const debounceTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const selectedCount = boxes.filter((b) => b.selected).length;

  const updateBox = (id: number, patch: Partial<BoxState>) => {
    setBoxes((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    );
  };

  const handleSearch = async (boxId: number, rawQuery: string) => {
    const query = rawQuery.trim();
    if (query.length < 2) {
      updateBox(boxId, { results: [], loading: false, error: null });
      return;
    }

    updateBox(boxId, { loading: true, error: null });

    try {
      const res = await fetch(
        `/api/institutions/search?q=${encodeURIComponent(query)}&page=1&page_size=10`,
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
    } catch {
      updateBox(boxId, {
        loading: false,
        error: "Failed to search. Please try again.",
      });
    }
  };

  const debouncedSearch = (boxId: number, q: string) => {
    if (debounceTimers.current[boxId]) {
      clearTimeout(debounceTimers.current[boxId]);
    }
    debounceTimers.current[boxId] = setTimeout(() => {
      handleSearch(boxId, q);
    }, 300);
  };

  const handleSelect = (boxId: number, inst: InstOption) => {
    const exists = boxes.some((b) => b.selected?.unitid === inst.unitid && b.id !== boxId);
    if (exists) {
      updateBox(boxId, { error: "This institution is already selected in another box." });
      return;
    }

    updateBox(boxId, {
      selected: inst,
      results: [],
      query: inst.name,
      error: null,
    });
  };

  const handleClearBox = (boxId: number) => {
    updateBox(boxId, {
      selected: undefined,
      query: "",
      results: [],
      error: null,
    });
  };

  const handleRemoveBox = (boxId: number) => {
    if (boxes.length <= 2) return;
    setBoxes((prev) => prev.filter((b) => b.id !== boxId));
  };

  const handleAddBox = () => {
    if (boxes.length >= 6) return;
    const nextId = boxes.length === 0 ? 1 : Math.max(...boxes.map((b) => b.id)) + 1;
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
    <div className="p-6 space-y-8 max-w-5xl mx-auto">
      {/* Header Section */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-8 shadow-xl">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48cGF0aCBkPSJNMzYgMzRjMC0yLjIgMS44LTQgNC00czQgMS44IDQgNC0xLjggNC00IDQtNC0xLjgtNC00eiIvPjwvZz48L2c+PC9zdmc+')] opacity-30"></div>
        <div className="relative">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h1 className="text-3xl font-bold text-white tracking-tight">Compare Institutions</h1>
          </div>
          <p className="text-white/80 text-sm max-w-xl">
            Select 2-6 institutions to compare their tuition, enrollment, graduation rates, test scores, and more side by side.
          </p>
        </div>
      </div>

      {/* Progress Indicator */}
      <div className="flex items-center gap-4 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${selectedCount >= 2 ? 'bg-emerald-500 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400'}`}>
            {selectedCount}
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900 dark:text-white">
              {selectedCount} of {boxes.length} selected
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              {selectedCount < 2 ? `Select ${2 - selectedCount} more to compare` : "Ready to compare!"}
            </div>
          </div>
        </div>
        <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div 
            className={`h-full transition-all duration-500 ease-out rounded-full ${selectedCount >= 2 ? 'bg-emerald-500' : 'bg-indigo-500'}`}
            style={{ width: `${(selectedCount / boxes.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Error Message */}
      {globalError && (
        <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 px-4 py-3 animate-shake">
          <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/50 flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <span className="text-sm text-red-700 dark:text-red-300">{globalError}</span>
        </div>
      )}

      {/* Institution Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {boxes.map((box, index) => {
          const colorScheme = CARD_COLORS[index % CARD_COLORS.length];
          return (
            <div
              key={box.id}
              className={`relative rounded-xl border-2 bg-gradient-to-br ${colorScheme.bg} ${colorScheme.border} p-5 shadow-sm transition-all duration-300 hover:shadow-lg dark:bg-gray-900/50`}
            >
              {/* Card Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg ${colorScheme.accent} text-white flex items-center justify-center font-bold text-sm shadow-md`}>
                    {index + 1}
                  </div>
                  <span className={`text-sm font-semibold ${colorScheme.text}`}>
                    Institution {index + 1}
                  </span>
                </div>
                {boxes.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveBox(box.id)}
                    className="w-7 h-7 rounded-full bg-gray-200/80 dark:bg-gray-700/80 hover:bg-red-100 dark:hover:bg-red-900/50 text-gray-500 hover:text-red-600 dark:hover:text-red-400 flex items-center justify-center transition-colors"
                    title="Remove this slot"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Selected Institution Display */}
              {box.selected ? (
                <div className="mb-4 p-3 rounded-lg bg-white/80 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <svg className="w-4 h-4 text-emerald-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        <span className="font-semibold text-gray-900 dark:text-white text-sm truncate">
                          {box.selected.name}
                        </span>
                      </div>
                      {box.selected.city && (
                        <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 ml-6">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span>{box.selected.city}, {box.selected.state}</span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleClearBox(box.id)}
                      className="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-400 hover:text-red-500 transition-colors"
                      title="Clear selection"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              ) : (
                /* Search Input */
                <div className="space-y-3">
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <input
                      suppressHydrationWarning
                      type="text"
                      value={box.query}
                      onChange={(e) => {
                        const q = e.target.value;
                        updateBox(box.id, { query: q, error: null });
                        debouncedSearch(box.id, q);
                      }}
                      placeholder="Search by institution name..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    />
                    {box.loading && (
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                        <svg className="w-4 h-4 text-indigo-500 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Search Results Dropdown */}
                  {box.results.length > 0 && (
                    <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 max-h-48 overflow-y-auto shadow-lg">
                      {box.results.map((inst) => (
                        <button
                          key={inst.unitid}
                          type="button"
                          onClick={() => handleSelect(box.id, inst)}
                          className="block w-full px-4 py-2.5 text-left hover:bg-indigo-50 dark:hover:bg-indigo-900/30 border-b border-gray-100 dark:border-gray-700 last:border-b-0 transition-colors"
                        >
                          <div className="font-medium text-sm text-gray-900 dark:text-white">
                            {inst.name}
                          </div>
                          {inst.city && (
                            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                              {inst.city}, {inst.state}
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Error Message */}
              {box.error && (
                <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400 mt-2">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  {box.error}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-between gap-4 pt-4">
        <button
          suppressHydrationWarning
          type="button"
          onClick={handleAddBox}
          disabled={boxes.length >= 6}
          className={`flex items-center gap-2 rounded-xl border-2 border-dashed px-5 py-3 text-sm font-semibold transition-all ${
            boxes.length >= 6
              ? "border-gray-200 text-gray-300 cursor-not-allowed dark:border-gray-700 dark:text-gray-600"
              : "border-gray-300 text-gray-600 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 dark:border-gray-600 dark:text-gray-300 dark:hover:border-indigo-500 dark:hover:text-indigo-400 dark:hover:bg-indigo-900/20"
          }`}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add Institution
          <span className="text-xs text-gray-400">({boxes.length}/6)</span>
        </button>

        <button
          suppressHydrationWarning
          type="button"
          onClick={handleCompare}
          disabled={selectedCount < 2}
          className={`flex items-center gap-2 rounded-xl px-8 py-3 text-sm font-bold shadow-lg transition-all ${
            selectedCount >= 2
              ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:from-emerald-600 hover:to-teal-600 hover:shadow-xl hover:scale-105"
              : "bg-gray-200 text-gray-400 cursor-not-allowed dark:bg-gray-700 dark:text-gray-500"
          }`}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          Compare Institutions
        </button>
      </div>
    </div>
  );
}
