"use client";

import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import type { LatLngExpression } from "leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";

type InstitutionLocation = {
  unitid: number;
  name: string;
  lat: number;
  lng: number;
  city: string;
  state: string;
  control: string;
};

type LocationResponse = {
  locations: InstitutionLocation[];
};

// Custom marker icons
const createIcon = (color: string) => {
  return L.divIcon({
    className: "custom-marker",
    html: `
      <div style="
        width: 24px;
        height: 24px;
        background: ${color};
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      "></div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
};

const publicIcon = createIcon("#3b82f6"); // Blue
const privateIcon = createIcon("#8b5cf6"); // Purple
const selectedIcon = createIcon("#ef4444"); // Red for selected/searched

const defaultCenter: LatLngExpression = [39.8283, -98.5795];
const defaultZoom = 4;

// US States list
const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC"
];

// Map control component for flying to location
function FlyToLocation({ location }: { location: InstitutionLocation | null }) {
  const map = useMap();

  useEffect(() => {
    if (location) {
      map.flyTo([location.lat, location.lng], 12, {
        duration: 1.5,
      });
    }
  }, [location, map]);

  return null;
}

export default function LeafletInstitutionMap() {
  const router = useRouter();

  const [locations, setLocations] = useState<InstitutionLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedState, setSelectedState] = useState<string>("");
  const [selectedType, setSelectedType] = useState<"all" | "public" | "private">("all");
  const [selectedInstitution, setSelectedInstitution] = useState<InstitutionLocation | null>(null);

  useEffect(() => {
    const fetchLocations = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/institutions/locations");
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(
            `Server error (${res.status}): ${text || "failed to load locations"}`,
          );
        }
        const data = (await res.json()) as LocationResponse;
        setLocations(data.locations ?? []);
      } catch (e: any) {
        console.error("Location fetch error:", e);
        setError(
          e?.message || "Failed to load institution locations. Please try again.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchLocations();
  }, []);

  // Filter and search logic
  const filteredLocations = useMemo(() => {
    return locations.filter((loc) => {
      // State filter
      if (selectedState && loc.state !== selectedState) return false;

      // Type filter
      if (selectedType === "public" && !loc.control?.toLowerCase().includes("public")) return false;
      if (selectedType === "private" && loc.control?.toLowerCase().includes("public")) return false;

      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = loc.name.toLowerCase().includes(query);
        const cityMatch = loc.city.toLowerCase().includes(query);
        if (!nameMatch && !cityMatch) return false;
      }

      return true;
    });
  }, [locations, selectedState, selectedType, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const publicCount = filteredLocations.filter(
      (loc) => loc.control?.toLowerCase().includes("public")
    ).length;
    const privateCount = filteredLocations.length - publicCount;

    const stateCount = new Map<string, number>();
    filteredLocations.forEach((loc) => {
      stateCount.set(loc.state, (stateCount.get(loc.state) || 0) + 1);
    });

    return {
      total: filteredLocations.length,
      public: publicCount,
      private: privateCount,
      byState: stateCount,
    };
  }, [filteredLocations]);

  // Search suggestions
  const searchSuggestions = useMemo(() => {
    if (!searchQuery || searchQuery.length < 2) return [];
    const query = searchQuery.toLowerCase();
    return locations
      .filter((loc) => loc.name.toLowerCase().includes(query))
      .slice(0, 5);
  }, [locations, searchQuery]);

  const handleMarkerClick = (loc: InstitutionLocation) => {
    router.push(`/institution/${loc.unitid}`);
  };

  const handleSearchSelect = (loc: InstitutionLocation) => {
    setSelectedInstitution(loc);
    setSearchQuery(loc.name);
  };

  const getMarkerIcon = (loc: InstitutionLocation) => {
    if (selectedInstitution?.unitid === loc.unitid) return selectedIcon;
    return loc.control?.toLowerCase().includes("public") ? publicIcon : privateIcon;
  };

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedState("");
    setSelectedType("all");
    setSelectedInstitution(null);
  };

  return (
    <div className="space-y-6">
      {/* Controls Panel */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6">
        <div className="grid md:grid-cols-4 gap-4">
          {/* Search */}
          <div className="md:col-span-2 relative">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              🔍 Search Institution
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedInstitution(null);
              }}
              placeholder="Type institution name or city..."
              suppressHydrationWarning
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
            />
            {/* Search suggestions dropdown */}
            {searchSuggestions.length > 0 && !selectedInstitution && (
              <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                {searchSuggestions.map((loc) => (
                  <button
                    key={loc.unitid}
                    type="button"
                    onClick={() => handleSearchSelect(loc)}
                    className="w-full px-4 py-3 text-left hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors border-b border-gray-100 dark:border-gray-700 last:border-0"
                  >
                    <div className="font-medium text-gray-900 dark:text-white text-sm">
                      {loc.name}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {loc.city}, {loc.state}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* State Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              📍 State
            </label>
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              suppressHydrationWarning
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
            >
              <option value="">All States</option>
              {US_STATES.map((state) => (
                <option key={state} value={state}>
                  {state} {stats.byState.get(state) ? `(${stats.byState.get(state)})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              🏛️ Institution Type
            </label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as "all" | "public" | "private")}
              suppressHydrationWarning
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
            >
              <option value="all">All Types</option>
              <option value="public">Public Only</option>
              <option value="private">Private Only</option>
            </select>
          </div>
        </div>

        {/* Active filters and clear button */}
        {(searchQuery || selectedState || selectedType !== "all") && (
          <div className="mt-4 flex items-center justify-between">
            <div className="flex flex-wrap gap-2">
              {searchQuery && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium rounded-full">
                  Search: {searchQuery}
                </span>
              )}
              {selectedState && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-medium rounded-full">
                  State: {selectedState}
                </span>
              )}
              {selectedType !== "all" && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs font-medium rounded-full">
                  Type: {selectedType}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl shadow-md border border-gray-200 dark:border-gray-800 p-4 text-center">
          <div className="text-3xl font-bold text-gray-900 dark:text-white">{stats.total}</div>
          <div className="text-sm text-gray-500 dark:text-gray-400">Total Institutions</div>
        </div>
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-xl shadow-md border border-blue-200 dark:border-blue-800 p-4 text-center">
          <div className="flex items-center justify-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div>
            <div className="text-3xl font-bold text-blue-700 dark:text-blue-300">{stats.public}</div>
          </div>
          <div className="text-sm text-blue-600 dark:text-blue-400">Public</div>
        </div>
        <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 rounded-xl shadow-md border border-purple-200 dark:border-purple-800 p-4 text-center">
          <div className="flex items-center justify-center gap-2">
            <div className="w-3 h-3 rounded-full bg-purple-500"></div>
            <div className="text-3xl font-bold text-purple-700 dark:text-purple-300">{stats.private}</div>
          </div>
          <div className="text-sm text-purple-600 dark:text-purple-400">Private</div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-red-500 text-xl">⚠️</span>
            <p className="text-red-700 dark:text-red-300 text-sm">{error}</p>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && !locations.length && (
        <div className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-3">
            <svg className="animate-spin h-10 w-10 text-emerald-500" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span className="text-gray-500 dark:text-gray-400">Loading institution locations...</span>
          </div>
        </div>
      )}

      {/* Map Container */}
      <div className="relative rounded-2xl overflow-hidden shadow-xl border border-gray-200 dark:border-gray-800">
        {/* Legend */}
        <div className="absolute top-4 right-4 z-[1000] bg-white dark:bg-gray-900 rounded-lg shadow-lg p-3 border border-gray-200 dark:border-gray-700">
          <div className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Legend</div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-blue-500 border-2 border-white shadow"></div>
              <span className="text-xs text-gray-600 dark:text-gray-400">Public</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-purple-500 border-2 border-white shadow"></div>
              <span className="text-xs text-gray-600 dark:text-gray-400">Private</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-red-500 border-2 border-white shadow"></div>
              <span className="text-xs text-gray-600 dark:text-gray-400">Selected</span>
            </div>
          </div>
        </div>

        <MapContainer
          center={defaultCenter}
          zoom={defaultZoom}
          scrollWheelZoom={true}
          style={{ width: "100%", height: "600px" }}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            attribution='© OpenStreetMap contributors © CARTO'
          />

          <FlyToLocation location={selectedInstitution} />

          {filteredLocations.map((loc) => (
            <Marker
              key={loc.unitid}
              position={[loc.lat, loc.lng]}
              icon={getMarkerIcon(loc)}
              eventHandlers={{
                mouseover: (e) => {
                  e.target.openPopup();
                },
                mouseout: (e) => {
                  e.target.closePopup();
                },
                click: () => handleMarkerClick(loc),
              }}
            >
              <Popup>
                <div className="min-w-[200px]">
                  <div className="font-semibold text-gray-900 text-sm mb-1">{loc.name}</div>
                  <div className="text-xs text-gray-600 mb-2">
                    📍 {loc.city}, {loc.state}
                  </div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`
                      inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium
                      ${loc.control?.toLowerCase().includes("public")
                        ? "bg-blue-100 text-blue-700"
                        : "bg-purple-100 text-purple-700"
                      }
                    `}>
                      {loc.control?.toLowerCase().includes("public") ? "🏛️ Public" : "🏫 Private"}
                    </span>
                  </div>
                  <button
                    className="w-full rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-2 text-xs font-semibold text-white hover:from-emerald-600 hover:to-teal-600 transition-all shadow-md"
                    onClick={() => handleMarkerClick(loc)}
                  >
                    View Details →
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* No results overlay */}
        {!loading && filteredLocations.length === 0 && locations.length > 0 && (
          <div className="absolute inset-0 bg-white/80 dark:bg-gray-900/80 flex items-center justify-center z-[500]">
            <div className="text-center">
              <span className="text-5xl mb-4 block">🔍</span>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                No institutions found
              </h3>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">
                Try adjusting your filters or search term
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 transition-colors"
              >
                Clear Filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800/50 dark:to-gray-900/50 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
          <span>💡</span> How to use this map
        </h3>
        <div className="grid md:grid-cols-3 gap-4 text-xs text-gray-600 dark:text-gray-400">
          <div className="flex gap-2">
            <span className="text-lg">🖱️</span>
            <div>
              <div className="font-medium text-gray-900 dark:text-white">Navigate</div>
              <div>Drag to pan, scroll to zoom</div>
            </div>
          </div>
          <div className="flex gap-2">
            <span className="text-lg">📍</span>
            <div>
              <div className="font-medium text-gray-900 dark:text-white">Explore</div>
              <div>Hover markers for info, click to view details</div>
            </div>
          </div>
          <div className="flex gap-2">
            <span className="text-lg">🔍</span>
            <div>
              <div className="font-medium text-gray-900 dark:text-white">Search</div>
              <div>Use filters to find specific institutions</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
