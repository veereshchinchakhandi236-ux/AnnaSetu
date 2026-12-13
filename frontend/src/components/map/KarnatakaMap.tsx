import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  MapContainer,
  Polyline,
  GeoJSON as LeafletGeoJSON,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { AlertTriangle } from 'lucide-react';
import {
  fetchKarnatakaDistrictsGeoJSON,
  fetchKarnatakaStateGeoJSON,
  KarnatakaDistrictCollection,
  KarnatakaDistrictFeature,
  MapMarkerData,
  MapViewMode,
  UserGeolocation,
} from '../../services/mapService';
import { SatelliteLayer } from './SatelliteLayer';
import { DistrictBoundaries } from './DistrictBoundaries';
import { DistrictLabels } from './DistrictLabels';
import { LocationMarkers } from './LocationMarkers';
import { MapControls } from './MapControls';
import { MapLegend } from './MapLegend';
import { NavigationRoutingLayer } from './NavigationRoutingLayer';
import { ManeuverIcon } from './NavigationPanel';
import {
  ActiveNavigationProgress,
  ComputedNavRoute,
  formatNavDistance,
  NavigationPoint,
} from '../../services/navigationService';

export type { MapMarkerData };

interface KarnatakaMapProps {
  markers: MapMarkerData[];
  selectedMarkerId?: string | null;
  onSelectMarker?: (marker: MapMarkerData) => void;
  onViewProfile?: (marker: MapMarkerData) => void;
  center?: [number, number];
  zoom?: number;
  routeGeometry?: [number, number][];
  routeSummary?: string;
  onResetView?: () => void;
  onBagalkoteClick?: () => void;
  height?: string;
  // Enhanced 31-district & geolocation props
  districts?: KarnatakaDistrictCollection | null;
  selectedDistrict?: KarnatakaDistrictFeature | null;
  onSelectDistrict?: (district: KarnatakaDistrictFeature) => void;
  userLocation?: UserGeolocation | null;
  isLocatingUser?: boolean;
  onLocateUser?: () => void;
  showDistrictBoundaries?: boolean;
  showLegend?: boolean;
  defaultMapMode?: MapViewMode;
  // Google Maps-style Navigation Props
  navigationOrigin?: NavigationPoint | null;
  navigationDestination?: NavigationPoint | null;
  selectedRouteIndex?: number;
  rerouteKey?: number;
  isNavigating?: boolean;
  navProgress?: ActiveNavigationProgress | null;
  onSelectRouteIndex?: (idx: number) => void;
  onRoutesComputed?: (routes: ComputedNavRoute[]) => void;
  onRoutingError?: (error: string | null) => void;
  onRoutingLoading?: (loading: boolean) => void;
  onGetDirections?: (marker: MapMarkerData) => void;
  pickDestinationMode?: boolean;
  onPickDestination?: (latitude: number, longitude: number) => void;
}

// Initial center coordinates covering Karnataka's 31 districts
export const DEFAULT_KARNATAKA_CENTER: [number, number] = [15.15, 76.25];
export const DEFAULT_KARNATAKA_ZOOM = 7;
export const BAGALKOTE_CENTER: [number, number] = [16.1817, 75.6958];
export const BAGALKOTE_ZOOM = 10.5;

const MapViewportController: React.FC<{
  center: [number, number];
  zoom: number;
  selectedDistrict?: KarnatakaDistrictFeature | null;
  routeGeometry?: [number, number][];
}> = ({ center, zoom, selectedDistrict, routeGeometry }) => {
  const map = useMap();
  const prevCenterRef = useRef<string>('');
  const prevDistrictRef = useRef<string>('');
  const prevRouteRef = useRef<string>('');

  // Keep Leaflet layout sized accurately on container resizes
  useEffect(() => {
    const container = map.getContainer();
    const timer1 = setTimeout(() => map.invalidateSize(), 100);
    const timer2 = setTimeout(() => map.invalidateSize(), 450);

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      observer.disconnect();
    };
  }, [map]);

  // Fit bounds when a district polygon or dropdown selection changes
  useEffect(() => {
    const distKey = selectedDistrict?.properties.code || '';
    if (distKey && prevDistrictRef.current !== distKey) {
      prevDistrictRef.current = distKey;
      try {
        const bounds = L.geoJSON(selectedDistrict as any).getBounds();
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [36, 36], maxZoom: 10, animate: true });
          return;
        }
      } catch {
        // Fallback to center/zoom below
      }
    } else if (!distKey) {
      prevDistrictRef.current = '';
    }
  }, [map, selectedDistrict]);

  // Animate view when explicit center or zoom props change (taluk, reset, geolocation, marker)
  useEffect(() => {
    const key = `${center[0].toFixed(4)},${center[1].toFixed(4)},${zoom}`;
    if (prevCenterRef.current !== key) {
      prevCenterRef.current = key;
      map.setView(center, zoom, { animate: true, duration: 0.8 });
    }
  }, [map, center, zoom]);

  // Fit bounds when an OSRM transit route polyline is supplied
  useEffect(() => {
    if (!routeGeometry || routeGeometry.length === 0) {
      prevRouteRef.current = '';
      return;
    }
    const routeKey = `${routeGeometry.length}-${routeGeometry[0]?.join(',')}-${routeGeometry[routeGeometry.length - 1]?.join(',')}`;
    if (prevRouteRef.current !== routeKey) {
      prevRouteRef.current = routeKey;
      const bounds = L.latLngBounds(routeGeometry);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [45, 45], animate: true });
      }
    }
  }, [map, routeGeometry]);

  return null;
};

const MapClickDestinationPicker: React.FC<{
  enabled: boolean;
  onPick: (lat: number, lng: number) => void;
}> = ({ enabled, onPick }) => {
  useMapEvents({
    click(e) {
      if (enabled) {
        onPick(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
};

export const KarnatakaMap: React.FC<KarnatakaMapProps> = ({
  markers,
  selectedMarkerId,
  onSelectMarker,
  onViewProfile,
  center = DEFAULT_KARNATAKA_CENTER,
  zoom = DEFAULT_KARNATAKA_ZOOM,
  routeGeometry,
  routeSummary,
  onResetView,
  onBagalkoteClick,
  height,
  districts,
  selectedDistrict = null,
  onSelectDistrict,
  userLocation = null,
  isLocatingUser = false,
  onLocateUser,
  showDistrictBoundaries = true,
  showLegend,
  defaultMapMode = 'satellite',
  navigationOrigin = null,
  navigationDestination = null,
  selectedRouteIndex = 0,
  rerouteKey = 0,
  isNavigating = false,
  navProgress = null,
  onSelectRouteIndex,
  onRoutesComputed,
  onRoutingError,
  onRoutingLoading,
  onGetDirections,
  pickDestinationMode = false,
  onPickDestination,
}) => {
  const effectiveShowLegend = showLegend !== undefined ? showLegend : !height;

  const [mapMode, setMapMode] = useState<MapViewMode>(defaultMapMode);
  const [tileError, setTileError] = useState<string | null>(null);
  const [internalDistricts, setInternalDistricts] = useState<KarnatakaDistrictCollection | null>(null);
  const [stateBoundary, setStateBoundary] = useState<any>(null);
  const [internalSelectedDistrict, setInternalSelectedDistrict] =
    useState<KarnatakaDistrictFeature | null>(null);
  const [showLabels, setShowLabels] = useState<boolean>(true);

  const handleTileError = useCallback((message: string | null) => {
    setTileError(message);
  }, []);

  // Load authentic 31-district GeoJSON automatically if not provided by parent
  useEffect(() => {
    if (districts !== undefined) return;
    let active = true;
    fetchKarnatakaDistrictsGeoJSON()
      .then((collection) => {
        if (active) setInternalDistricts(collection);
      })
      .catch((err) => {
        console.warn('Could not load Karnataka districts GeoJSON:', err);
      });
    return () => {
      active = false;
    };
  }, [districts]);

  // Load authentic Karnataka state boundary outline if available
  useEffect(() => {
    let active = true;
    fetchKarnatakaStateGeoJSON()
      .then((geo) => {
        if (active && geo) setStateBoundary(geo);
      })
      .catch(() => {
        // District outer boundaries still cover the full state cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  const activeDistricts = districts !== undefined ? districts : internalDistricts;
  const activeSelectedDistrict =
    onSelectDistrict !== undefined ? selectedDistrict : internalSelectedDistrict;

  const handleSelectDistrict = (district: KarnatakaDistrictFeature) => {
    if (onSelectDistrict) {
      onSelectDistrict(district);
    } else {
      setInternalSelectedDistrict(district);
    }
  };

  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-charcoal/10 dark:border-dark-border shadow-elevated dark:shadow-dark-elevated bg-slate-100 dark:bg-dark-card transition-colors">
      {/* Floating Live Turn-by-Turn HUD Banner */}
      {isNavigating && navProgress && (
        <div className="absolute top-3 left-3 z-[510] max-w-[calc(100%-210px)] sm:max-w-sm bg-[#0F766E]/95 text-white px-3.5 py-2.5 rounded-2xl shadow-elevated backdrop-blur-md border border-white/15 flex items-center gap-3 animate-in fade-in">
          <div className="p-2 rounded-xl bg-white/15 shrink-0">
            <ManeuverIcon
              type={navProgress.nextStep?.type || navProgress.currentStep?.type}
              modifier={navProgress.nextStep?.modifier || navProgress.currentStep?.modifier}
              className="w-5 h-5"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-teal-100">
              {navProgress.arrived
                ? 'Destination Reached'
                : `${formatNavDistance(navProgress.distanceToNextTurnMeters)} • ${navProgress.remainingDistanceKm} km left`}
            </div>
            <p className="text-xs font-extrabold truncate">
              {navProgress.arrived
                ? `Arrived at ${navigationDestination?.name || 'Destination'}`
                : navProgress.nextStep?.text || navProgress.currentStep?.text || 'Follow highlighted route'}
            </p>
          </div>
        </div>
      )}

      {/* Route Summary Banner */}
      {routeSummary && !isNavigating && (
        <div className="absolute top-3 left-3 z-[500] max-w-[calc(100%-210px)] bg-primary/95 dark:bg-dark-card/95 text-white px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-elevated dark:shadow-dark-elevated backdrop-blur-md flex items-center gap-2 border border-white/10 dark:border-dark-border animate-in fade-in">
          <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse shrink-0" />
          <span className="truncate">OSRM Route: {routeSummary}</span>
        </div>
      )}

      {/* Selected District Pill on Map Canvas */}
      {activeSelectedDistrict && !routeSummary && (
        <div className="absolute top-3 left-3 z-[500] bg-white/95 dark:bg-dark-card/95 text-primary dark:text-dark-text px-3.5 py-2 rounded-2xl text-xs font-bold shadow-elevated border border-secondary/40 backdrop-blur-md flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
          <span>{activeSelectedDistrict.properties.name} District</span>
          <span className="text-[10px] font-mono text-gray-500 dark:text-dark-muted hidden sm:inline">
            ({activeSelectedDistrict.properties.center[0].toFixed(2)}°N,{' '}
            {activeSelectedDistrict.properties.center[1].toFixed(2)}°E)
          </span>
        </div>
      )}

      {/* Tile Loading Error Banner */}
      {tileError && (
        <div
          role="alert"
          className="absolute top-14 left-3 z-[500] max-w-md bg-amber-50/95 dark:bg-amber-950/90 text-amber-900 dark:text-amber-100 px-3.5 py-2 rounded-xl text-xs font-medium shadow-md border border-amber-300 dark:border-amber-700 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>{tileError}</span>
        </div>
      )}

      {/* Pick Destination Helper Banner */}
      {pickDestinationMode && (
        <div className="absolute top-3 left-3 z-[520] bg-blue-600 text-white px-3.5 py-2 rounded-2xl text-xs font-bold shadow-elevated flex items-center gap-2 animate-pulse">
          <span>Tap anywhere on the map to set your destination &amp; calculate GPS route</span>
        </div>
      )}

      {/* Responsive React-Leaflet Map Container */}
      <div
        style={height ? { height } : undefined}
        className={`${
          height ? 'w-full relative z-10' : 'w-full h-[420px] md:h-[520px] lg:h-[620px] min-h-[400px] relative z-10'
        } ${pickDestinationMode ? 'cursor-crosshair' : ''}`}
      >
        <MapContainer
          center={center}
          zoom={zoom}
          zoomControl={false}
          scrollWheelZoom={true}
          className="w-full h-full z-10"
        >
          {/* Esri World Imagery Satellite View (default) / OpenStreetMap Street View */}
          <SatelliteLayer mapMode={mapMode} onTileError={handleTileError} />

          <MapViewportController
            center={center}
            zoom={zoom}
            selectedDistrict={activeSelectedDistrict}
            routeGeometry={routeGeometry}
          />

          {onPickDestination && (
            <MapClickDestinationPicker enabled={pickDestinationMode} onPick={onPickDestination} />
          )}

          {/* Authentic Karnataka State Outer Boundary */}
          {stateBoundary && (
            <LeafletGeoJSON
              key={`ka-state-outline-${mapMode}`}
              data={stateBoundary}
              interactive={false}
              style={{
                color: mapMode === 'satellite' ? '#FBBF24' : '#17243A',
                weight: 2.5,
                opacity: 0.9,
                fillOpacity: 0,
              }}
            />
          )}

          {/* Interactive 31 Karnataka District Boundaries */}
          {showDistrictBoundaries && (
            <DistrictBoundaries
              districts={activeDistricts}
              selectedDistrict={activeSelectedDistrict}
              mapMode={mapMode}
              onSelectDistrict={handleSelectDistrict}
            />
          )}

          {/* 31 Karnataka District Name Labels */}
          {showDistrictBoundaries && (
            <DistrictLabels
              districts={activeDistricts}
              selectedDistrict={activeSelectedDistrict}
              visible={showLabels}
              mapMode={mapMode}
            />
          )}

          {/* OSRM Route Polyline (legacy prop) */}
          {!navigationOrigin && routeGeometry && routeGeometry.length > 0 && (
            <Polyline
              positions={routeGeometry}
              pathOptions={{
                color: '#F47745',
                weight: 5,
                opacity: 0.95,
                lineJoin: 'round',
              }}
            />
          )}

          {/* Leaflet Routing Machine + OSRM Turn-by-Turn Navigation Layer */}
          {navigationOrigin && navigationDestination && onRoutesComputed && onRoutingError && onRoutingLoading && (
            <NavigationRoutingLayer
              origin={navigationOrigin}
              destination={navigationDestination}
              selectedRouteIndex={selectedRouteIndex}
              rerouteKey={rerouteKey}
              isNavigating={isNavigating}
              onSelectRouteIndex={onSelectRouteIndex}
              onRoutesComputed={onRoutesComputed}
              onRoutingError={onRoutingError}
              onRoutingLoading={onRoutingLoading}
            />
          )}

          {/* Interactive Database Location Markers + User Location */}
          <LocationMarkers
            markers={markers}
            selectedMarkerId={selectedMarkerId}
            userLocation={userLocation}
            isNavigating={isNavigating}
            onSelectMarker={onSelectMarker}
            onViewProfile={onViewProfile}
            onGetDirections={onGetDirections}
          />

          {/* Floating Controls & Satellite/Street Switcher */}
          <MapControls
            defaultCenter={DEFAULT_KARNATAKA_CENTER}
            defaultZoom={DEFAULT_KARNATAKA_ZOOM}
            bagalkoteCenter={BAGALKOTE_CENTER}
            bagalkoteZoom={BAGALKOTE_ZOOM}
            mapMode={mapMode}
            onChangeMapMode={setMapMode}
            showLabels={showLabels}
            isLocating={isLocatingUser}
            onToggleLabels={() => setShowLabels((prev) => !prev)}
            onLocateUser={onLocateUser}
            onResetView={onResetView}
            onBagalkoteClick={onBagalkoteClick}
          />
        </MapContainer>

        {/* Legend Overlay */}
        {effectiveShowLegend && (
          <MapLegend
            hasUserLocation={Boolean(userLocation)}
            showDistricts={showDistrictBoundaries}
            mapMode={mapMode}
          />
        )}
      </div>
    </div>
  );
};
