import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Layers } from 'lucide-react';
import {
  LOCATION_CATEGORY_META,
  LocationCategory,
  MapViewMode,
} from '../../services/mapService';

interface MapLegendProps {
  hasUserLocation?: boolean;
  showDistricts?: boolean;
  mapMode?: MapViewMode;
}

const ORDERED_CATEGORIES: LocationCategory[] = [
  'restaurant',
  'hotel',
  'ngo',
  'donation_centre',
  'volunteer',
  'collection_centre',
];

export const MapLegend: React.FC<MapLegendProps> = ({
  hasUserLocation = false,
  showDistricts = true,
  mapMode = 'satellite',
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="absolute bottom-3 left-3 z-[500] bg-white/95 dark:bg-dark-card/95 backdrop-blur-md rounded-2xl text-xs shadow-elevated dark:shadow-dark-elevated border border-gray-200/90 dark:border-dark-border max-w-[calc(100%-24px)] sm:max-w-lg transition-all">
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
      >
        <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal/70 dark:text-dark-muted flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-secondary" />
          <span>
            Map Legend • {mapMode === 'satellite' ? 'Esri Satellite' : 'Street View'} (31 Districts)
          </span>
        </span>
        {collapsed ? (
          <ChevronUp className="w-3.5 h-3.5 text-charcoal/60 dark:text-dark-muted" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-charcoal/60 dark:text-dark-muted" />
        )}
      </button>

      {!collapsed && (
        <div className="px-3.5 pb-3 pt-1 border-t border-gray-100 dark:border-dark-border space-y-2">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            {ORDERED_CATEGORIES.map((cat) => {
              const meta = LOCATION_CATEGORY_META[cat];
              return (
                <div
                  key={cat}
                  className="flex items-center gap-1.5 font-semibold text-[11px] text-charcoal dark:text-dark-text"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white shadow-xs inline-block shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span>{meta.pluralLabel}</span>
                </div>
              );
            })}

            {hasUserLocation && (
              <div className="flex items-center gap-1.5 font-semibold text-[11px] text-sky-700 dark:text-sky-400">
                <span className="w-3 h-3 rounded-full bg-sky-600 border border-white shadow-xs inline-block shrink-0" />
                <span>Your Location</span>
              </div>
            )}
          </div>

          {showDistricts && (
            <div className="pt-1.5 border-t border-gray-100 dark:border-dark-border flex flex-wrap items-center gap-2.5 text-[10px] text-charcoal/70 dark:text-dark-muted">
              <span className="font-bold uppercase tracking-wider">Boundaries:</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-transparent border-2 border-[#3B82F6] inline-block" />
                Surveyed 31 District Outlines
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#F47745]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F47745]/35 border-2 border-[#F47745] inline-block" />
                Selected / Bagalkote Hub
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
