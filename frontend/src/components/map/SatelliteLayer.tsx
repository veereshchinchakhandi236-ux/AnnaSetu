import React, { useEffect, useRef } from 'react';
import { TileLayer } from 'react-leaflet';
import type { MapViewMode } from '../../services/mapService';

interface SatelliteLayerProps {
  mapMode: MapViewMode;
  onTileError?: (message: string | null) => void;
}

export const ESRI_SATELLITE_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

export const ESRI_SATELLITE_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community';

export const OSM_STREET_TILE_URL =
  'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

export const OSM_STREET_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const SatelliteLayer: React.FC<SatelliteLayerProps> = ({
  mapMode,
  onTileError,
}) => {
  const errorCountRef = useRef(0);
  const loadCountRef = useRef(0);

  useEffect(() => {
    errorCountRef.current = 0;
    loadCountRef.current = 0;
    onTileError?.(null);
  }, [mapMode, onTileError]);

  const isSatellite = mapMode === 'satellite';
  const tileUrl = isSatellite ? ESRI_SATELLITE_TILE_URL : OSM_STREET_TILE_URL;
  const attribution = isSatellite
    ? ESRI_SATELLITE_ATTRIBUTION
    : OSM_STREET_ATTRIBUTION;

  return (
    <TileLayer
      key={`annasetu-basemap-${mapMode}`}
      url={tileUrl}
      attribution={attribution}
      maxZoom={19}
      minZoom={5}
      eventHandlers={{
        tileload: () => {
          loadCountRef.current += 1;
          if (errorCountRef.current > 0) {
            errorCountRef.current = 0;
            onTileError?.(null);
          }
        },
        tileerror: () => {
          errorCountRef.current += 1;
          if (errorCountRef.current >= 4 && loadCountRef.current === 0) {
            onTileError?.(
              isSatellite
                ? 'Satellite imagery tiles could not be loaded cleanly. Check your network connection or switch to Street View.'
                : 'Street map tiles could not be loaded cleanly. Check your network connection or switch to Satellite View.'
            );
          }
        },
      }}
    />
  );
};
