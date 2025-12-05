"use client";

import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import type { LatLngExpression } from "leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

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

delete (L.Icon.Default as any).prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const defaultCenter: LatLngExpression = [39.8283, -98.5795]; // approx center of US
const defaultZoom = 4;

export default function LeafletInstitutionMap() {
  const router = useRouter();

  const [locations, setLocations] = useState<InstitutionLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchLocations = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/institutions/locations");
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(
            `Server error (${res.status}): ${
              text || "failed to load locations"
            }`,
          );
        }
        const data = (await res.json()) as LocationResponse;
        setLocations(data.locations ?? []);
      } catch (e: any) {
        console.error("Location fetch error:", e);
        setError(
          e?.message ||
            "Failed to load institution locations. Please try again.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchLocations();
  }, []);

  const handleMarkerClick = (loc: InstitutionLocation) => {
    router.push(`/institution/${loc.unitid}`);
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading && !locations.length && (
        <div className="text-sm text-gray-500">Loading locations…</div>
      )}

      <div className="rounded border bg-white shadow-sm overflow-hidden">
        <MapContainer
          center={defaultCenter}
          zoom={defaultZoom}
          scrollWheelZoom={true}
          style={{ width: "100%", height: "500px" }}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            attribution='© OpenStreetMap contributors © CARTO'
          />

          {locations.map((loc) => (
            <Marker
              key={loc.unitid}
              position={[loc.lat, loc.lng]}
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
                <div className="text-xs">
                  <div className="font-semibold">{loc.name}</div>
                  <div className="text-gray-600">
                    {loc.city}, {loc.state}
                  </div>
                  <div className="mt-1">
                    <button
                      className="mt-1 rounded bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white"
                      onClick={() => handleMarkerClick(loc)}
                    >
                      Open BI page
                    </button>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <section className="text-xs text-gray-600">
        <div>
          Number of institutions:{" "}
          <span className="font-semibold">{locations.length}</span>
        </div>
      </section>
    </div>
  );
}
