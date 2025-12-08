// src/app/(dashboard)/data-visualization/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import React from "react";

type Inst = {
  unitid: number;
  name: string;
  city: string;
  state: string;
  sector: string;
  level: string;
  control: string;
  locale: string;
  slug: string;
  adurl: string;
};

type SearchResp = {
  page: number;
  page_size: number;
  total: number;
  results: Inst[];
};

// Normalize string: remove accents + lowercase
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

// Highlight matches of query in a text (case-insensitive, accent-insensitive)
function highlightMatch(text: string, query: string) {
  if (!query) return text;
  const normText = normalize(text);
  const normQuery = normalize(query);

  const parts: Array<string | React.ReactNode> = [];
  let idx = 0;

  while (idx < text.length) {
    const slice = normText.slice(idx);
    const found = slice.indexOf(normQuery);
    if (found === -1) {
      parts.push(text.slice(idx));
      break;
    }
    if (found > 0) {
      parts.push(text.slice(idx, idx + found));
    }
    parts.push(
      <mark key={idx} className="bg-yellow-200 px-0.5 rounded">
        {text.slice(idx + found, idx + found + normQuery.length)}
      </mark>,
    );
    idx = idx + found + normQuery.length;
  }

  return parts;
}

function useDebouncedValue<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

// Locale badge colors - light / dark
const localeBadge: Record<string, string> = {
  "City: Large": "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-500/30",
  "City: Midsize": "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/30",
  "City: Small": "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-500/30",
  "Suburb: Large": "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30",
  "Suburb: Midsize": "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/30",
  "Suburb: Small": "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/30",
  "Town: Fringe": "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30",
  "Town: Distant": "bg-cyan-100 text-cyan-700 border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/30",
  "Town: Remote": "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30",
  "Rural: Fringe": "bg-lime-100 text-lime-700 border-lime-200 dark:bg-lime-500/20 dark:text-lime-300 dark:border-lime-500/30",
  "Rural: Distant": "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-500/20 dark:text-fuchsia-300 dark:border-fuchsia-500/30",
  "Rural: Remote": "bg-pink-100 text-pink-700 border-pink-200 dark:bg-pink-500/20 dark:text-pink-300 dark:border-pink-500/30",
};

const controlBadge: Record<string, string> = {
  "Public": "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30",
  "Private not-for-profit": "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30",
  "Private for-profit": "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30",
};

export default function DataVisualizationPage() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [data, setData] = useState<SearchResp | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const dq = useDebouncedValue(q, 300);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/institutions/search?q=${encodeURIComponent(dq)}&page=${page}&page_size=${pageSize}`)
      .then((r) => r.json())
      .then((json: SearchResp) => setData(json))
      .finally(() => setLoading(false));
  }, [dq, page, pageSize]);

  const totalPages = useMemo(() => {
    if (!data) return 1;
    return Math.max(1, Math.ceil(data.total / data.page_size));
  }, [data]);

  // Generate page numbers for pagination
  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (page <= 4) {
        pages.push(1, 2, 3, 4, 5, "...", totalPages);
      } else if (page >= totalPages - 3) {
        pages.push(1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, "...", page - 1, page, page + 1, "...", totalPages);
      }
    }
    return pages;
  }, [page, totalPages]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-violet-400/10 dark:bg-violet-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-cyan-400/10 dark:bg-cyan-600/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-0 w-72 h-72 bg-fuchsia-400/8 dark:bg-fuchsia-600/8 rounded-full blur-3xl" />
        {/* Grid pattern */}
        <div 
          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(rgba(0,0,0,0.1) 1px, transparent 1px),
                              linear-gradient(90deg, rgba(0,0,0,0.1) 1px, transparent 1px)`,
            backgroundSize: '60px 60px'
          }}
        />
      </div>

      <div className="relative z-10 px-6 py-8 max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-1.5 h-8 bg-gradient-to-b from-violet-500 to-cyan-500 rounded-full" />
            <h1 
              className="text-4xl font-bold bg-gradient-to-r from-slate-800 via-slate-700 to-slate-600 dark:from-white dark:via-slate-200 dark:to-slate-400 bg-clip-text text-transparent tracking-tight"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              Institution Explorer
            </h1>
          </div>
          <p className="text-slate-500 dark:text-slate-400 ml-5 text-lg">
            Discover and analyze {data?.total?.toLocaleString() || "thousands of"} higher education institutions
          </p>
        </div>

        {/* Search & Controls */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            {/* Search Input */}
            <div className={`relative flex-1 max-w-xl transition-all duration-300 ${searchFocused ? 'scale-[1.02]' : ''}`}>
              <div className={`absolute inset-0 bg-gradient-to-r from-violet-500/20 to-cyan-500/20 rounded-xl blur-xl transition-opacity duration-300 ${searchFocused ? 'opacity-100' : 'opacity-0'}`} />
              <div className="relative">
                <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  suppressHydrationWarning
                  className="w-full bg-white/80 dark:bg-slate-800/50 backdrop-blur-sm border border-slate-200 dark:border-slate-700/50 rounded-xl pl-12 pr-4 py-3.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-violet-400 dark:focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all duration-300 shadow-sm"
                  placeholder="Search by name, city, or state..."
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                />
                {q && (
                  <button 
                    onClick={() => { setQ(""); setPage(1); }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            {/* Page Size Selector */}
            <div className="flex items-center gap-3">
              <span className="text-slate-500 dark:text-slate-500 text-sm">Show</span>
              <select
                suppressHydrationWarning
                className="bg-white/80 dark:bg-slate-800/50 backdrop-blur-sm border border-slate-200 dark:border-slate-700/50 rounded-lg px-3 py-2.5 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-violet-400 dark:focus:border-violet-500/50 transition-all cursor-pointer hover:bg-white dark:hover:bg-slate-800/70 shadow-sm"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[10, 20, 50].map((k) => (
                  <option key={k} value={k} className="bg-white dark:bg-slate-900">
                    {k}
                  </option>
                ))}
              </select>
              <span className="text-slate-500 dark:text-slate-500 text-sm">per page</span>
            </div>
          </div>

          {/* Results count */}
          <div className="mt-4 flex items-center gap-2">
            {loading ? (
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <div className="w-4 h-4 border-2 border-violet-400/30 dark:border-violet-500/30 border-t-violet-500 dark:border-t-violet-500 rounded-full animate-spin" />
                <span>Searching...</span>
              </div>
            ) : data ? (
              <span className="text-slate-500 dark:text-slate-400">
                Found <span className="text-violet-600 dark:text-violet-400 font-semibold">{data.total.toLocaleString()}</span> institutions
                {q && <span className="text-slate-400 dark:text-slate-500"> matching "{q}"</span>}
              </span>
            ) : null}
          </div>
        </div>

        {/* Institution Cards */}
        <div className="space-y-3 mb-8">
          {data?.results?.length ? (
            data.results.map((r, idx) => (
              <div
                key={r.unitid}
                className="group relative bg-white/60 dark:bg-slate-800/30 backdrop-blur-sm border border-slate-200/80 dark:border-slate-700/40 rounded-xl p-5 hover:bg-white/80 dark:hover:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-600/50 hover:shadow-lg hover:shadow-slate-200/50 dark:hover:shadow-none transition-all duration-300"
                style={{
                  animationName: "fadeInUp",
                  animationDuration: "0.4s",
                  animationTimingFunction: "ease-out",
                  animationFillMode: "forwards",
                  animationDelay: `${idx * 50}ms`,
                }}
              >
                {/* Hover glow effect */}
                <div className="absolute inset-0 bg-gradient-to-r from-violet-500/5 to-cyan-500/5 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                
                <div className="relative flex flex-col lg:flex-row lg:items-center gap-4">
                  {/* Main Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-3">
                      {/* Institution Icon */}
                      <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-br from-violet-100 to-cyan-100 dark:from-violet-500/20 dark:to-cyan-500/20 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700/50">
                        <svg className="w-6 h-6 text-violet-600 dark:text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 14l9-5-9-5-9 5 9 5z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />
                        </svg>
                      </div>
                      
                      <div className="min-w-0 flex-1">
                        <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 truncate group-hover:text-violet-600 dark:group-hover:text-violet-300 transition-colors">
                          {highlightMatch(r.name, q)}
                        </h3>
                        <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 mt-0.5">
                          <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span className="truncate">{highlightMatch(`${r.city}, ${r.state}`, q)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="flex flex-wrap items-center gap-2 lg:flex-shrink-0">
                    <span className={`px-2.5 py-1 text-xs font-medium rounded-full border ${controlBadge[r.control] || 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/20 dark:text-slate-300 dark:border-slate-500/30'}`}>
                      {r.control}
                    </span>
                    <span className={`px-2.5 py-1 text-xs font-medium rounded-full border ${localeBadge[r.locale] || 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/20 dark:text-slate-300 dark:border-slate-500/30'}`}>
                      {r.locale}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-3 lg:flex-shrink-0">
                    {r.adurl && (
                      <a
                        href={r.adurl.startsWith("http") ? r.adurl : `https://${r.adurl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
                        title="Visit admission page"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                        <span className="hidden sm:inline">Admission</span>
                      </a>
                    )}
                    <Link
                      href={`/institution/${r.unitid}`}
                      className="flex items-center gap-1.5 px-4 py-2 bg-violet-100 hover:bg-violet-200 dark:bg-violet-500/20 dark:hover:bg-violet-500/30 text-violet-700 dark:text-violet-300 rounded-lg border border-violet-200 dark:border-violet-500/30 hover:border-violet-300 dark:hover:border-violet-500/50 transition-all text-sm font-medium"
                    >
                      <span>Explore</span>
                      <svg className="w-4 h-4 transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400 dark:text-slate-400">
              {loading ? (
                <div className="flex flex-col items-center gap-4">
                  <div className="w-12 h-12 border-4 border-violet-300/30 dark:border-violet-500/30 border-t-violet-500 dark:border-t-violet-500 rounded-full animate-spin" />
                  <span className="text-lg text-slate-500 dark:text-slate-400">Loading institutions...</span>
                </div>
              ) : (
                <>
                  <svg className="w-16 h-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="text-xl font-medium text-slate-400 dark:text-slate-500">No institutions found</span>
                  <span className="text-slate-400 dark:text-slate-600 mt-1">Try adjusting your search criteria</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Pagination */}
        {data && data.results?.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-200/50 dark:border-slate-800/50">
            <span className="text-slate-500 dark:text-slate-500 text-sm">
              Showing {((page - 1) * pageSize) + 1} - {Math.min(page * pageSize, data.total)} of {data.total.toLocaleString()}
            </span>
            
            <div className="flex items-center gap-1">
              {/* Previous */}
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || loading}
                className="flex items-center gap-1 px-3 py-2 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span className="hidden sm:inline">Prev</span>
              </button>

              {/* Page Numbers */}
              <div className="flex items-center gap-1">
                {pageNumbers.map((p, idx) => (
                  p === "..." ? (
                    <span key={`ellipsis-${idx}`} className="px-2 text-slate-400 dark:text-slate-600">...</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(p as number)}
                      disabled={loading}
                      className={`w-9 h-9 rounded-lg text-sm font-medium transition-all ${
                        page === p
                          ? 'bg-violet-500 text-white shadow-lg shadow-violet-500/30'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      {p}
                    </button>
                  )
                ))}
              </div>

              {/* Next */}
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || loading}
                className="flex items-center gap-1 px-3 py-2 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <span className="hidden sm:inline">Next</span>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Animation styles */}
      <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
