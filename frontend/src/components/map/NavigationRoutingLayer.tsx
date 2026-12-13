import React, { useEffect, useRef, useState } from 'react';
import { Marker, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-routing-machine';
import 'leaflet-routing-machine/dist/leaflet-routing-machine.css';
import {
  ComputedNavRoute,
  formatLrmInstructionText,
  NavigationPoint,
  RouteStepInstruction,
} from '../../services/navigationService';

interface NavigationRoutingLayerProps {
  origin: NavigationPoint | null;
  destination: NavigationPoint | null;
  selectedRouteIndex: number;
  rerouteKey?: number;
  isNavigating?: boolean;
  onSelectRouteIndex?: (idx: number) => void;
  onRoutesComputed: (routes: ComputedNavRoute[]) => void;
  onRoutingError: (error: string | null) => void;
  onRoutingLoading: (loading: boolean) => void;
}

function createPinIcon(label: string, bgColor: string): L.DivIcon {
  return L.divIcon({
    className: 'annasetu-nav-pin',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
        <div style="
          width:30px;height:30px;border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          background:${bgColor};border:2.5px solid #ffffff;
          box-shadow:0 4px 12px rgba(0,0,0,0.45);
          display:flex;align-items:center;justify-content:center;
        ">
          <span style="transform:rotate(45deg);color:#ffffff;font-weight:800;font-size:12px;">${label}</span>
        </div>
      </div>
    `,
    iconSize: [30, 36],
    iconAnchor: [15, 34],
    popupAnchor: [0, -30],
  });
}

const ORIGIN_ICON = createPinIcon('A', '#16A34A');
const DEST_ICON = createPinIcon('B', '#DC2626');

export const NavigationRoutingLayer: React.FC<NavigationRoutingLayerProps> = ({
  origin,
  destination,
  selectedRouteIndex,
  rerouteKey = 0,
  isNavigating = false,
  onSelectRouteIndex,
  onRoutesComputed,
  onRoutingError,
  onRoutingLoading,
}) => {
  const map = useMap();
  const [computedRoutes, setComputedRoutes] = useState<ComputedNavRoute[]>([]);
  const controlRef = useRef<any>(null);
  const lastFittedKeyRef = useRef<string>('');
  const mountedRef = useRef<boolean>(true);

  const callbacksRef = useRef({
    onRoutesComputed,
    onRoutingError,
    onRoutingLoading,
  });
  callbacksRef.current = { onRoutesComputed, onRoutingError, onRoutingLoading };

  const originCoordKey = origin ? `${origin.latitude.toFixed(5)},${origin.longitude.toFixed(5)}` : '';
  const destCoordKey = destination
    ? `${destination.latitude.toFixed(5)},${destination.longitude.toFixed(5)}`
    : '';

  const destKeyRef = useRef<string>(destCoordKey);
  const rerouteKeyRef = useRef<number>(rerouteKey);
  destKeyRef.current = destCoordKey;
  rerouteKeyRef.current = rerouteKey;

  // Mount persistent Leaflet Routing Machine control once cleanly
  useEffect(() => {
    mountedRef.current = true;
    const routingNS = (L as any).Routing;
    if (!routingNS || typeof routingNS.control !== 'function') {
      callbacksRef.current.onRoutingError('Leaflet Routing Machine engine failed to initialize.');
      return;
    }

    const osrmRouter = routingNS.osrmv1({
      serviceUrl: 'https://router.project-osrm.org/route/v1',
      profile: 'driving',
      timeout: 12000,
    });

    const ctrl = routingNS.control({
      waypoints: [],
      router: osrmRouter,
      routeWhileDragging: false,
      addWaypoints: false,
      draggableWaypoints: false,
      fitSelectedRoutes: false,
      showAlternatives: true,
      show: false,
      collapsible: false,
      createMarker: () => null,
      lineOptions: {
        styles: [{ color: 'transparent', opacity: 0, weight: 0 }],
        extendToWaypoints: false,
        missingRouteTolerance: 10,
      },
      altLineOptions: {
        styles: [{ color: 'transparent', opacity: 0, weight: 0 }],
        extendToWaypoints: false,
        missingRouteTolerance: 10,
      },
    });

    ctrl.on('routesfound', (evt: any) => {
      if (!mountedRef.current) return;
      const rawRoutes: any[] = Array.isArray(evt?.routes) ? evt.routes : [];
      if (rawRoutes.length === 0) {
        callbacksRef.current.onRoutingLoading(false);
        callbacksRef.current.onRoutingError('No drivable road route was found by OSRM between these locations.');
        setComputedRoutes([]);
        callbacksRef.current.onRoutesComputed([]);
        return;
      }

      const parsed: ComputedNavRoute[] = rawRoutes.map((r, idx) => {
        const coords: [number, number][] = (r.coordinates || []).map((c: any) => [
          Number(c.lat ?? c[0]),
          Number(c.lng ?? c[1]),
        ]);

        const fallbackCoord: [number, number] = coords[0] || [16.1817, 75.6958];
        const rawInstr: any[] = Array.isArray(r.instructions) ? r.instructions : [];
        const steps: RouteStepInstruction[] = rawInstr.map((inst, sIdx) => {
          const coordIdx =
            typeof inst.index === 'number'
              ? Math.min(coords.length - 1, Math.max(0, inst.index))
              : 0;
          return {
            index: sIdx,
            text: formatLrmInstructionText(inst),
            road: inst.road || '',
            distanceMeters: Math.round(Number(inst.distance) || 0),
            timeSeconds: Math.round(Number(inst.time) || 0),
            type: inst.type || 'Straight',
            modifier: inst.modifier,
            coordinate: coords[coordIdx] || fallbackCoord,
          };
        });

        const totalMeters = Number(r.summary?.totalDistance) || 0;
        const totalSecs = Number(r.summary?.totalTime) || 0;
        const distKm = Math.round((totalMeters / 1000) * 10) / 10;
        const durMins = Math.max(1, Math.round(totalSecs / 60));

        return {
          routeIndex: idx,
          name: r.name || (idx === 0 ? 'Fastest Driving Route' : `Alternative Route ${idx}`),
          summary: `${distKm} km • ${durMins} min`,
          totalDistanceMeters: totalMeters,
          totalDistanceKm: distKm,
          totalDurationSeconds: totalSecs,
          totalDurationMins: durMins,
          coordinates: coords,
          steps,
          isAlternative: idx > 0,
        };
      });

      setComputedRoutes(parsed);
      callbacksRef.current.onRoutesComputed(parsed);
      callbacksRef.current.onRoutingError(null);
      callbacksRef.current.onRoutingLoading(false);

      const fitKey = `${destKeyRef.current}-${rerouteKeyRef.current}`;
      if (parsed[0]?.coordinates.length > 0 && lastFittedKeyRef.current !== fitKey) {
        lastFittedKeyRef.current = fitKey;
        const bounds = L.latLngBounds(parsed[0].coordinates);
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [54, 54], maxZoom: 16, animate: true });
        }
      }
    });

    ctrl.on('routingerror', () => {
      if (!mountedRef.current) return;
      setComputedRoutes([]);
      callbacksRef.current.onRoutesComputed([]);
      callbacksRef.current.onRoutingLoading(false);
      callbacksRef.current.onRoutingError(
        'OSRM routing service could not calculate a road route right now. Check network connectivity and try again.'
      );
    });

    ctrl.addTo(map);
    controlRef.current = ctrl;

    try {
      const container = ctrl.getContainer?.();
      if (container) container.style.display = 'none';
    } catch {}

    return () => {
      mountedRef.current = false;
      if (controlRef.current) {
        // Prevent delayed async OSRM XHR responses from calling _clearLines on an unmounted null _map
        controlRef.current._clearLines = () => {};
        controlRef.current._updateLines = () => {};
        controlRef.current._routeDone = () => {};
        try {
          controlRef.current.off?.('routesfound');
          controlRef.current.off?.('routingerror');
          map.removeControl(controlRef.current);
        } catch {}
        controlRef.current = null;
      }
    };
  }, [map]);

  // Update waypoints on the persistent LRM control without tearing it down
  const queryTriggerKey = isNavigating
    ? `${destCoordKey}:reroute:${rerouteKey}`
    : `${originCoordKey}->${destCoordKey}`;

  useEffect(() => {
    const ctrl = controlRef.current;
    if (!ctrl) return;

    if (!origin || !destination) {
      setComputedRoutes([]);
      callbacksRef.current.onRoutesComputed([]);
      callbacksRef.current.onRoutingError(null);
      callbacksRef.current.onRoutingLoading(false);
      try {
        ctrl.setWaypoints([]);
      } catch {}
      return;
    }

    callbacksRef.current.onRoutingLoading(true);
    callbacksRef.current.onRoutingError(null);
    ctrl.setWaypoints([
      L.latLng(origin.latitude, origin.longitude),
      L.latLng(destination.latitude, destination.longitude),
    ]);
  }, [queryTriggerKey]);

  const activeRoute = computedRoutes[selectedRouteIndex] || computedRoutes[0];

  return (
    <>
      {computedRoutes.map((route, idx) => {
        if (idx === selectedRouteIndex || route.coordinates.length < 2) return null;
        return (
          <Polyline
            key={`alt-route-${idx}`}
            positions={route.coordinates}
            pathOptions={{
              color: '#64748B',
              weight: 5,
              opacity: 0.65,
              dashArray: '8, 8',
            }}
            eventHandlers={{
              click: () => {
                if (onSelectRouteIndex) onSelectRouteIndex(idx);
              },
            }}
          />
        );
      })}

      {activeRoute && activeRoute.coordinates.length >= 2 && (
        <>
          <Polyline
            positions={activeRoute.coordinates}
            pathOptions={{
              color: '#17243A',
              weight: 10,
              opacity: 0.4,
              lineCap: 'round',
              lineJoin: 'round',
            }}
          />
          <Polyline
            positions={activeRoute.coordinates}
            pathOptions={{
              color: '#2563EB',
              weight: 6,
              opacity: 0.96,
              lineCap: 'round',
              lineJoin: 'round',
            }}
          />
        </>
      )}

      {origin && !isNavigating && (
        <Marker position={[origin.latitude, origin.longitude]} icon={ORIGIN_ICON} zIndexOffset={850}>
          <Popup>
            <div className="text-xs space-y-1">
              <span className="inline-block px-2 py-0.5 rounded bg-emerald-600 text-white font-bold text-[10px]">
                START POINT
              </span>
              <p className="font-bold text-[#17243A]">{origin.name}</p>
              {origin.address && <p className="text-gray-600">{origin.address}</p>}
            </div>
          </Popup>
        </Marker>
      )}

      {destination && (
        <Marker position={[destination.latitude, destination.longitude]} icon={DEST_ICON} zIndexOffset={950}>
          <Popup>
            <div className="text-xs space-y-1">
              <span className="inline-block px-2 py-0.5 rounded bg-red-600 text-white font-bold text-[10px]">
                DESTINATION
              </span>
              <p className="font-bold text-[#17243A]">{destination.name}</p>
              {destination.address && <p className="text-gray-600">{destination.address}</p>}
            </div>
          </Popup>
        </Marker>
      )}
    </>
  );
};
