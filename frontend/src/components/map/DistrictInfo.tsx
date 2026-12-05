import React from 'react';
import {
  MapPin,
  Compass,
  RotateCcw,
  Building2,
  Utensils,
  Truck,
  Package,
  Layers,
} from 'lucide-react';
import {
  KarnatakaDistrictFeature,
  LOCATION_CATEGORY_META,
  MapMarkerData,
  markerMatchesDistrict,
} from '../../services/mapService';

interface DistrictInfoProps {
  district: KarnatakaDistrictFeature | null;
  markers: MapMarkerData[];
  totalDistrictsCount: number;
  onResetDistrict: () => void;
  onLocateMarker?: (marker: MapMarkerData) => void;
}

export const DistrictInfo: React.FC<DistrictInfoProps> = ({
  district,
  markers,
  totalDistrictsCount,
  onResetDistrict,
  onLocateMarker,
}) => {
  if (!district) {
    return (
      <div className="bg-white dark:bg-dark-card rounded-2xl shadow-sm border border-[#17243A]/10 dark:border-dark-border p-5 transition-colors">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-secondary/10 dark:bg-secondary/20 text-secondary flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#17243A] dark:text-dark-text">
              Selected District Information
            </h3>
            <p className="text-xs text-gray-600 dark:text-dark-muted leading-relaxed">
              All <strong>{totalDistrictsCount} Karnataka districts</strong> are interactive on the
              satellite map. Click any district boundary or pick a district from the search bar
              above to inspect its headquarters, coordinates, available food donations, and
              registered restaurants &amp; NGOs.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { name, code, division, headquarters, center, taluks, description } = district.properties;
  const districtMarkers = markers.filter((m) => markerMatchesDistrict(m, name));

  const ngoMarkers = districtMarkers.filter((m) => m.type === 'ngo');
  const restaurantHotelMarkers = districtMarkers.filter((m) => m.type === 'donor');
  const volunteerMarkers = districtMarkers.filter((m) => m.type === 'volunteer');
  const donationMarkers = districtMarkers.filter((m) => m.type === 'donation');

  const totalAvailableFoodKg = donationMarkers.reduce((sum, d) => sum + (d.quantity_kg || 0), 0);
  const totalAvailableMeals = donationMarkers.reduce((sum, d) => sum + (d.meals_count || 0), 0);

  return (
    <div className="bg-white dark:bg-dark-card rounded-2xl shadow-sm border-2 border-secondary/50 p-5 space-y-4 transition-colors animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-gray-100 dark:border-dark-border pb-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-secondary text-white">
              {code}
            </span>
            <span className="text-[11px] font-semibold text-gray-500 dark:text-dark-muted">
              {division} Division
            </span>
          </div>
          <h3 className="text-lg font-extrabold text-[#17243A] dark:text-dark-text font-serif">
            {name} District
          </h3>
          <p className="text-xs text-gray-600 dark:text-dark-muted mt-0.5">{description}</p>
        </div>

        <button
          type="button"
          onClick={onResetDistrict}
          className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-dark-elevated hover:bg-gray-200 dark:hover:bg-dark-surface text-charcoal dark:text-dark-text text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Selection</span>
        </button>
      </div>

      {/* Lat/Lon & Headquarters Metadata */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="p-2.5 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-100 dark:border-dark-border">
          <span className="text-[10px] text-gray-500 dark:text-dark-muted flex items-center gap-1">
            <Compass className="w-3 h-3 text-secondary" />
            Latitude / Longitude
          </span>
          <p className="font-mono font-bold text-[#17243A] dark:text-dark-text mt-0.5">
            {center[0].toFixed(4)}° N, {center[1].toFixed(4)}° E
          </p>
        </div>

        <div className="p-2.5 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-100 dark:border-dark-border">
          <span className="text-[10px] text-gray-500 dark:text-dark-muted block">Headquarters</span>
          <p className="font-bold text-[#17243A] dark:text-dark-text mt-0.5">{headquarters}</p>
        </div>

        <div className="p-2.5 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-100 dark:border-dark-border col-span-2 sm:col-span-1">
          <span className="text-[10px] text-gray-500 dark:text-dark-muted block">Taluks</span>
          <p className="font-bold text-[#17243A] dark:text-dark-text mt-0.5">{taluks} Taluks</p>
        </div>
      </div>

      {/* Live Database Counts in this District */}
      <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
        <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50">
          <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 mx-auto mb-0.5" />
          <div className="font-extrabold text-sm text-blue-700 dark:text-blue-300">
            {ngoMarkers.length}
          </div>
          <div className="text-gray-600 dark:text-dark-muted">NGOs</div>
        </div>
        <div className="p-2 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-100 dark:border-orange-900/50">
          <Utensils className="w-3.5 h-3.5 text-[#F47745] mx-auto mb-0.5" />
          <div className="font-extrabold text-sm text-[#F47745]">
            {restaurantHotelMarkers.length}
          </div>
          <div className="text-gray-600 dark:text-dark-muted">Restaurants &amp; Hotels</div>
        </div>
        <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/50">
          <Package className="w-3.5 h-3.5 text-red-600 dark:text-red-400 mx-auto mb-0.5" />
          <div className="font-extrabold text-sm text-red-600 dark:text-red-400">
            {donationMarkers.length}
          </div>
          <div className="text-gray-600 dark:text-dark-muted">Active Donations</div>
        </div>
        <div className="p-2 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/50">
          <Truck className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 mx-auto mb-0.5" />
          <div className="font-extrabold text-sm text-violet-600 dark:text-violet-400">
            {volunteerMarkers.length}
          </div>
          <div className="text-gray-600 dark:text-dark-muted">Volunteers</div>
        </div>
      </div>

      {/* Available Food Donation Information Summary */}
      <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/50 text-xs space-y-1">
        <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
          <span>Available Food Donation Information</span>
          <span>
            {donationMarkers.length > 0
              ? `${totalAvailableFoodKg} kg (${totalAvailableMeals} meals)`
              : '0 active batches'}
          </span>
        </div>
        {donationMarkers.length > 0 ? (
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
            Active batches:{' '}
            {donationMarkers
              .map((d) => `${d.name} (${d.quantity_kg || 0} kg)`)
              .join(', ')}
          </p>
        ) : (
          <p className="text-[11px] text-gray-600 dark:text-dark-muted">
            No pending surplus food batches currently awaiting pickup in {name}.
          </p>
        )}
      </div>

      {/* Matching Database Restaurants, Hotels & NGOs List */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
          Available Restaurants, NGOs &amp; Locations in {name} ({districtMarkers.length})
        </h4>
        {districtMarkers.length === 0 ? (
          <p className="text-xs text-gray-500 dark:text-dark-muted bg-surface dark:bg-dark-elevated p-3 rounded-xl border border-dashed border-gray-200 dark:border-dark-border">
            No registered organizations or active pickups currently recorded in {name} district.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 scrollbar-thin">
            {districtMarkers.map((m) => {
              const cat = m.locationCategory || 'ngo';
              const meta = LOCATION_CATEGORY_META[cat];
              return (
                <div
                  key={`${m.type}-${m.id}`}
                  className="p-2.5 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-100 dark:border-dark-border flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="font-bold text-[#17243A] dark:text-dark-text truncate">
                        {m.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-dark-muted truncate pl-3.5">
                      {m.categoryLabel || meta.label} • {m.address || m.city || name}
                    </p>
                  </div>
                  {onLocateMarker && (
                    <button
                      type="button"
                      onClick={() => onLocateMarker(m)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border text-[11px] font-semibold text-primary dark:text-dark-text hover:border-secondary shrink-0 flex items-center gap-1"
                    >
                      <MapPin className="w-3 h-3 text-secondary" />
                      <span>Pin</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
