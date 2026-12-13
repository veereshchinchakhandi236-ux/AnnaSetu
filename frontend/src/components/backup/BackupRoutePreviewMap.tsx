import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { api } from '../../services/api';
import { Navigation, Loader2 } from 'lucide-react';

interface PointInfo {
  lat: number;
  lon: number;
  label: string;
  roleLabel: string;
  color: string;
}

interface BackupRoutePreviewMapProps {
  pickup?: { lat: number; lon: number; label: string };
  delivery?: { lat: number; lon: number; label: string };
  provider?: { lat: number; lon: number; label: string; roleLabel: string };
  heightClass?: string;
}

function makePinIcon(color: string, shortText: string) {
  return L.divIcon({
    className: 'custom-backup-pin',
    html: `<div style="background:${color};color:#fff;font-size:10px;font-weight:700;padding:3px 7px;border-radius:999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);white-space:nowrap;">${shortText}</div>`,
    iconSize: [28, 22],
    iconAnchor: [14, 11],
  });
}

const FitMapBounds: React.FC<{ points: [number, number][] }> = ({ points }) => {
  const map = useMap();
  useEffect(() => {
    if (points.length >= 2) {
      map.fitBounds(points, { padding: [30, 30], maxZoom: 13 });
    } else if (points.length === 1) {
      map.setView(points[0], 12);
    }
  }, [map, points]);
  return null;
};

export const BackupRoutePreviewMap: React.FC<BackupRoutePreviewMapProps> = ({
  pickup,
  delivery,
  provider,
  heightClass = 'h-60',
}) => {
  const [pickupToDeliveryCoords, setPickupToDeliveryCoords] = useState<[number, number][]>([]);
  const [providerToPickupCoords, setProviderToPickupCoords] = useState<[number, number][]>([]);
  const [routeMeta, setRouteMeta] = useState<{ distance_km: number; duration_mins: number } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function computeRoutes() {
      if (!pickup || !delivery) return;
      setLoading(true);
      try {
        const resMain = await api.getRoute(pickup.lat, pickup.lon, delivery.lat, delivery.lon);
        if (!active) return;
        const coordsMain: [number, number][] = Array.isArray(resMain?.geometry)
          ? resMain.geometry.map((g: [number, number]) => [g[1], g[0]])
          : [
              [pickup.lat, pickup.lon],
              [delivery.lat, delivery.lon],
            ];
        setPickupToDeliveryCoords(coordsMain);

        let totalDist = Number(resMain?.distance_km || 0);
        let totalMins = Number(resMain?.duration_mins || 0);

        if (provider && Number.isFinite(provider.lat) && Number.isFinite(provider.lon)) {
          const resLeg1 = await api.getRoute(provider.lat, provider.lon, pickup.lat, pickup.lon);
          if (!active) return;
          const coordsLeg1: [number, number][] = Array.isArray(resLeg1?.geometry)
            ? resLeg1.geometry.map((g: [number, number]) => [g[1], g[0]])
            : [
                [provider.lat, provider.lon],
                [pickup.lat, pickup.lon],
              ];
          setProviderToPickupCoords(coordsLeg1);
          totalDist = Number((totalDist + Number(resLeg1?.distance_km || 0)).toFixed(2));
          totalMins = totalMins + Number(resLeg1?.duration_mins || 0);
        } else {
          setProviderToPickupCoords([]);
        }

        setRouteMeta({ distance_km: totalDist, duration_mins: totalMins });
      } catch {
        // Keep clean fallback markers if network route call fails
      } finally {
        if (active) setLoading(false);
      }
    }
    computeRoutes();
    return () => {
      active = false;
    };
  }, [pickup?.lat, pickup?.lon, delivery?.lat, delivery?.lon, provider?.lat, provider?.lon]);

  const points: PointInfo[] = [];
  if (provider && Number.isFinite(provider.lat) && Number.isFinite(provider.lon)) {
    points.push({ ...provider, color: '#D97706' });
  }
  if (pickup && Number.isFinite(pickup.lat) && Number.isFinite(pickup.lon)) {
    points.push({ ...pickup, roleLabel: 'Donor Pickup', color: '#E15A3A' });
  }
  if (delivery && Number.isFinite(delivery.lat) && Number.isFinite(delivery.lon)) {
    points.push({ ...delivery, roleLabel: 'NGO Destination', color: '#108962' });
  }

  if (points.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-surface dark:bg-dark-elevated text-xs text-charcoal/60 dark:text-dark-muted text-center">
        Route coordinates unavailable for map preview.
      </div>
    );
  }

  const allCoords: [number, number][] = points.map((p) => [p.lat, p.lon]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-bold text-primary dark:text-dark-text flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5 text-secondary" />
          <span>OSRM Road Route Preview (Real DB Locations)</span>
        </div>
        {loading ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-charcoal/60 dark:text-dark-muted">
            <Loader2 className="w-3 h-3 animate-spin" /> Calculating OSRM route...
          </span>
        ) : routeMeta ? (
          <span className="px-2.5 py-1 rounded-lg bg-emerald/10 dark:bg-emerald/20 text-emerald-dark dark:text-emerald-300 font-semibold text-[11px]">
            Est. Road Distance: {routeMeta.distance_km} km • Est. Travel Time: ~{routeMeta.duration_mins} mins
          </span>
        ) : null}
      </div>

      <div className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-charcoal/10 dark:border-dark-border z-0 relative`}>
        <MapContainer
          center={allCoords[0]}
          zoom={11}
          scrollWheelZoom={false}
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitMapBounds points={allCoords} />

          {providerToPickupCoords.length > 1 && (
            <Polyline
              positions={providerToPickupCoords}
              pathOptions={{ color: '#D97706', weight: 4, dashArray: '6 6', opacity: 0.85 }}
            />
          )}
          {pickupToDeliveryCoords.length > 1 && (
            <Polyline
              positions={pickupToDeliveryCoords}
              pathOptions={{ color: '#E15A3A', weight: 5, opacity: 0.9 }}
            />
          )}

          {points.map((pt, idx) => (
            <Marker
              key={`${pt.roleLabel}-${idx}`}
              position={[pt.lat, pt.lon]}
              icon={makePinIcon(pt.color, pt.roleLabel)}
            >
              <Popup>
                <div className="text-xs space-y-0.5">
                  <div className="font-bold">{pt.roleLabel}</div>
                  <div>{pt.label}</div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
};
