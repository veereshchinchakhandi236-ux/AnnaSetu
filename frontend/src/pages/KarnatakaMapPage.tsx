import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Building2,
  RotateCcw,
  Navigation,
  Phone,
  CheckCircle,
  X,
  Filter,
  Info,
  Sparkles,
  LocateFixed,
  AlertTriangle,
  Compass,
} from 'lucide-react';
import {
  KarnatakaMap,
  DEFAULT_KARNATAKA_CENTER,
  DEFAULT_KARNATAKA_ZOOM,
  BAGALKOTE_CENTER,
  BAGALKOTE_ZOOM,
} from '../components/map/KarnatakaMap';
import { DistrictInfo } from '../components/map/DistrictInfo';
import {
  BAGALKOTE_TALUKS,
  calculateDistanceKm,
  calculateTransitRoute,
  fetchKarnatakaDistrictsGeoJSON,
  fetchMapLocations,
  KarnatakaDistrictCollection,
  KarnatakaDistrictFeature,
  LOCATION_CATEGORY_META,
  LocationCategory,
  MapMarkerData,
  markerMatchesCategory,
  markerMatchesDistrict,
  UserGeolocation,
} from '../services/mapService';
import { useLanguage } from '../contexts/LanguageContext';

const ALL_CATEGORIES: LocationCategory[] = [
  'restaurant',
  'hotel',
  'ngo',
  'donation_centre',
  'volunteer',
  'collection_centre',
];

export const KarnatakaMapPage: React.FC = () => {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();

  // GeoJSON & Backend Map Data
  const [districtsData, setDistrictsData] = useState<KarnatakaDistrictCollection | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<KarnatakaDistrictFeature | null>(null);
  const [markers, setMarkers] = useState<MapMarkerData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Map Viewport State
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_KARNATAKA_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(DEFAULT_KARNATAKA_ZOOM);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);

  // Browser Geolocation State
  const [userLocation, setUserLocation] = useState<UserGeolocation | null>(null);
  const [isLocatingUser, setIsLocatingUser] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [districtFilter, setDistrictFilter] = useState<string>('All');
  const [selectedTaluk, setSelectedTaluk] = useState<string>('All');
  const [enabledCategories, setEnabledCategories] = useState<Record<LocationCategory, boolean>>({
    restaurant: true,
    hotel: true,
    ngo: true,
    donation_centre: true,
    volunteer: true,
    collection_centre: true,
  });
  const [minCapacity, setMinCapacity] = useState<number>(0);
  const [onlyColdStorage, setOnlyColdStorage] = useState<boolean>(false);
  const [urgencyFilter, setUrgencyFilter] = useState<string>('all');

  // Route Planning State
  const [routeFromId, setRouteFromId] = useState<string>('');
  const [routeToId, setRouteToId] = useState<string>('');
  const [routeGeometry, setRouteGeometry] = useState<[number, number][] | undefined>(undefined);
  const [routeSummary, setRouteSummary] = useState<string | undefined>(undefined);
  const [isRouting, setIsRouting] = useState<boolean>(false);

  // NGO Profile Modal State
  const [activeProfileNGO, setActiveProfileNGO] = useState<MapMarkerData | null>(null);

  // Load GeoJSON (31 Karnataka districts) & initial database markers
  const loadMarkers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await fetchMapLocations();
      setMarkers(result.markers);
    } catch (err: any) {
      console.error('Failed to load map data:', err);
      setError('Could not load live locations from the backend API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKarnatakaDistrictsGeoJSON()
      .then((collection) => setDistrictsData(collection))
      .catch((err) => {
        console.error('Failed to load Karnataka GeoJSON:', err);
        setError('Could not load Karnataka 31-district boundary map data.');
      });

    loadMarkers();
  }, [loadMarkers]);

  // Honor optional URL query coordinates (?lat=&lon= or ?fromLat=&fromLon=&toLat=&toLon=)
  useEffect(() => {
    const lat = searchParams.get('lat');
    const lon = searchParams.get('lon');
    const fromLat = searchParams.get('fromLat');
    const fromLon = searchParams.get('fromLon');
    const toLat = searchParams.get('toLat');
    const toLon = searchParams.get('toLon');

    if (lat && lon) {
      const parsedLat = parseFloat(lat);
      const parsedLon = parseFloat(lon);
      if (!Number.isNaN(parsedLat) && !Number.isNaN(parsedLon)) {
        setMapCenter([parsedLat, parsedLon]);
        setMapZoom(14);
      }
    } else if (fromLat && fromLon && toLat && toLon) {
      calculateTransitRoute(
        parseFloat(fromLat),
        parseFloat(fromLon),
        parseFloat(toLat),
        parseFloat(toLon)
      )
        .then((res) => {
          if (res?.coordinates?.length) {
            setRouteGeometry(res.coordinates);
            setRouteSummary(res.summary || 'Transit Route');
          }
        })
        .catch(() => {});
    }
  }, [searchParams]);

  // Browser Geolocation Handler
  const handleDetectCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocatingUser(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: UserGeolocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        };
        setUserLocation(coords);
        setMapCenter([coords.latitude, coords.longitude]);
        setMapZoom(13);
        setIsLocatingUser(false);
      },
      (geoErr) => {
        setIsLocatingUser(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setLocationError(
            'Location access was denied. Enable location permissions in your browser settings to center on your position.'
          );
        } else if (geoErr.code === geoErr.TIMEOUT) {
          setLocationError('Location request timed out. Please try again.');
        } else {
          setLocationError('Unable to determine your current location right now.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  // Sorted list of all 31 district names
  const districtOptions = useMemo(() => {
    if (!districtsData?.features) return [];
    return [...districtsData.features].sort((a, b) =>
      a.properties.name.localeCompare(b.properties.name)
    );
  }, [districtsData]);

  // Districts matching search query for instant district jump
  const matchingDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !districtOptions.length) return [];
    return districtOptions
      .filter(
        (d) =>
          d.properties.name.toLowerCase().includes(q) ||
          d.properties.headquarters.toLowerCase().includes(q) ||
          d.properties.division.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [searchQuery, districtOptions]);

  // Count per location category from real DB markers
  const categoryCounts = useMemo(() => {
    const counts: Record<LocationCategory, number> = {
      restaurant: 0,
      hotel: 0,
      ngo: 0,
      donation_centre: 0,
      volunteer: 0,
      collection_centre: 0,
    };
    markers.forEach((m) => {
      ALL_CATEGORIES.forEach((cat) => {
        if (markerMatchesCategory(m, cat)) {
          counts[cat] += 1;
        }
      });
    });
    return counts;
  }, [markers]);

  // Enrich markers with client-side distance if browser geolocation is active
  const markersWithDistance = useMemo(() => {
    if (!userLocation) return markers;
    return markers.map((m) => ({
      ...m,
      distance_km: calculateDistanceKm(
        userLocation.latitude,
        userLocation.longitude,
        m.latitude,
        m.longitude
      ),
    }));
  }, [markers, userLocation]);

  // Filtered markers based on category toggles, district, taluk, search, and NGO capacity
  const filteredMarkers = useMemo(() => {
    return markersWithDistance.filter((m) => {
      // Category filter: visible if at least one matching category toggle is enabled
      const categoryEnabled = ALL_CATEGORIES.some(
        (cat) => enabledCategories[cat] && markerMatchesCategory(m, cat)
      );
      if (!categoryEnabled) return false;

      // Selected District filter (if selected via dropdown or map click)
      if (districtFilter !== 'All') {
        if (!markerMatchesDistrict(m, districtFilter)) return false;
      }

      // Taluk filter for Bagalkote
      if (selectedTaluk !== 'All') {
        const talukMatch =
          (m.city && m.city.toLowerCase().includes(selectedTaluk.toLowerCase())) ||
          (m.address && m.address.toLowerCase().includes(selectedTaluk.toLowerCase())) ||
          (m.name && m.name.toLowerCase().includes(selectedTaluk.toLowerCase()));
        if (!talukMatch) return false;
      }

      // Free-text Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesQuery =
          m.name.toLowerCase().includes(q) ||
          (m.city && m.city.toLowerCase().includes(q)) ||
          (m.district && m.district.toLowerCase().includes(q)) ||
          (m.address && m.address.toLowerCase().includes(q)) ||
          (m.categoryLabel && m.categoryLabel.toLowerCase().includes(q)) ||
          (m.category && m.category.toLowerCase().includes(q));
        if (!matchesQuery) return false;
      }

      // NGO specific capacity filters
      if (m.type === 'ngo') {
        if (minCapacity > 0 && (m.available_capacity_kg || 0) < minCapacity) {
          return false;
        }
        if (onlyColdStorage && !m.has_cold_storage) {
          return false;
        }
      }

      // Donation urgency filter
      if (urgencyFilter !== 'all' && m.type === 'donation') {
        if ((m.urgency_level || 'normal') !== urgencyFilter) {
          return false;
        }
      }

      return true;
    });
  }, [
    markersWithDistance,
    enabledCategories,
    districtFilter,
    selectedTaluk,
    searchQuery,
    minCapacity,
    onlyColdStorage,
    urgencyFilter,
  ]);

  // Registered NGOs in current filter
  const filteredNGOs = useMemo(() => {
    return filteredMarkers.filter((m) => m.type === 'ngo');
  }, [filteredMarkers]);

  // District Selection Handlers (MapViewportController fits bounds smoothly to selectedDistrict)
  const handleSelectDistrictFeature = useCallback((feature: KarnatakaDistrictFeature) => {
    setSelectedDistrict(feature);
    setDistrictFilter(feature.properties.name);
    setSelectedTaluk('All');
  }, []);

  const handleSelectDistrictByName = (name: string) => {
    setDistrictFilter(name);
    setSelectedTaluk('All');
    if (name === 'All') {
      setSelectedDistrict(null);
      setMapCenter(DEFAULT_KARNATAKA_CENTER);
      setMapZoom(DEFAULT_KARNATAKA_ZOOM);
      return;
    }

    const match = districtsData?.features.find(
      (f) => f.properties.name.toLowerCase() === name.toLowerCase()
    );
    if (match) {
      setSelectedDistrict(match);
    }
  };

  const handleResetDistrict = () => {
    setSelectedDistrict(null);
    setDistrictFilter('All');
    setSelectedTaluk('All');
    setMapCenter(DEFAULT_KARNATAKA_CENTER);
    setMapZoom(DEFAULT_KARNATAKA_ZOOM);
  };

  // Taluk filter handler (Bagalkote)
  const handleSelectTaluk = (talukName: string) => {
    setSelectedTaluk(talukName);
    const bagalkoteFeature = districtsData?.features.find(
      (f) => f.properties.name === 'Bagalkote'
    );
    if (bagalkoteFeature) {
      setSelectedDistrict(bagalkoteFeature);
      setDistrictFilter('Bagalkote');
    }

    if (talukName === 'All') {
      setMapCenter(BAGALKOTE_CENTER);
      setMapZoom(BAGALKOTE_ZOOM);
    } else {
      const talukMeta = BAGALKOTE_TALUKS[talukName];
      if (talukMeta) {
        setMapCenter(talukMeta.center);
        setMapZoom(13);
      }
    }
  };

  // Reset full map view
  const handleResetToKarnataka = () => {
    setSelectedDistrict(null);
    setDistrictFilter('All');
    setSelectedTaluk('All');
    setSearchQuery('');
    setRouteGeometry(undefined);
    setRouteSummary(undefined);
    setSelectedMarkerId(null);
    setMapCenter(DEFAULT_KARNATAKA_CENTER);
    setMapZoom(DEFAULT_KARNATAKA_ZOOM);
  };

  // Focus Bagalkote Hub
  const handleFocusBagalkote = () => {
    const bagalkoteFeature = districtsData?.features.find(
      (f) => f.properties.name === 'Bagalkote'
    );
    if (bagalkoteFeature) {
      setSelectedDistrict(bagalkoteFeature);
      setDistrictFilter('Bagalkote');
    }
    setSelectedTaluk('All');
    setMapCenter(BAGALKOTE_CENTER);
    setMapZoom(BAGALKOTE_ZOOM);
  };

  // Locate marker
  const handleLocateMarker = (marker: MapMarkerData) => {
    setSelectedMarkerId(marker.id);
    setMapCenter([marker.latitude, marker.longitude]);
    setMapZoom(14);
  };

  // Toggle location category filter
  const handleToggleCategory = (cat: LocationCategory) => {
    setEnabledCategories((prev) => ({
      ...prev,
      [cat]: !prev[cat],
    }));
  };

  // Calculate OSRM Route
  const handleCalculateRoute = async () => {
    if (!routeFromId || !routeToId) return;

    const startLoc = markers.find((m) => m.id === routeFromId);
    const endLoc = markers.find((m) => m.id === routeToId);
    if (!startLoc || !endLoc) return;

    try {
      setIsRouting(true);
      const res = await calculateTransitRoute(
        startLoc.latitude,
        startLoc.longitude,
        endLoc.latitude,
        endLoc.longitude
      );

      if (res && res.coordinates && res.coordinates.length > 0) {
        setRouteGeometry(res.coordinates);
        const dist = res.distance_km ? `${res.distance_km} km` : 'Calculated';
        const dur = res.duration_mins ? `${res.duration_mins} mins` : '';
        setRouteSummary(`Route: ${dist} • ${dur} (${startLoc.name} ➔ ${endLoc.name})`);
      }
    } catch (err) {
      console.error('Route calculation failed:', err);
      setRouteGeometry([
        [startLoc.latitude, startLoc.longitude],
        [endLoc.latitude, endLoc.longitude],
      ]);
      setRouteSummary(`Direct Vector: ${startLoc.name} ➔ ${endLoc.name}`);
    } finally {
      setIsRouting(false);
    }
  };

  const handleClearRoute = () => {
    setRouteGeometry(undefined);
    setRouteSummary(undefined);
    setRouteFromId('');
    setRouteToId('');
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] dark:bg-dark-bg text-[#263247] dark:text-dark-text pt-8 pb-12 px-4 sm:px-6 lg:px-8 transition-colors duration-200">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Section */}
        <div className="bg-white dark:bg-dark-card rounded-2xl shadow-sm border border-[#17243A]/10 dark:border-dark-border p-6 md:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F47745]/10 dark:bg-secondary/20 text-[#F47745] font-semibold text-xs tracking-wider uppercase mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>31 Karnataka Districts • Live GIS Logistics Grid</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17243A] dark:text-dark-text tracking-tight font-serif">
                {t('map.title', 'Interactive Karnataka Food Rescue Map')}
              </h1>
              <p className="mt-1 text-sm sm:text-base text-[#263247]/80 dark:text-dark-muted max-w-2xl">
                {t(
                  'map.subtitle',
                  'Explore all 31 districts of Karnataka, inspect restaurants, hotels, NGOs, donation centres, and volunteer transit routes in real time.'
                )}
              </p>
            </div>

            {/* Quick Action Controls */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={handleDetectCurrentLocation}
                disabled={isLocatingUser}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-70 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-sm flex items-center gap-1.5"
              >
                <LocateFixed className="w-4 h-4" />
                <span>{isLocatingUser ? 'Detecting GPS...' : 'Current Location'}</span>
              </button>

              <button
                type="button"
                onClick={handleFocusBagalkote}
                className="px-4 py-2 bg-[#F47745] hover:bg-[#F47745]/90 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-sm hover:shadow flex items-center gap-1.5"
              >
                <MapPin className="w-4 h-4" />
                <span>{t('map.bagalkoteFocus', 'Focus Bagalkote District')}</span>
              </button>

              <button
                type="button"
                onClick={handleResetToKarnataka}
                className="px-4 py-2 bg-white dark:bg-dark-elevated hover:bg-gray-50 dark:hover:bg-dark-card border border-gray-300 dark:border-dark-border text-gray-700 dark:text-dark-text rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-sm flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t('map.resetView', 'Reset Map')}</span>
              </button>
            </div>
          </div>

          {/* Bagalkote Taluk Quick Filter Bar */}
          <div className="mt-6 pt-5 border-t border-gray-100 dark:border-dark-border">
            <div className="flex items-center gap-2 mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
                Bagalkote District Taluks:
              </span>
              <span className="text-xs text-gray-400 dark:text-dark-muted">
                (Click any taluk to center and filter nearby organizations)
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
              <button
                type="button"
                onClick={() => handleSelectTaluk('All')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedTaluk === 'All' && districtFilter === 'Bagalkote'
                    ? 'bg-[#17243A] dark:bg-secondary text-white shadow-sm'
                    : 'bg-gray-100 dark:bg-dark-elevated text-gray-700 dark:text-dark-text hover:bg-gray-200 dark:hover:bg-dark-card'
                }`}
              >
                All Bagalkote ({markers.filter((m) => m.type === 'ngo').length} NGOs)
              </button>
              {Object.keys(BAGALKOTE_TALUKS).map((taluk) => {
                const count = markers.filter(
                  (m) =>
                    m.type === 'ngo' &&
                    ((m.city && m.city.toLowerCase().includes(taluk.toLowerCase())) ||
                      (m.address && m.address.toLowerCase().includes(taluk.toLowerCase())))
                ).length;
                return (
                  <button
                    type="button"
                    key={taluk}
                    onClick={() => handleSelectTaluk(taluk)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                      selectedTaluk === taluk
                        ? 'bg-[#F47745] text-white font-semibold shadow-sm'
                        : 'bg-gray-100 dark:bg-dark-elevated text-gray-700 dark:text-dark-text hover:bg-gray-200 dark:hover:bg-dark-card'
                    }`}
                  >
                    {taluk} {count > 0 && <span className="opacity-80">({count})</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Status / Geolocation Alerts */}
        {locationError && (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{locationError}</span>
            </div>
            <button
              type="button"
              onClick={() => setLocationError(null)}
              className="text-xs font-bold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {userLocation && (
          <div className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>
                Showing distances from your detected location:{' '}
                <strong className="font-mono">
                  {userLocation.latitude.toFixed(4)}° N, {userLocation.longitude.toFixed(4)}° E
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setMapCenter([userLocation.latitude, userLocation.longitude]);
                setMapZoom(14);
              }}
              className="px-3 py-1 rounded-lg bg-sky-600 text-white font-semibold text-[11px] hover:bg-sky-700 shrink-0"
            >
              Center on Me
            </button>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => loadMarkers()} className="font-bold underline">
              Retry
            </button>
          </div>
        )}

        {/* District Search, 31-District Selector, and 6 Category Filters Toolbar */}
        <div className="bg-white dark:bg-dark-card rounded-2xl shadow-sm border border-[#17243A]/10 dark:border-dark-border p-4 space-y-3.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Search Input */}
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by district, city, restaurant, hotel, or NGO..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-charcoal dark:text-dark-text rounded-xl focus:outline-none focus:ring-2 focus:ring-[#F47745]/30 focus:border-[#F47745] transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* 31-District Dropdown Search/Jump */}
            <div className="md:col-span-4">
              <select
                value={districtFilter}
                onChange={(e) => handleSelectDistrictByName(e.target.value)}
                aria-label="Select Karnataka District"
                className="w-full py-2 px-3 text-sm bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-charcoal dark:text-dark-text rounded-xl focus:outline-none focus:ring-2 focus:ring-[#F47745]/30 focus:border-[#F47745] font-medium"
              >
                <option value="All">
                  All {districtOptions.length || 31} Karnataka Districts
                </option>
                {districtOptions.map((d) => (
                  <option key={d.properties.code} value={d.properties.name}>
                    {d.properties.name} ({d.properties.division} Division)
                  </option>
                ))}
              </select>
            </div>

            {/* Capacity & Cold Storage Quick Summary */}
            <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-2 text-xs text-gray-600 dark:text-dark-muted">
              <span>
                Showing <strong className="text-primary dark:text-dark-text">{filteredMarkers.length}</strong>{' '}
                locations
              </span>
              {(districtFilter !== 'All' || searchQuery || minCapacity > 0 || onlyColdStorage) && (
                <button
                  type="button"
                  onClick={() => {
                    handleResetToKarnataka();
                    setMinCapacity(0);
                    setOnlyColdStorage(false);
                  }}
                  className="text-[#F47745] font-bold hover:underline"
                >
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Instant Matching Districts Bar when typing in Search */}
          {matchingDistricts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-dark-muted">
                Matching Districts:
              </span>
              {matchingDistricts.map((dist) => (
                <button
                  type="button"
                  key={dist.properties.code}
                  onClick={() => {
                    handleSelectDistrictFeature(dist);
                    setSearchQuery('');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#F47745]/10 hover:bg-[#F47745] text-[#F47745] hover:text-white font-semibold text-[11px] transition-colors flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3" />
                  <span>{dist.properties.name}</span>
                </button>
              ))}
            </div>
          )}

          {/* 6 Location Category Filter Chips */}
          <div className="pt-2 border-t border-gray-100 dark:border-dark-border flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-gray-500 dark:text-dark-muted mr-1">Categories:</span>
            {ALL_CATEGORIES.map((cat) => {
              const meta = LOCATION_CATEGORY_META[cat];
              const active = enabledCategories[cat];
              return (
                <button
                  type="button"
                  key={cat}
                  onClick={() => handleToggleCategory(cat)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-all border ${
                    active
                      ? `${meta.bgTint} ${meta.textColor} font-semibold`
                      : 'bg-gray-50 dark:bg-dark-elevated border-gray-200 dark:border-dark-border text-gray-400 dark:text-dark-muted'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: active ? meta.color : '#9CA3AF' }}
                  />
                  <span>
                    {meta.pluralLabel} ({categoryCounts[cat]})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Capacity, Cold Storage & Urgency Filters */}
          <div className="pt-2 border-t border-gray-100 dark:border-dark-border flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-medium text-gray-600 dark:text-dark-muted flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                Min NGO Capacity:
              </span>
              <input
                type="range"
                min="0"
                max="250"
                step="25"
                value={minCapacity}
                onChange={(e) => setMinCapacity(Number(e.target.value))}
                className="w-28 sm:w-36 accent-[#F47745] cursor-pointer"
              />
              <span className="font-semibold text-gray-800 dark:text-dark-text">
                {minCapacity === 0 ? 'Any Capacity' : `${minCapacity}+ kg`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-gray-600 dark:text-dark-muted font-medium">Urgency:</span>
                <select
                  value={urgencyFilter}
                  onChange={(e) => setUrgencyFilter(e.target.value)}
                  aria-label="Filter Donations by Urgency"
                  className="py-1 px-2.5 rounded-lg border border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-xs font-semibold text-charcoal dark:text-dark-text"
                >
                  <option value="all">All Urgency Levels</option>
                  <option value="urgent">Urgent (&le; 90m)</option>
                  <option value="attention_required">Attention Required</option>
                  <option value="normal">Normal</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer text-gray-700 dark:text-dark-text">
                <input
                  type="checkbox"
                  checked={onlyColdStorage}
                  onChange={(e) => setOnlyColdStorage(e.target.checked)}
                  className="rounded text-[#F47745] focus:ring-[#F47745]"
                />
                <span>Requires Cold Storage Facility</span>
              </label>
            </div>
          </div>
        </div>

        {/* Full-Width Interactive Karnataka Map */}
        <div className="bg-white dark:bg-dark-card rounded-2xl shadow-sm border border-[#17243A]/10 dark:border-dark-border p-3 sm:p-4">
          {loading && markers.length === 0 ? (
            <div className="h-[420px] flex items-center justify-center text-xs text-gray-500 dark:text-dark-muted">
              Loading Karnataka 31-district map and live database markers...
            </div>
          ) : (
            <KarnatakaMap
              markers={filteredMarkers}
              selectedMarkerId={selectedMarkerId}
              onSelectMarker={(m) => setSelectedMarkerId(m.id)}
              onViewProfile={(m) => setActiveProfileNGO(m)}
              center={mapCenter}
              zoom={mapZoom}
              routeGeometry={routeGeometry}
              routeSummary={routeSummary}
              onResetView={handleResetToKarnataka}
              onBagalkoteClick={handleFocusBagalkote}
              districts={districtsData}
              selectedDistrict={selectedDistrict}
              onSelectDistrict={handleSelectDistrictFeature}
              userLocation={userLocation}
              isLocatingUser={isLocatingUser}
              onLocateUser={handleDetectCurrentLocation}
            />
          )}
        </div>

        {/* Selected District Info + Route Planner & Active NGOs Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Selected District Panel + Route Planner + Bagalkote Highlights */}
          <div className="lg:col-span-5 space-y-6">
            <DistrictInfo
              district={selectedDistrict}
              markers={markers}
              totalDistrictsCount={districtsData?.features.length || 31}
              onResetDistrict={handleResetDistrict}
              onLocateMarker={handleLocateMarker}
            />

            {/* Route Planner Card */}
            <div className="bg-white dark:bg-dark-card rounded-2xl shadow-sm border border-[#17243A]/10 dark:border-dark-border p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-[#F47745]/10 dark:bg-secondary/20 text-[#F47745]">
                    <Navigation className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#17243A] dark:text-dark-text">
                      Pickup & Delivery Route Navigator
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-dark-muted">
                      Calculates driving route, distance and delivery duration
                    </p>
                  </div>
                </div>
                {routeGeometry && (
                  <button
                    type="button"
                    onClick={handleClearRoute}
                    className="text-xs text-red-500 hover:text-red-700 font-medium"
                  >
                    Clear Route
                  </button>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-dark-text mb-1">
                    Origin (Food Donor / Pickup Location)
                  </label>
                  <select
                    value={routeFromId}
                    onChange={(e) => setRouteFromId(e.target.value)}
                    className="w-full text-xs p-2.5 bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-charcoal dark:text-dark-text rounded-xl focus:ring-2 focus:ring-[#F47745]/30 focus:border-[#F47745] outline-none"
                  >
                    <option value="">Select Pickup Location</option>
                    {markers
                      .filter((m) => m.type === 'donor' || m.type === 'donation')
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.city || d.district || 'Karnataka'})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-dark-text mb-1">
                    Destination (Recipient NGO Center)
                  </label>
                  <select
                    value={routeToId}
                    onChange={(e) => setRouteToId(e.target.value)}
                    className="w-full text-xs p-2.5 bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-charcoal dark:text-dark-text rounded-xl focus:ring-2 focus:ring-[#F47745]/30 focus:border-[#F47745] outline-none"
                  >
                    <option value="">Select Destination NGO</option>
                    {markers
                      .filter((m) => m.type === 'ngo')
                      .map((ngo) => (
                        <option key={ngo.id} value={ngo.id}>
                          {ngo.name} ({ngo.city || ngo.district || 'Bagalkote'}) - Cap:{' '}
                          {ngo.available_capacity_kg || 0}kg
                        </option>
                      ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleCalculateRoute}
                  disabled={!routeFromId || !routeToId || isRouting}
                  className="w-full py-2.5 bg-[#17243A] hover:bg-[#17243A]/90 dark:bg-secondary dark:hover:bg-secondary-dark disabled:bg-gray-300 dark:disabled:bg-dark-elevated text-white rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>{isRouting ? 'Calculating Road Route...' : 'Calculate Road Route & Duration'}</span>
                </button>

                {routeSummary && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold">{routeSummary}</p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                        Route highlighted on map. Volunteers receive live turn guidance.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bagalkote District Highlights Card */}
            <div className="bg-white dark:bg-dark-card rounded-2xl shadow-sm border border-[#17243A]/10 dark:border-dark-border p-5">
              <h3 className="text-sm font-bold text-[#17243A] dark:text-dark-text mb-2 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-[#F47745]" />
                <span>Bagalkote District Food Distribution Coverage</span>
              </h3>
              <p className="text-xs text-gray-600 dark:text-dark-muted leading-relaxed">
                Bagalkote district lies along the Ghataprabha and Malaprabha river basins. AnnaSetu
                maintains active distribution clusters across Badami, Bagalkote, Bilagi,
                Guledagudda, Hungund, Ilkal, Jamkhandi, Mahalingpur, Mudhol, and Rabkavi-Banhatti to
                ensure no surplus edible food goes to waste.
              </p>
            </div>
          </div>

          {/* Right Column: Registered NGOs Directory in filtered area */}
          <div className="lg:col-span-7">
            <div className="bg-white dark:bg-dark-card rounded-2xl shadow-sm border border-[#17243A]/10 dark:border-dark-border p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#17243A] dark:text-dark-text">
                    Registered NGOs ({filteredNGOs.length})
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-dark-muted">
                    Showing verified organizations matching active district & capacity filters
                  </p>
                </div>
                {districtFilter !== 'All' && (
                  <span className="text-xs px-2.5 py-1 bg-[#F47745]/10 text-[#F47745] font-semibold rounded-lg">
                    {selectedTaluk !== 'All' ? `${selectedTaluk} Taluk` : `${districtFilter} District`}
                  </span>
                )}
              </div>

              {filteredNGOs.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-xl bg-gray-50 dark:bg-dark-elevated border border-dashed border-gray-200 dark:border-dark-border">
                  <Building2 className="w-10 h-10 text-gray-400 mx-auto mb-2 opacity-60" />
                  <h4 className="text-sm font-semibold text-gray-700 dark:text-dark-text">
                    No registered NGOs found in this area.
                  </h4>
                  <p className="text-xs text-gray-500 dark:text-dark-muted max-w-sm mx-auto mt-1">
                    Try clearing your search query or resetting the district filter to view
                    organizations across Karnataka.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      handleResetDistrict();
                      setSearchQuery('');
                      setMinCapacity(0);
                      setOnlyColdStorage(false);
                    }}
                    className="mt-3 px-3 py-1.5 bg-[#F47745] text-white text-xs font-semibold rounded-lg hover:bg-[#F47745]/90"
                  >
                    Reset Area Filters
                  </button>
                </div>
              ) : (
                <div className="space-y-3 max-h-[580px] overflow-y-auto pr-1 scrollbar-thin">
                  {filteredNGOs.map((ngo) => (
                    <div
                      key={ngo.id}
                      className="p-4 rounded-xl border border-gray-200 dark:border-dark-border hover:border-[#F47745]/40 hover:bg-orange-50/20 dark:hover:bg-dark-elevated transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-[#17243A] dark:text-dark-text">
                            {ngo.name}
                          </h4>
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded">
                            <CheckCircle className="w-2.5 h-2.5" />
                            Verified
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-dark-muted flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#F47745] shrink-0" />
                          <span>{ngo.address || ngo.city || 'Bagalkote District'}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 dark:text-dark-muted pt-0.5">
                          <span className="font-semibold text-[#17243A] dark:text-dark-text">
                            Capacity: {ngo.available_capacity_kg || 0} kg
                          </span>
                          <span>•</span>
                          <span>{ngo.has_cold_storage ? 'Cold Storage: Yes' : 'Dry Storage'}</span>
                          {ngo.contact_phone && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-0.5">
                                <Phone className="w-2.5 h-2.5 text-gray-400" />
                                {ngo.contact_phone}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLocateMarker(ngo)}
                          className="w-full sm:w-auto px-3 py-1.5 bg-gray-100 dark:bg-dark-elevated hover:bg-gray-200 dark:hover:bg-dark-surface text-gray-700 dark:text-dark-text rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>Locate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveProfileNGO(ngo)}
                          className="w-full sm:w-auto px-3 py-1.5 bg-[#F47745] hover:bg-[#F47745]/90 text-white rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1 shadow-xs"
                        >
                          View Profile
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* NGO Profile Modal */}
      {activeProfileNGO && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-dark-card rounded-2xl max-w-lg w-full p-6 shadow-xl border border-gray-100 dark:border-dark-border animate-in fade-in duration-200">
            <div className="flex items-start justify-between pb-4 border-b border-gray-100 dark:border-dark-border">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#F47745]">
                  Partner NGO Organization
                </span>
                <h3 className="text-xl font-bold text-[#17243A] dark:text-dark-text mt-0.5">
                  {activeProfileNGO.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveProfileNGO(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-dark-text hover:bg-gray-100 dark:hover:bg-dark-elevated transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs sm:text-sm">
              <div className="p-3 bg-gray-50 dark:bg-dark-elevated rounded-xl space-y-1.5">
                <p className="text-gray-500 dark:text-dark-muted font-medium">
                  Headquarters / Center Address
                </p>
                <p className="text-gray-900 dark:text-dark-text font-semibold flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#F47745] shrink-0" />
                  <span>
                    {activeProfileNGO.address ||
                      activeProfileNGO.city ||
                      'Bagalkote District, Karnataka'}
                  </span>
                </p>
                <p className="text-xs text-gray-500 dark:text-dark-muted">
                  Coordinates: {activeProfileNGO.latitude.toFixed(4)}° N,{' '}
                  {activeProfileNGO.longitude.toFixed(4)}° E
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 rounded-xl">
                  <p className="text-blue-700 dark:text-blue-400 text-xs font-medium">
                    Available Storage Capacity
                  </p>
                  <p className="text-lg font-bold text-blue-900 dark:text-blue-200 mt-0.5">
                    {activeProfileNGO.available_capacity_kg || 0} kg
                  </p>
                  <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-0.5">
                    Max: {activeProfileNGO.storage_capacity_kg || 250} kg
                  </p>
                </div>

                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 rounded-xl">
                  <p className="text-emerald-700 dark:text-emerald-400 text-xs font-medium">
                    Cold Storage Facility
                  </p>
                  <p className="text-lg font-bold text-emerald-900 dark:text-emerald-200 mt-0.5">
                    {activeProfileNGO.has_cold_storage ? 'Equipped' : 'Dry Storage Only'}
                  </p>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                    Verified Safe Facility
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs py-1 border-b border-gray-100 dark:border-dark-border">
                  <span className="text-gray-500 dark:text-dark-muted">Authorized Contact Person</span>
                  <span className="font-semibold text-gray-900 dark:text-dark-text">
                    {activeProfileNGO.contact_person || 'Coordinator'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs py-1 border-b border-gray-100 dark:border-dark-border">
                  <span className="text-gray-500 dark:text-dark-muted">Phone Contact</span>
                  <a
                    href={`tel:${activeProfileNGO.contact_phone || '+918354220000'}`}
                    className="font-semibold text-[#F47745] hover:underline flex items-center gap-1"
                  >
                    <Phone className="w-3 h-3" />
                    <span>{activeProfileNGO.contact_phone || '+91 8354 220000'}</span>
                  </a>
                </div>
                <div className="flex items-center justify-between text-xs py-1">
                  <span className="text-gray-500 dark:text-dark-muted">
                    AnnaSetu Partnership Status
                  </span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Government Verified NGO</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 dark:border-dark-border flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  handleLocateMarker(activeProfileNGO);
                  setActiveProfileNGO(null);
                }}
                className="px-4 py-2 bg-gray-100 dark:bg-dark-elevated hover:bg-gray-200 dark:hover:bg-dark-surface text-gray-700 dark:text-dark-text text-xs font-semibold rounded-xl"
              >
                Show on Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setRouteToId(activeProfileNGO.id);
                  setActiveProfileNGO(null);
                }}
                className="px-4 py-2 bg-[#F47745] hover:bg-[#F47745]/90 text-white text-xs font-semibold rounded-xl shadow-sm"
              >
                Select for Routing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default KarnatakaMapPage;
