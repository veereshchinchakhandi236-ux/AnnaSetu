import React from 'react';
import { useMap } from 'react-leaflet';
import {
  LocateFixed,
  RotateCcw,
  MapPin,
  Plus,
  Minus,
  Tag,
  Loader2,
  Satellite,
  Map as MapIcon,
} from 'lucide-react';
import type { MapViewMode } from '../../services/mapService';

interface MapControlsProps {
  defaultCenter: [number, number];
  defaultZoom: number;
  bagalkoteCenter: [number, number];
  bagalkoteZoom: number;
  mapMode: MapViewMode;
  onChangeMapMode: (mode: MapViewMode) => void;
  showLabels?: boolean;
  isLocating?: boolean;
  onToggleLabels?: () => void;
  onLocateUser?: () => void;
  onResetView?: () => void;
  onBagalkoteClick?: () => void;
}

export const MapControls: React.FC<MapControlsProps> = ({
  defaultCenter,
  defaultZoom,
  bagalkoteCenter,
  bagalkoteZoom,
  mapMode,
  onChangeMapMode,
  showLabels = true,
  isLocating = false,
  onToggleLabels,
  onLocateUser,
  onResetView,
  onBagalkoteClick,
}) => {
  const map = useMap();

  const handleZoomIn = () => {
    map.zoomIn();
  };

  const handleZoomOut = () => {
    map.zoomOut();
  };

  const handleReset = () => {
    map.setView(defaultCenter, defaultZoom, { animate: true, duration: 0.8 });
    if (onResetView) onResetView();
  };

  const handleFocusBagalkote = () => {
    map.setView(bagalkoteCenter, bagalkoteZoom, { animate: true, duration: 0.8 });
    if (onBagalkoteClick) onBagalkoteClick();
  };

  return (
    <div className="absolute top-3 right-3 z-[500] flex flex-col items-end gap-2">
      {/* Map Layer Switcher: Satellite View vs Normal Street View */}
      <div
        role="group"
        aria-label="Map layer switcher"
        className="bg-white/95 dark:bg-dark-card/95 backdrop-blur-md rounded-2xl shadow-elevated dark:shadow-dark-elevated border border-gray-200/80 dark:border-dark-border p-1 flex items-center gap-1"
      >
        <button
          type="button"
          onClick={() => onChangeMapMode('satellite')}
          aria-pressed={mapMode === 'satellite'}
          title="Switch to Satellite Imagery View"
          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            mapMode === 'satellite'
              ? 'bg-[#17243A] text-white shadow-xs'
              : 'text-gray-700 dark:text-dark-text hover:bg-gray-100 dark:hover:bg-dark-elevated'
          }`}
        >
          <Satellite className="w-3.5 h-3.5" />
          <span>Satellite View</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeMapMode('street')}
          aria-pressed={mapMode === 'street'}
          title="Switch to Normal Street View"
          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            mapMode === 'street'
              ? 'bg-[#F47745] text-white shadow-xs'
              : 'text-gray-700 dark:text-dark-text hover:bg-gray-100 dark:hover:bg-dark-elevated'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>Street View</span>
        </button>
      </div>

      {/* Zoom In & Zoom Out */}
      <div className="bg-white/95 dark:bg-dark-card/95 backdrop-blur-md rounded-2xl shadow-elevated dark:shadow-dark-elevated border border-gray-200/80 dark:border-dark-border p-1 flex flex-col">
        <button
          type="button"
          onClick={handleZoomIn}
          title="Zoom In"
          aria-label="Zoom In"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-primary dark:text-dark-text hover:bg-surface dark:hover:bg-dark-elevated transition-colors"
        >
          <Plus className="w-4 h-4" />
        </button>
        <div className="w-full h-px bg-gray-100 dark:bg-dark-border" />
        <button
          type="button"
          onClick={handleZoomOut}
          title="Zoom Out"
          aria-label="Zoom Out"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-primary dark:text-dark-text hover:bg-surface dark:hover:bg-dark-elevated transition-colors"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>

      {/* Floating Locate Me / Current Browser Geolocation */}
      {onLocateUser && (
        <button
          type="button"
          onClick={onLocateUser}
          disabled={isLocating}
          aria-label="Locate Me"
          title="Locate Me — Center map on your current GPS location"
          className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-70 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">
            {isLocating ? 'Locating...' : 'Locate Me'}
          </span>
        </button>
      )}

      {/* Toggle District Name Labels */}
      {onToggleLabels && (
        <button
          type="button"
          onClick={onToggleLabels}
          title="Toggle district names on map"
          className={`px-3 py-2 rounded-xl font-bold text-xs shadow-md border transition-all flex items-center gap-1.5 backdrop-blur-md ${
            showLabels
              ? 'bg-primary text-white border-primary'
              : 'bg-white/95 dark:bg-dark-card/95 text-primary dark:text-dark-text border-gray-200/80 dark:border-dark-border'
          }`}
        >
          <Tag className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Labels</span>
        </button>
      )}

      {/* Reset to Karnataka Overview */}
      <button
        type="button"
        onClick={handleReset}
        title="Reset View to Karnataka State"
        className="px-3 py-2 rounded-xl bg-white/95 dark:bg-dark-card/95 backdrop-blur-md text-primary dark:text-dark-text font-bold text-xs shadow-md border border-gray-200/80 dark:border-dark-border hover:bg-surface dark:hover:bg-dark-elevated transition-all flex items-center gap-1.5"
      >
        <RotateCcw className="w-3.5 h-3.5 text-secondary" />
        <span className="hidden sm:inline">Karnataka</span>
      </button>

      {/* Focus on Bagalkote Hub */}
      <button
        type="button"
        onClick={handleFocusBagalkote}
        title="Focus on Bagalkote District"
        className="px-3 py-2 rounded-xl bg-secondary text-white font-bold text-xs shadow-coral hover:bg-secondary-dark transition-all flex items-center gap-1.5"
      >
        <MapPin className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Bagalkote</span>
      </button>
    </div>
  );
};
