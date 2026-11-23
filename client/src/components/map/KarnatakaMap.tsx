import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  bagalkoteDistrictGeoJSON,
  karnatakaStateGeoJSON,
  surroundingDistrictsGeoJSON,
} from './karnatakaGeoJson';

export interface MapMarkerData {
  id: string;
  type: 'ngo' | 'donor' | 'volunteer' | 'donation';
  name: string;
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  district?: string;
  contact_phone?: string;
  contact_person?: string;
  email?: string;
  available_capacity_kg?: number;
  storage_capacity_kg?: number;
  has_cold_storage?: boolean;
  quantity_kg?: number;
  category?: string;
  vehicle_type?: string;
  rating?: number;
  distance_km?: number;
}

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
}

// Initial center coordinates per specification: 15.8497 N, 75.7146 E
export const DEFAULT_KARNATAKA_CENTER: [number, number] = [15.8497, 75.7146];
export const DEFAULT_KARNATAKA_ZOOM = 7.5;
export const BAGALKOTE_CENTER: [number, number] = [16.1817, 75.6958];
export const BAGALKOTE_ZOOM = 10.5;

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
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);
  const geoJsonLayerRef = useRef<L.LayerGroup | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      // Create Leaflet map instance
      const map = L.map(mapContainerRef.current, {
        center,
        zoom,
        zoomControl: false, // Custom toolbar with zoom controls
        attributionControl: true,
        scrollWheelZoom: true,
      });

      // Standard OpenStreetMap Tile Layer
      const osmTileLayer = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19,
          subdomains: ['a', 'b', 'c'],
        }
      );

      osmTileLayer.addTo(map);

      // Layer groups for markers and GeoJSON shapes
      geoJsonLayerRef.current = L.layerGroup().addTo(map);
      markersLayerRef.current = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;
      setMapReady(true);

      // Call invalidateSize after DOM layout settles to prevent blank tiles
      setTimeout(() => {
        map.invalidateSize();
      }, 100);

      setTimeout(() => {
        map.invalidateSize();
      }, 500);
    }

    // ResizeObserver ensures map redraws cleanly whenever window or container changes size
    const resizeObserver = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    });

    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update Center & Zoom when props change
  useEffect(() => {
    if (mapInstanceRef.current && center) {
      mapInstanceRef.current.setView(center, zoom, { animate: true, duration: 0.8 });
    }
  }, [center, zoom]);

  // Render Karnataka State & Bagalkote District GeoJSON Boundaries
  useEffect(() => {
    if (!mapInstanceRef.current || !geoJsonLayerRef.current) return;

    geoJsonLayerRef.current.clearLayers();

    // 1. Karnataka State Boundary
    const stateLayer = L.geoJSON(karnatakaStateGeoJSON as any, {
      style: {
        color: '#17243A',
        weight: 2,
        opacity: 0.8,
        dashArray: '5, 5',
        fillColor: '#17243A',
        fillOpacity: 0.03,
      },
      interactive: false,
    });
    geoJsonLayerRef.current.addLayer(stateLayer);

    // 2. Surrounding Districts (Belagavi, Dharwad, Vijayapura, Gadag, Koppal)
    surroundingDistrictsGeoJSON.forEach(district => {
      const distLayer = L.geoJSON(district as any, {
        style: {
          color: '#94A3B8',
          weight: 1,
          opacity: 0.6,
          dashArray: '3, 4',
          fillColor: '#E2E8F0',
          fillOpacity: 0.04,
        },
      });
      distLayer.bindTooltip(district.properties.name, {
        permanent: false,
        direction: 'center',
        className: 'district-tooltip text-xs font-semibold text-charcoal/70 bg-white/80 border-0 shadow-sm px-2 py-0.5 rounded',
      });
      geoJsonLayerRef.current?.addLayer(distLayer);
    });

    // 3. Highlight Bagalkote District with distinct, professional color and click-to-zoom
    const bagalkoteLayer = L.geoJSON(bagalkoteDistrictGeoJSON as any, {
      style: {
        color: '#F47745', // Coral Orange Highlight
        weight: 3,
        opacity: 1,
        fillColor: '#F47745',
        fillOpacity: 0.16,
      },
    });

    bagalkoteLayer.bindTooltip(
      `<strong>Bagalkote District</strong><br/><span style="font-size: 10px; color: #F47745;">Click to Zoom In</span>`,
      {
        permanent: true,
        direction: 'center',
        className: 'bagalkote-badge-tooltip bg-white/95 text-primary text-xs font-bold px-2.5 py-1 rounded-lg border border-secondary shadow-md',
      }
    );

    // Click on Bagalkote District zooms automatically into the district
    bagalkoteLayer.on('click', () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.setView(BAGALKOTE_CENTER, BAGALKOTE_ZOOM, {
          animate: true,
          duration: 1,
        });
      }
      if (onBagalkoteClick) {
        onBagalkoteClick();
      }
    });

    geoJsonLayerRef.current.addLayer(bagalkoteLayer);
  }, [mapReady, onBagalkoteClick]);

  // Render Markers (Using user's exact required color scheme):
  // - Orange marker: Food Donor
  // - Blue marker: NGO
  // - Purple marker: Volunteer
  // - Red marker: Active Food Pickup
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    const createPinIcon = (type: string, isSelected: boolean) => {
      let pinColor = '#2563EB'; // Blue: NGO (default)
      let svgSymbol = '';

      if (type === 'ngo') {
        pinColor = '#2563EB'; // Blue marker for NGO
        svgSymbol = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`;
      } else if (type === 'donor') {
        pinColor = '#F47745'; // Orange marker for Food Donor
        svgSymbol = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;
      } else if (type === 'volunteer') {
        pinColor = '#8B5CF6'; // Purple marker for Volunteer
        svgSymbol = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`;
      } else if (type === 'donation') {
        pinColor = '#DC2626'; // Red marker for Active Food Pickup
        svgSymbol = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="m9 12 2 2 4-4"/></svg>`;
      }

      const pulseEffect = isSelected
        ? `<div style="position: absolute; top: -7px; left: -7px; width: 46px; height: 46px; border-radius: 50%; border: 3px solid ${pinColor}; animation: ping 1.4s cubic-bezier(0, 0, 0.2, 1) infinite; opacity: 0.85;"></div>`
        : '';

      return L.divIcon({
        className: 'custom-annasetu-marker',
        html: `
          <div style="position: relative; display: flex; align-items: center; justify-content: center;">
            ${pulseEffect}
            <div style="
              width: ${isSelected ? '38px' : '32px'};
              height: ${isSelected ? '38px' : '32px'};
              background: ${pinColor};
              border: 2.5px solid #ffffff;
              border-radius: 50%;
              box-shadow: 0 4px 14px rgba(0,0,0,0.3);
              display: flex;
              align-items: center;
              justify-content: center;
              cursor: pointer;
              transition: transform 0.2s ease, width 0.2s, height 0.2s;
            ">
              ${svgSymbol}
            </div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
    };

    markers.forEach(markerData => {
      const isSelected = selectedMarkerId === markerData.id;
      const marker = L.marker([markerData.latitude, markerData.longitude], {
        icon: createPinIcon(markerData.type, isSelected),
        title: markerData.name,
      });

      // Build Rich Interactive Popup as explicitly specified:
      // - NGO name
      // - Location
      // - Available food capacity
      // - Contact information
      // - Distance from selected location
      // - View NGO Profile button
      let popupHtml = `
        <div style="font-family: inherit; min-width: 230px; max-width: 280px; padding: 2px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
            <span style="
              font-size: 10px;
              text-transform: uppercase;
              font-weight: 800;
              letter-spacing: 0.05em;
              padding: 2px 8px;
              border-radius: 9999px;
              background-color: ${
                markerData.type === 'ngo'
                  ? '#2563EB'
                  : markerData.type === 'donor'
                  ? '#F47745'
                  : markerData.type === 'volunteer'
                  ? '#8B5CF6'
                  : '#DC2626'
              };
              color: #ffffff;
            ">
              ${
                markerData.type === 'ngo'
                  ? 'Blue: Registered NGO'
                  : markerData.type === 'donor'
                  ? 'Orange: Food Donor'
                  : markerData.type === 'volunteer'
                  ? 'Purple: Volunteer'
                  : 'Red: Active Pickup'
              }
            </span>
            ${
              markerData.has_cold_storage
                ? '<span style="font-size: 10px; background: #DBEAFE; color: #1E40AF; padding: 2px 6px; border-radius: 4px; font-weight: 700;">Cold Storage</span>'
                : ''
            }
          </div>

          <h4 style="margin: 0 0 4px 0; font-size: 15px; font-weight: 800; color: #17243A; line-height: 1.25;">
            ${markerData.name}
          </h4>

          <div style="font-size: 12px; color: #4B5563; margin-bottom: 8px; display: flex; align-items: flex-start; gap: 4px;">
            <span>📍</span>
            <span>${markerData.address || `${markerData.city || 'Bagalkote'}, Karnataka`}</span>
          </div>
      `;

      if (markerData.type === 'ngo') {
        popupHtml += `
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 6px 10px; margin-bottom: 8px; font-size: 11px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
              <span style="color: #64748B;">Available Food Capacity:</span>
              <strong style="color: #2563EB; font-size: 12px;">${markerData.available_capacity_kg || 150} kg</strong>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #64748B;">Total Facility Size:</span>
              <strong>${markerData.storage_capacity_kg || 250} kg</strong>
            </div>
          </div>
          ${
            markerData.contact_phone
              ? `<div style="font-size: 11px; color: #1E293B; margin-bottom: 4px;">
                  📞 <strong>${markerData.contact_phone}</strong> ${markerData.contact_person ? `(${markerData.contact_person})` : ''}
                </div>`
              : ''
          }
          ${
            markerData.email
              ? `<div style="font-size: 11px; color: #64748B; margin-bottom: 8px;">
                  ✉️ ${markerData.email}
                </div>`
              : ''
          }
          <button
            id="view-ngo-profile-${markerData.id}"
            style="
              width: 100%;
              margin-top: 6px;
              background: #2563EB;
              color: white;
              border: none;
              padding: 6px 12px;
              border-radius: 8px;
              font-size: 12px;
              font-weight: 700;
              cursor: pointer;
              transition: background 0.15s;
            "
            onmouseover="this.style.background='#1D4ED8'"
            onmouseout="this.style.background='#2563EB'"
          >
            View NGO Profile →
          </button>
        `;
      } else if (markerData.type === 'donor') {
        popupHtml += `
          <div style="background: #FFF7ED; border: 1px solid #FFEDD5; border-radius: 8px; padding: 6px 10px; margin-bottom: 8px; font-size: 11px;">
            <div>Contact Person: <strong>${markerData.contact_person || 'Kitchen In-charge'}</strong></div>
            ${markerData.contact_phone ? `<div>Phone: <strong>${markerData.contact_phone}</strong></div>` : ''}
          </div>
        `;
      } else if (markerData.type === 'volunteer') {
        popupHtml += `
          <div style="background: #F5F3FF; border: 1px solid #EDE9FE; border-radius: 8px; padding: 6px 10px; margin-bottom: 8px; font-size: 11px;">
            <div>Vehicle: <strong style="color: #8B5CF6; text-transform: uppercase;">${markerData.vehicle_type || 'BIKE'}</strong></div>
            <div>Rating: <strong>★ ${markerData.rating || 5.0}</strong></div>
          </div>
        `;
      } else if (markerData.type === 'donation') {
        popupHtml += `
          <div style="background: #FEF2F2; border: 1px solid #FEE2E2; border-radius: 8px; padding: 6px 10px; margin-bottom: 8px; font-size: 11px;">
            <div style="color: #DC2626; font-weight: 700;">${markerData.quantity_kg || 25} kg Fresh Food Available</div>
            <div style="color: #64748B;">Category: ${(markerData.category || 'Cooked Meals').replace('_', ' ')}</div>
          </div>
        `;
      }

      if (markerData.distance_km !== undefined) {
        popupHtml += `
          <div style="font-size: 11px; font-weight: 700; color: #F47745; margin-top: 6px; padding-top: 4px; border-top: 1px dashed #E2E8F0;">
            Distance: ${markerData.distance_km} km away
          </div>
        `;
      }

      popupHtml += `</div>`;

      marker.bindPopup(popupHtml, {
        maxWidth: 300,
        className: 'annasetu-leaflet-popup',
      });

      marker.on('click', () => {
        if (onSelectMarker) {
          onSelectMarker(markerData);
        }
      });

      // Hook click on View NGO Profile button after popup opens
      marker.on('popupopen', () => {
        const btn = document.getElementById(`view-ngo-profile-${markerData.id}`);
        if (btn) {
          btn.onclick = () => {
            if (onViewProfile) {
              onViewProfile(markerData);
            }
          };
        }
      });

      markersLayerRef.current?.addLayer(marker);

      if (isSelected) {
        marker.openPopup();
      }
    });
  }, [markers, selectedMarkerId, onSelectMarker, onViewProfile]);

  // Update Route Polyline
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (routeLayerRef.current) {
      mapInstanceRef.current.removeLayer(routeLayerRef.current);
      routeLayerRef.current = null;
    }

    if (routeGeometry && routeGeometry.length > 0) {
      const polyline = L.polyline(routeGeometry, {
        color: '#F47745',
        weight: 5,
        opacity: 0.9,
        lineJoin: 'round',
      }).addTo(mapInstanceRef.current);

      routeLayerRef.current = polyline;

      mapInstanceRef.current.fitBounds(polyline.getBounds(), {
        padding: [45, 45],
        animate: true,
      });
    }
  }, [routeGeometry]);

  // Zoom Control Handlers
  const handleZoomIn = () => {
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapInstanceRef.current?.zoomOut();
  };

  const handleResetToKarnataka = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView(DEFAULT_KARNATAKA_CENTER, DEFAULT_KARNATAKA_ZOOM, {
        animate: true,
        duration: 0.8,
      });
    }
    if (onResetView) {
      onResetView();
    }
  };

  const handleFocusBagalkote = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView(BAGALKOTE_CENTER, BAGALKOTE_ZOOM, {
        animate: true,
        duration: 0.8,
      });
    }
    if (onBagalkoteClick) {
      onBagalkoteClick();
    }
  };

  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-charcoal/10 shadow-elevated bg-white">
      {/* 1. Custom Floating Map Control Toolbar */}
      <div className="absolute top-4 right-4 z-[500] flex flex-col gap-2">
        {/* Zoom In & Zoom Out */}
        <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-elevated border border-gray-200/80 p-1 flex flex-col">
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom In"
            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-base text-primary hover:bg-surface transition-colors"
          >
            +
          </button>
          <div className="w-full h-px bg-gray-100" />
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom Out"
            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-base text-primary hover:bg-surface transition-colors"
          >
            −
          </button>
        </div>

        {/* Reset Map Position (Karnataka Overview) */}
        <button
          type="button"
          onClick={handleResetToKarnataka}
          title="Reset View to Karnataka State"
          className="px-3 py-2 rounded-xl bg-white/95 backdrop-blur-md text-primary font-bold text-xs shadow-md border border-gray-200/80 hover:bg-surface transition-all flex items-center gap-1.5"
        >
          <span>🔄</span>
          <span className="hidden sm:inline">Reset State</span>
        </button>

        {/* Focus on Bagalkote District */}
        <button
          type="button"
          onClick={handleFocusBagalkote}
          title="Focus on Bagalkote District"
          className="px-3 py-2 rounded-xl bg-secondary text-white font-bold text-xs shadow-coral hover:bg-secondary-dark transition-all flex items-center gap-1.5"
        >
          <span>📍</span>
          <span>Bagalkote Hub</span>
        </button>
      </div>

      {/* 2. Route Summary Banner */}
      {routeSummary && (
        <div className="absolute top-4 left-4 z-[500] bg-primary/95 text-white px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-elevated backdrop-blur-md flex items-center gap-2 border border-white/10 animate-in fade-in">
          <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse" />
          <span>OSRM Route: {routeSummary}</span>
        </div>
      )}

      {/* 3. Comprehensive Map Legend (Explaining all 4 marker colors) */}
      <div className="absolute bottom-4 left-4 z-[500] bg-white/95 backdrop-blur-md p-3.5 rounded-2xl text-xs shadow-elevated border border-gray-200/90 max-w-sm sm:max-w-none">
        <div className="text-[10px] font-bold uppercase tracking-wider text-charcoal/60 mb-2">
          Karnataka Interactive Map Legend
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Blue: NGO */}
          <div className="flex items-center gap-1.5 font-semibold text-charcoal">
            <span className="w-3.5 h-3.5 rounded-full bg-[#2563EB] border border-white shadow-sm inline-block" />
            <span>Blue: Registered NGO</span>
          </div>
          {/* Orange: Food Donor */}
          <div className="flex items-center gap-1.5 font-semibold text-charcoal">
            <span className="w-3.5 h-3.5 rounded-full bg-[#F47745] border border-white shadow-sm inline-block" />
            <span>Orange: Food Donor</span>
          </div>
          {/* Purple: Volunteer */}
          <div className="flex items-center gap-1.5 font-semibold text-charcoal">
            <span className="w-3.5 h-3.5 rounded-full bg-[#8B5CF6] border border-white shadow-sm inline-block" />
            <span>Purple: Volunteer</span>
          </div>
          {/* Red: Active Food Pickup */}
          <div className="flex items-center gap-1.5 font-semibold text-charcoal">
            <span className="w-3.5 h-3.5 rounded-full bg-[#DC2626] border border-white shadow-sm inline-block" />
            <span>Red: Active Pickup</span>
          </div>
        </div>
      </div>

      {/* 4. Responsive Leaflet Container:
          - Desktop: 600px
          - Tablet: 500px
          - Mobile: 400px
      */}
      <div
        ref={mapContainerRef}
        style={height ? { height } : undefined}
        className={height ? 'w-full z-10' : 'w-full h-[400px] md:h-[500px] lg:h-[600px] min-h-[400px] z-10'}
      />
    </div>
  );
};
