import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Clock, MapPin, Navigation } from 'lucide-react';
import { Donation, GeoPoint } from '../../types';
import { CATEGORY_LABELS, formatRelativeDeadline } from '../../utils/format';
import { StatusBadge, DemoBadge } from '../ui/StatusBadge';

const OSM_TILE_URL =
  import.meta.env.VITE_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

// Custom crisp SVG marker icon (avoids broken default Leaflet marker paths in Vite builds)
function createFoodIcon(urgent = false) {
  const fill = urgent ? '#b45309' : '#143a2a';
  const dot = urgent ? '#fde68a' : '#a3e635';
  return L.divIcon({
    className: 'foodloop-marker',
    html: `<div style="width:32px;height:32px;border-radius:50% 50% 50% 4px;transform:rotate(-45deg);background:${fill};border:2.5px solid #ffffff;box-shadow:0 4px 12px rgba(20,58,42,0.3);display:flex;align-items:center;justify-content:center;"><span style="width:10px;height:10px;border-radius:50%;background:${dot};transform:rotate(45deg);display:block;"></span></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 30],
    popupAnchor: [0, -28],
  });
}

const userIcon = L.divIcon({
  className: 'foodloop-user-marker',
  html: `<div style="width:16px;height:16px;border-radius:50%;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 6px rgba(37,99,235,0.2);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function FitBounds({ points }: { points: Array<[number, number]> }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 13, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
  }, [map, points]);
  return null;
}

interface FoodMapProps {
  donations: Donation[];
  userLocation?: GeoPoint | null;
  onSelectDonation?: (donation: Donation) => void;
  heightClass?: string;
}

export function FoodMap({
  donations,
  userLocation,
  onSelectDonation,
  heightClass = 'h-[460px]',
}: FoodMapProps) {
  const mappable = useMemo(
    () => donations.filter((d) => d.location && typeof d.location.lat === 'number' && typeof d.location.lng === 'number'),
    [donations]
  );
  const missingCoordsCount = donations.length - mappable.length;

  const points = useMemo(() => {
    const arr: Array<[number, number]> = mappable.map((d) => [d.location!.lat, d.location!.lng]);
    if (userLocation) arr.push([userLocation.lat, userLocation.lng]);
    return arr;
  }, [mappable, userLocation]);

  const defaultCenter: [number, number] = userLocation
    ? [userLocation.lat, userLocation.lng]
    : points[0] || [13.0285, 77.5895]; // Bengaluru default

  return (
    <div className="space-y-3">
      <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-cream-200 bg-cream-100 shadow-sm`}>
        <MapContainer
          center={defaultCenter}
          zoom={12}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            url={OSM_TILE_URL}
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
          />
          <FitBounds points={points} />

          {userLocation && (
            <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
              <Popup>
                <div className="text-xs font-semibold text-forest-900">Your current location</div>
              </Popup>
            </Marker>
          )}

          {mappable.map((d) => {
            const deadline = formatRelativeDeadline(d.collectionDeadline);
            return (
              <Marker
                key={d.id}
                position={[d.location!.lat, d.location!.lng]}
                icon={createFoodIcon(deadline.urgent)}
              >
                <Popup maxWidth={260}>
                  <div className="space-y-2 min-w-[210px]">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <StatusBadge status={d.status} />
                      {d.isDemo && <DemoBadge />}
                    </div>
                    <h4 className="font-display text-sm font-bold text-forest-900 leading-snug">
                      {d.title}
                    </h4>
                    <p className="text-xs text-stone-600">
                      <strong className="text-forest-900">
                        {d.remainingQuantity} / {d.quantity} {d.unit}
                      </strong>{' '}
                      · {CATEGORY_LABELS[d.category]}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-stone-500">
                      <MapPin className="w-3.5 h-3.5 text-forest-700 shrink-0" />
                      <span>{d.pickupAddress}</span>
                    </p>
                    <p className={`flex items-center gap-1 text-xs font-medium ${deadline.urgent ? 'text-amber-700' : 'text-stone-600'}`}>
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      {deadline.text}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      {onSelectDonation && (
                        <button
                          type="button"
                          onClick={() => onSelectDonation(d)}
                          className="flex-1 rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-800 transition"
                        >
                          View Details
                        </button>
                      )}
                      <a
                        href={`https://www.openstreetmap.org/directions?to=${d.location!.lat}%2C${d.location!.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-cream-200 px-2.5 py-1.5 text-xs font-medium text-forest-900 hover:bg-cream-100 transition"
                      >
                        <Navigation className="w-3 h-3" />
                        Route
                      </a>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {missingCoordsCount > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900">
          <span>
            <strong>{missingCoordsCount}</strong> listing{missingCoordsCount > 1 ? 's do' : ' does'} not include map coordinates and {missingCoordsCount > 1 ? 'are' : 'is'} shown in List View with manual address text.
          </span>
        </div>
      )}
    </div>
  );
}
