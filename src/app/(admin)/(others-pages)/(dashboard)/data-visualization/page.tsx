// src/app/(dashboard)/data-visualization/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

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

function useDebouncedValue<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export default function DataVisualizationPage() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [data, setData] = useState<SearchResp | null>(null);
  const [loading, setLoading] = useState(false);
  const dq = useDebouncedValue(q, 300);

  useEffect(() => {
    setLoading(true);
    fetch(
      `/api/institutions/search?q=${encodeURIComponent(dq)}&page=${page}&page_size=${pageSize}`
    )
      .then((r) => r.json())
      .then((json: SearchResp) => setData(json))
      .finally(() => setLoading(false));
  }, [dq, page, pageSize]);

  const totalPages = useMemo(() => {
    if (!data) return 1;
    return Math.max(1, Math.ceil(data.total / data.page_size));
  }, [data]);

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Data Visualization</h1>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          className="border rounded px-3 py-2 min-w-[280px]"
          placeholder="Search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1); // reset page when search changes
          }}
        />
        <select
          className="border rounded px-2 py-2"
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            setPage(1);
          }}
        >
          {[10, 20, 50].map((k) => (
            <option key={k} value={k}>
              {k} / page
            </option>
          ))}
        </select>
        <div className="text-sm text-gray-600">
          {loading ? "Loading…" : data ? `Total: ${data.total}` : ""}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded border">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="px-4 py-2 font-medium text-center">Name</th>
              <th className="px-4 py-2 font-medium text-center">City</th>
              <th className="px-4 py-2 font-medium text-center">State</th>
              <th className="px-4 py-2 font-medium text-center">Admission Page</th>
              <th className="px-4 py-2 font-medium text-center">Campus</th>
              <th className="px-4 py-2 font-medium text-center">Control</th>
              <th className="px-4 py-2 font-medium text-center">Information</th>
            </tr>
          </thead>
          <tbody>
            {data?.results?.length ? (
              data.results.map((r) => (
                <tr key={r.unitid} className="border-t">
                  <td className="px-4 py-2 max-w-[220px] truncate">{r.name}</td>
                  <td className="px-4 py-2 text-center">{r.city}</td>
                  <td className="px-4 py-2 text-center">{r.state}</td>
                  <td className="px-4 py-2 text-center max-w-[220px] truncate">
                    {r.adurl ? (
                      <a
                        href={r.adurl.startsWith("http") ? r.adurl : `https://${r.adurl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 underline"
                      >
                        {r.adurl}
                      </a>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-center">{r.locale}</td>
                  <td className="px-4 py-2 text-center">{r.control}</td>
                  <td className="px-4 py-2 text-center">
                    <Link
                      className="text-blue-600 underline"
                      href={`/institution/${r.unitid}`}
                    >
                      More
                    </Link>
                  </td>
                </tr>
              ))
            ) : (
              <tr className="border-t">
                <td className="px-4 py-6 text-gray-500" colSpan={7}>
                  {loading ? "Loading…" : "No results"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center gap-3">
        <button
          className="border rounded px-3 py-1 disabled:opacity-50"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page <= 1 || loading}
        >
          Prev
        </button>
        <span className="text-sm">
          Page {data?.page ?? page} / {totalPages}
        </span>
        <button
          className="border rounded px-3 py-1 disabled:opacity-50"
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={page >= totalPages || loading}
        >
          Next
        </button>
      </div>
    </div>
  );
}
