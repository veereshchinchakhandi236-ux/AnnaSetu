import React, { useMemo } from 'react';
import { Circle, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Phone, User, Mail, Building2, Package, Utensils, Navigation } from 'lucide-react';
import {
  LOCATION_CATEGORY_META,
  LocationCategory,
  MapMarkerData,
  UserGeolocation,
} from '../../services/mapService';

interface LocationMarkersProps {
  markers: MapMarkerData[];
  selectedMarkerId?: string | null;
  userLocation?: UserGeolocation | null;
  isNavigating?: boolean;
  onSelectMarker?: (marker: MapMarkerData) => void;
  onViewProfile?: (marker: MapMarkerData) => void;
  onGetDirections?: (marker: MapMarkerData) => void;
}

function getSvgForCategory(category: LocationCategory): string {
  switch (category) {
    case 'restaurant':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;
    case 'hotel':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 22v-6.57"/><path d="M12 11h.01"/><path d="M12 7h.01"/><path d="M14 15.43V22"/><path d="M15 16a5 5 0 0 0-6 0"/><path d="M16 11h.01"/><path d="M16 7h.01"/><path d="M8 11h.01"/><path d="M8 7h.01"/><rect x="4" y="2" width="16" height="20" rx="2"/></svg>`;
    case 'ngo':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`;
    case 'donation_centre':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`;
    case 'volunteer':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`;
    case 'collection_centre':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/></svg>`;
  }
}

function createCategoryIcon(category: LocationCategory, isSelected: boolean): L.DivIcon {
  const meta = LOCATION_CATEGORY_META[category] || LOCATION_CATEGORY_META.ngo;
  const color = meta.color;
  const size = isSelected ? 38 : 32;

  const pulse = isSelected
    ? `<div style="position:absolute;top:-6px;left:-6px;width:44px;height:44px;border-radius:50%;border:3px solid ${color};animation:ping 1.4s cubic-bezier(0,0,0.2,1) infinite;opacity:0.85;"></div>`
    : '';

  return L.divIcon({
    className: 'custom-annasetu-marker',
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;">
        ${pulse}
        <div style="
          width:${size}px;
          height:${size}px;
          background:${color};
          border:2.5px solid #ffffff;
          border-radius:50%;
          box-shadow:0 4px 12px rgba(0,0,0,0.38);
          display:flex;
          align-items:center;
          justify-content:center;
          cursor:pointer;
        ">
          ${getSvgForCategory(category)}
        </div>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -16],
  });
}

export const LocationMarkers: React.FC<LocationMarkersProps> = ({
  markers,
  selectedMarkerId,
  userLocation,
  isNavigating = false,
  onSelectMarker,
  onViewProfile,
  onGetDirections,
}) => {
  const userLocationIcon = useMemo(
    () =>
      L.divIcon({
        className: 'user-geolocation-marker',
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;">
            <div style="position:absolute;width:34px;height:34px;border-radius:50%;background:rgba(14,165,233,0.28);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></div>
            <div style="width:16px;height:16px;border-radius:50%;background:#0284C7;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    []
  );

  return (
    <>
      {/* User Current Location Marker & Accuracy Radius */}
      {userLocation && (
        <>
          <Circle
            center={[userLocation.latitude, userLocation.longitude]}
            radius={Math.min(userLocation.accuracy || 400, 1500)}
            pathOptions={{
              color: '#0284C7',
              fillColor: '#38BDF8',
              fillOpacity: 0.16,
              weight: 1.5,
            }}
          />
          <Marker
            position={[userLocation.latitude, userLocation.longitude]}
            icon={userLocationIcon}
            zIndexOffset={900}
          >
            <Popup>
              <div className="min-w-[190px] space-y-1 text-xs">
                <span className="inline-block px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-bold uppercase tracking-wider">
                  Current Location
                </span>
                <p className="font-bold text-primary dark:text-dark-text text-sm">
                  Your Detected Position
                </p>
                <p className="text-gray-600 dark:text-dark-muted font-mono text-[11px]">
                  {userLocation.latitude.toFixed(5)}° N, {userLocation.longitude.toFixed(5)}° E
                </p>
                {userLocation.accuracy && (
                  <p className="text-[10px] text-sky-700 font-semibold">
                    GPS Accuracy: ±{Math.round(userLocation.accuracy)} m {isNavigating ? '• Live Tracking' : ''}
                  </p>
                )}
              </div>
            </Popup>
          </Marker>
        </>
      )}

      {/* Database Entity Markers */}
      {markers.map((markerData) => {
        if (
          typeof markerData.latitude !== 'number' ||
          typeof markerData.longitude !== 'number' ||
          Number.isNaN(markerData.latitude) ||
          Number.isNaN(markerData.longitude)
        ) {
          return null;
        }

        const category: LocationCategory =
          markerData.locationCategory ||
          (markerData.type === 'ngo'
            ? markerData.has_cold_storage
              ? 'collection_centre'
              : 'ngo'
            : markerData.type === 'donor'
            ? markerData.donor_type === 'hotel'
              ? 'hotel'
              : 'restaurant'
            : markerData.type === 'volunteer'
            ? 'volunteer'
            : 'donation_centre');

        const meta = LOCATION_CATEGORY_META[category];
        const categoryLabel = markerData.categoryLabel || meta.label;
        const isSelected = selectedMarkerId === markerData.id;

        return (
          <Marker
            key={`${markerData.type}-${markerData.id}`}
            position={[markerData.latitude, markerData.longitude]}
            icon={createCategoryIcon(category, isSelected)}
            eventHandlers={{
              click: () => {
                if (onSelectMarker) {
                  onSelectMarker(markerData);
                }
              },
            }}
          >
            <Popup maxWidth={300}>
              <div className="min-w-[230px] max-w-[270px] space-y-2 text-xs">
                {/* Category Badge & Cold Storage Tag */}
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="px-2 py-0.5 rounded-full text-white text-[10px] font-bold uppercase tracking-wider"
                    style={{ backgroundColor: meta.color }}
                  >
                    {categoryLabel}
                  </span>
                  {markerData.has_cold_storage && (
                    <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-bold">
                      Cold Storage
                    </span>
                  )}
                </div>

                {/* Location Name */}
                <h4 className="font-extrabold text-sm text-[#17243A] dark:text-dark-text leading-snug">
                  {markerData.name}
                </h4>

                {/* Address & District */}
                <div className="space-y-1 text-[11px] text-gray-600 dark:text-dark-muted">
                  <div className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#F47745] shrink-0 mt-0.5" />
                    <span>
                      {markerData.address || `${markerData.city || 'Karnataka'}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span>
                      District:{' '}
                      <strong className="text-[#17243A] dark:text-dark-text">
                        {markerData.district || markerData.city || 'Karnataka'}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Available Donation & Category Specific Metadata */}
                {markerData.type === 'donor' && (
                  <div className="p-2 rounded-lg bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/50 space-y-1 text-[11px]">
                    <div className="font-bold text-[#C2410C] dark:text-orange-400 flex items-center gap-1">
                      <Utensils className="w-3.5 h-3.5" />
                      <span>Donation Contributions</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-dark-muted">Total Donations:</span>
                      <strong className="text-[#17243A] dark:text-dark-text">
                        {markerData.total_donations ?? 0}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-dark-muted">Meals Donated:</span>
                      <strong className="text-[#F47745]">
                        {markerData.total_meals_donated ?? 0} meals
                      </strong>
                    </div>
                  </div>
                )}

                {markerData.type === 'ngo' && (
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-dark-elevated border border-slate-200 dark:border-dark-border space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-dark-muted">Available Capacity:</span>
                      <strong className="text-blue-600 dark:text-blue-400">
                        {markerData.available_capacity_kg ?? 0} kg
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-dark-muted">Total Storage:</span>
                      <strong className="text-[#17243A] dark:text-dark-text">
                        {markerData.storage_capacity_kg ?? 0} kg
                      </strong>
                    </div>
                  </div>
                )}

                {markerData.type === 'donation' && (
                  <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 space-y-0.5 text-[11px]">
                    <div className="font-bold text-red-700 dark:text-red-400 flex items-center gap-1">
                      <Package className="w-3.5 h-3.5" />
                      <span>
                        {markerData.quantity_kg || 0} kg Surplus Food
                        {markerData.meals_count ? ` (~${markerData.meals_count} meals)` : ''}
                      </span>
                    </div>
                    {markerData.category && (
                      <div className="text-gray-600 dark:text-dark-muted capitalize">
                        Food Type: {markerData.category.replace('_', ' ')}
                      </div>
                    )}
                    {markerData.donor_name && (
                      <div className="text-gray-600 dark:text-dark-muted">
                        Donor: {markerData.donor_name.trim()}
                      </div>
                    )}
                  </div>
                )}

                {markerData.type === 'volunteer' && (
                  <div className="p-2 rounded-lg bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900/50 flex justify-between text-[11px]">
                    <span>
                      Vehicle: <strong className="uppercase">{markerData.vehicle_type || 'Bike'}</strong>
                    </span>
                    <span>
                      Rating: <strong>★ {markerData.rating?.toFixed(1) || '5.0'}</strong>
                    </span>
                  </div>
                )}

                {/* Contact Information */}
                {(markerData.contact_phone || markerData.contact_person || markerData.email) && (
                  <div className="pt-1.5 border-t border-gray-100 dark:border-dark-border space-y-1 text-[11px]">
                    {markerData.contact_person && (
                      <div className="flex items-center gap-1.5 text-gray-700 dark:text-dark-text">
                        <User className="w-3 h-3 text-gray-400 shrink-0" />
                        <span>{markerData.contact_person.trim()}</span>
                      </div>
                    )}
                    {markerData.contact_phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                        <a
                          href={`tel:${markerData.contact_phone.trim()}`}
                          className="font-semibold text-[#17243A] dark:text-dark-text hover:text-[#F47745] underline-offset-2 hover:underline"
                        >
                          {markerData.contact_phone.trim()}
                        </a>
                      </div>
                    )}
                    {markerData.email && (
                      <div className="flex items-center gap-1.5 text-gray-500 dark:text-dark-muted truncate">
                        <Mail className="w-3 h-3 text-gray-400 shrink-0" />
                        <span className="truncate">{markerData.email}</span>
                      </div>
                    )}
                  </div>
                )}

                {markerData.distance_km !== undefined && (
                  <div className="text-[11px] font-bold text-[#F47745] pt-1 border-t border-dashed border-gray-200 dark:border-dark-border">
                    Distance: {markerData.distance_km} km away
                  </div>
                )}

                <div className="space-y-1.5 pt-1">
                  {onGetDirections && (
                    <button
                      type="button"
                      onClick={() => onGetDirections(markerData)}
                      className="w-full py-1.5 px-3 rounded-lg bg-[#17243A] hover:bg-[#1E3A8A] text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#F47745]" />
                      <span>Get Directions</span>
                    </button>
                  )}

                  {markerData.type === 'ngo' && onViewProfile && (
                    <button
                      type="button"
                      onClick={() => onViewProfile(markerData)}
                      className="w-full py-1.5 px-3 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs transition-colors"
                    >
                      View NGO Profile →
                    </button>
                  )}
                </div>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </>
  );
};
