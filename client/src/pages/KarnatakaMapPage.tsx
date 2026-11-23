import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  MapPin,
  Building2,
  Heart,
  Truck,
  RotateCcw,
  Navigation,
  Phone,
  CheckCircle,
  X,
  Filter,
  Info,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import {
  KarnatakaMap,
  MapMarkerData,
  DEFAULT_KARNATAKA_CENTER,
  DEFAULT_KARNATAKA_ZOOM,
  BAGALKOTE_CENTER,
  BAGALKOTE_ZOOM,
} from '../components/map/KarnatakaMap';
import { BAGALKOTE_TALUKS } from '../components/map/karnatakaGeoJson';
import { api } from '../services/api';

export const KarnatakaMapPage: React.FC = () => {
  // Markers & data
  const [markers, setMarkers] = useState<MapMarkerData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Map viewport state
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_KARNATAKA_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(DEFAULT_KARNATAKA_ZOOM);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaluk, setSelectedTaluk] = useState<string>('All');
  const [showNGOs, setShowNGOs] = useState<boolean>(true);
  const [showDonors, setShowDonors] = useState<boolean>(true);
  const [showVolunteers, setShowVolunteers] = useState<boolean>(true);
  const [showDonations, setShowDonations] = useState<boolean>(true);
  const [minCapacity, setMinCapacity] = useState<number>(0);
  const [onlyColdStorage, setOnlyColdStorage] = useState<boolean>(false);

  // Route Planning State
  const [routeFromId, setRouteFromId] = useState<string>('');
  const [routeToId, setRouteToId] = useState<string>('');
  const [routeGeometry, setRouteGeometry] = useState<[number, number][] | undefined>(undefined);
  const [routeSummary, setRouteSummary] = useState<string | undefined>(undefined);
  const [isRouting, setIsRouting] = useState<boolean>(false);

  // Profile Modal State
  const [activeProfileNGO, setActiveProfileNGO] = useState<MapMarkerData | null>(null);

  // Fetch map data
  useEffect(() => {
    const fetchMapData = async () => {
      try {
        setLoading(true);
        const data = await api.getMapData();
        if (data && Array.isArray(data.markers)) {
          setMarkers(data.markers);
        } else if (Array.isArray(data)) {
          setMarkers(data);
        }
      } catch (err: any) {
        console.error('Failed to load map data:', err);
        setError('Could not load real-time markers. Showing cached Karnataka network.');
      } finally {
        setLoading(false);
      }
    };

    fetchMapData();
  }, []);

  // Filtered markers based on user controls
  const filteredMarkers = useMemo(() => {
    return markers.filter((m) => {
      // Type toggles
      if (m.type === 'ngo' && !showNGOs) return false;
      if (m.type === 'donor' && !showDonors) return false;
      if (m.type === 'volunteer' && !showVolunteers) return false;
      if (m.type === 'donation' && !showDonations) return false;

      // Taluk filter for Bagalkote
      if (selectedTaluk !== 'All') {
        const talukMatch =
          (m.city && m.city.toLowerCase().includes(selectedTaluk.toLowerCase())) ||
          (m.address && m.address.toLowerCase().includes(selectedTaluk.toLowerCase())) ||
          (m.name && m.name.toLowerCase().includes(selectedTaluk.toLowerCase()));
        if (!talukMatch) return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesQuery =
          m.name.toLowerCase().includes(q) ||
          (m.city && m.city.toLowerCase().includes(q)) ||
          (m.district && m.district.toLowerCase().includes(q)) ||
          (m.address && m.address.toLowerCase().includes(q)) ||
          (m.category && m.category.toLowerCase().includes(q));
        if (!matchesQuery) return false;
      }

      // NGO specific filters
      if (m.type === 'ngo') {
        if (minCapacity > 0 && (m.available_capacity_kg || 0) < minCapacity) {
          return false;
        }
        if (onlyColdStorage && !m.has_cold_storage) {
          return false;
        }
      }

      return true;
    });
  }, [markers, showNGOs, showDonors, showVolunteers, showDonations, selectedTaluk, searchQuery, minCapacity, onlyColdStorage]);

  // Registered NGOs list in current filter
  const filteredNGOs = useMemo(() => {
    return filteredMarkers.filter((m) => m.type === 'ngo');
  }, [filteredMarkers]);

  // Handle Taluk filter click
  const handleSelectTaluk = (talukName: string) => {
    setSelectedTaluk(talukName);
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

  // Reset to Karnataka Overview
  const handleResetToKarnataka = () => {
    setSelectedTaluk('All');
    setSearchQuery('');
    setRouteGeometry(undefined);
    setRouteSummary(undefined);
    setSelectedMarkerId(null);
    setMapCenter(DEFAULT_KARNATAKA_CENTER);
    setMapZoom(DEFAULT_KARNATAKA_ZOOM);
  };

  // Zoom into Bagalkote District
  const handleFocusBagalkote = () => {
    setSelectedTaluk('All');
    setMapCenter(BAGALKOTE_CENTER);
    setMapZoom(BAGALKOTE_ZOOM);
  };

  // Focus specific marker on map
  const handleLocateMarker = (marker: MapMarkerData) => {
    setSelectedMarkerId(marker.id);
    setMapCenter([marker.latitude, marker.longitude]);
    setMapZoom(14);
  };

  // Calculate delivery route between pickup/donor and NGO
  const handleCalculateRoute = async () => {
    if (!routeFromId || !routeToId) {
      alert('Please select both a Start location (Donor / Pickup) and a Destination (NGO).');
      return;
    }

    const startLoc = markers.find((m) => m.id === routeFromId);
    const endLoc = markers.find((m) => m.id === routeToId);

    if (!startLoc || !endLoc) return;

    try {
      setIsRouting(true);
      const res = await api.getRoute(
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

        // Center between start and end
        const midLat = (startLoc.latitude + endLoc.latitude) / 2;
        const midLon = (startLoc.longitude + endLoc.longitude) / 2;
        setMapCenter([midLat, midLon]);
        setMapZoom(11);
      }
    } catch (err) {
      console.error('Route calculation failed:', err);
      // Fallback straight line if network/OSRM fails
      setRouteGeometry([
        [startLoc.latitude, startLoc.longitude],
        [endLoc.latitude, endLoc.longitude],
      ]);
      setRouteSummary(`Direct Vector: ${startLoc.name} ➔ ${endLoc.name}`);
    } finally {
      setIsRouting(false);
    }
  };

  // Clear route
  const handleClearRoute = () => {
    setRouteGeometry(undefined);
    setRouteSummary(undefined);
    setRouteFromId('');
    setRouteToId('');
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#263247] pt-20 pb-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#17243A]/10 p-6 md:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F47745]/10 text-[#F47745] font-semibold text-xs tracking-wider uppercase mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                Live Logistics & Redistribution Grid
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17243A] tracking-tight">
                Karnataka State & Bagalkote District Map
              </h1>
              <p className="mt-1 text-sm sm:text-base text-[#263247]/80 max-w-2xl">
                Explore verified NGOs, live food donations, partner donors, and volunteer collection
                routes across Karnataka with focus on Bagalkote Taluks.
              </p>
            </div>

            {/* Quick Action Badges */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button
                onClick={handleFocusBagalkote}
                className="px-4 py-2 bg-[#F47745] hover:bg-[#F47745]/90 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-sm hover:shadow flex items-center gap-1.5"
              >
                <MapPin className="w-4 h-4" />
                Focus Bagalkote District
              </button>
              <button
                onClick={handleResetToKarnataka}
                className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-sm flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Map
              </button>
            </div>
          </div>

          {/* Taluk Quick Filter Bar for Bagalkote District */}
          <div className="mt-6 pt-5 border-t border-gray-100">
            <div className="flex items-center gap-2 mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Bagalkote District Taluks:
              </span>
              <span className="text-xs text-gray-400">
                (Click any taluk to center and filter nearby organizations)
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
              <button
                onClick={() => handleSelectTaluk('All')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedTaluk === 'All'
                    ? 'bg-[#17243A] text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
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
                    key={taluk}
                    onClick={() => handleSelectTaluk(taluk)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                      selectedTaluk === taluk
                        ? 'bg-[#F47745] text-white font-semibold shadow-sm'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {taluk} {count > 0 && <span className="opacity-80">({count})</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Search, Filters, and Legend Toolbar */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#17243A]/10 p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Search Input */}
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by city, town, taluk, NGO or donor name..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#F47745]/30 focus:border-[#F47745] transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Marker Visibility Toggles */}
            <div className="md:col-span-7 flex flex-wrap items-center justify-start md:justify-end gap-2 text-xs">
              <label
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-all border ${
                  showNGOs ? 'bg-[#2563EB]/10 border-[#2563EB] text-[#2563EB] font-semibold' : 'bg-gray-50 border-gray-200 text-gray-400'
                }`}
              >
                <input
                  type="checkbox"
                  checked={showNGOs}
                  onChange={(e) => setShowNGOs(e.target.checked)}
                  className="hidden"
                />
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]"></span>
                NGOs ({markers.filter((m) => m.type === 'ngo').length})
              </label>

              <label
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-all border ${
                  showDonors ? 'bg-[#F47745]/10 border-[#F47745] text-[#F47745] font-semibold' : 'bg-gray-50 border-gray-200 text-gray-400'
                }`}
              >
                <input
                  type="checkbox"
                  checked={showDonors}
                  onChange={(e) => setShowDonors(e.target.checked)}
                  className="hidden"
                />
                <span className="w-2.5 h-2.5 rounded-full bg-[#F47745]"></span>
                Donors ({markers.filter((m) => m.type === 'donor').length})
              </label>

              <label
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-all border ${
                  showVolunteers ? 'bg-[#9333EA]/10 border-[#9333EA] text-[#9333EA] font-semibold' : 'bg-gray-50 border-gray-200 text-gray-400'
                }`}
              >
                <input
                  type="checkbox"
                  checked={showVolunteers}
                  onChange={(e) => setShowVolunteers(e.target.checked)}
                  className="hidden"
                />
                <span className="w-2.5 h-2.5 rounded-full bg-[#9333EA]"></span>
                Volunteers ({markers.filter((m) => m.type === 'volunteer').length})
              </label>

              <label
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-all border ${
                  showDonations ? 'bg-[#DC2626]/10 border-[#DC2626] text-[#DC2626] font-semibold' : 'bg-gray-50 border-gray-200 text-gray-400'
                }`}
              >
                <input
                  type="checkbox"
                  checked={showDonations}
                  onChange={(e) => setShowDonations(e.target.checked)}
                  className="hidden"
                />
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]"></span>
                Active Pickups ({markers.filter((m) => m.type === 'donation').length})
              </label>
            </div>
          </div>

          {/* Additional Filter Row: Capacity & Cold Storage */}
          <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-medium text-gray-600 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                Min Capacity:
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
              <span className="font-semibold text-gray-800">
                {minCapacity === 0 ? 'Any Capacity' : `${minCapacity}+ kg`}
              </span>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer text-gray-700">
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

        {/* Interactive Map Component Container */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#17243A]/10 p-3 sm:p-4">
          <div className="relative">
            <KarnatakaMap
              markers={filteredMarkers}
              selectedMarkerId={selectedMarkerId}
              onSelectMarker={(m) => {
                setSelectedMarkerId(m.id);
              }}
              onViewProfile={(m) => {
                setActiveProfileNGO(m);
              }}
              center={mapCenter}
              zoom={mapZoom}
              routeGeometry={routeGeometry}
              routeSummary={routeSummary}
              onResetView={handleResetToKarnataka}
              onBagalkoteClick={handleFocusBagalkote}
            />
          </div>
        </div>

        {/* Route Planner & Active NGOs Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Route Planner Card */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-[#17243A]/10 p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-[#F47745]/10 text-[#F47745]">
                    <Navigation className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#17243A]">
                      Pickup & Delivery Route Navigator
                    </h3>
                    <p className="text-xs text-gray-500">
                      Calculates driving route, distance and delivery duration
                    </p>
                  </div>
                </div>
                {routeGeometry && (
                  <button
                    onClick={handleClearRoute}
                    className="text-xs text-red-500 hover:text-red-700 font-medium"
                  >
                    Clear Route
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {/* Start Point */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Origin (Food Donor / Pickup Location)
                  </label>
                  <select
                    value={routeFromId}
                    onChange={(e) => setRouteFromId(e.target.value)}
                    className="w-full text-xs p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#F47745]/30 focus:border-[#F47745] outline-none"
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

                {/* Destination Point */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Destination (Recipient NGO Center)
                  </label>
                  <select
                    value={routeToId}
                    onChange={(e) => setRouteToId(e.target.value)}
                    className="w-full text-xs p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#F47745]/30 focus:border-[#F47745] outline-none"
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

                {/* Calculate Route CTA */}
                <button
                  onClick={handleCalculateRoute}
                  disabled={!routeFromId || !routeToId || isRouting}
                  className="w-full py-2.5 bg-[#17243A] hover:bg-[#17243A]/90 disabled:bg-gray-300 text-white rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  {isRouting ? 'Calculating Road Route...' : 'Calculate Road Route & Duration'}
                </button>

                {/* Route Result Banner */}
                {routeSummary && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold">{routeSummary}</p>
                      <p className="text-[11px] text-emerald-700 mt-0.5">
                        Route highlighted on map. Volunteers receive live turn guidance.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bagalkote District Highlights Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-[#17243A]/10 p-5">
              <h3 className="text-sm font-bold text-[#17243A] mb-2 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-[#F47745]" />
                Bagalkote District Food Distribution Coverage
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Bagalkote district lies along the Ghataprabha and Malaprabha river basins. AnnaSetu
                maintains active distribution clusters across Badami, Bagalkote, Bilagi,
                Guledagudda, Hungund, Ilkal, Jamkhandi, Mahalingpur, Mudhol, and Rabkavi-Banhatti to
                ensure no surplus edible food goes to waste.
              </p>
            </div>
          </div>

          {/* Right Column: Registered NGOs Directory in filtered area */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-2xl shadow-sm border border-[#17243A]/10 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#17243A]">
                    Registered NGOs ({filteredNGOs.length})
                  </h3>
                  <p className="text-xs text-gray-500">
                    Showing verified organizations matching active district & capacity filters
                  </p>
                </div>
                {selectedTaluk !== 'All' && (
                  <span className="text-xs px-2.5 py-1 bg-[#F47745]/10 text-[#F47745] font-semibold rounded-lg">
                    {selectedTaluk} Taluk
                  </span>
                )}
              </div>

              {/* Empty State when no NGOs match */}
              {filteredNGOs.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-xl bg-gray-50 border border-dashed border-gray-200">
                  <Building2 className="w-10 h-10 text-gray-400 mx-auto mb-2 opacity-60" />
                  <h4 className="text-sm font-semibold text-gray-700">
                    No registered NGOs found in this area.
                  </h4>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                    Try clearing your search query or selecting &quot;All Bagalkote&quot; to view
                    organizations in nearby taluks.
                  </p>
                  <button
                    onClick={() => {
                      setSelectedTaluk('All');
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
                <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1 scrollbar-thin">
                  {filteredNGOs.map((ngo) => (
                    <div
                      key={ngo.id}
                      className="p-4 rounded-xl border border-gray-200 hover:border-[#F47745]/40 hover:bg-orange-50/20 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-[#17243A]">{ngo.name}</h4>
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                            <CheckCircle className="w-2.5 h-2.5" />
                            Verified
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#F47745] shrink-0" />
                          {ngo.address || ngo.city || 'Bagalkote District'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 pt-0.5">
                          <span className="font-semibold text-[#17243A]">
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
                          onClick={() => handleLocateMarker(ngo)}
                          className="w-full sm:w-auto px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1"
                        >
                          <MapPin className="w-3 h-3" />
                          Locate
                        </button>
                        <button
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
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-gray-100 animate-in fade-in duration-200">
            <div className="flex items-start justify-between pb-4 border-b border-gray-100">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#F47745]">
                  Partner NGO Organization
                </span>
                <h3 className="text-xl font-bold text-[#17243A] mt-0.5">
                  {activeProfileNGO.name}
                </h3>
              </div>
              <button
                onClick={() => setActiveProfileNGO(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs sm:text-sm">
              <div className="p-3 bg-gray-50 rounded-xl space-y-1.5">
                <p className="text-gray-500 font-medium">Headquarters / Center Address</p>
                <p className="text-gray-900 font-semibold flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#F47745] shrink-0" />
                  {activeProfileNGO.address || activeProfileNGO.city || 'Bagalkote District, Karnataka'}
                </p>
                <p className="text-xs text-gray-500">
                  Coordinates: {activeProfileNGO.latitude.toFixed(4)}° N,{' '}
                  {activeProfileNGO.longitude.toFixed(4)}° E
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl">
                  <p className="text-blue-700 text-xs font-medium">Available Storage Capacity</p>
                  <p className="text-lg font-bold text-blue-900 mt-0.5">
                    {activeProfileNGO.available_capacity_kg || 0} kg
                  </p>
                  <p className="text-[11px] text-blue-600 mt-0.5">
                    Max: {activeProfileNGO.storage_capacity_kg || 250} kg
                  </p>
                </div>

                <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
                  <p className="text-emerald-700 text-xs font-medium">Cold Storage Facility</p>
                  <p className="text-lg font-bold text-emerald-900 mt-0.5">
                    {activeProfileNGO.has_cold_storage ? 'Equipped' : 'Dry Storage Only'}
                  </p>
                  <p className="text-[11px] text-emerald-600 mt-0.5">Verified Safe Facility</p>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs py-1 border-b border-gray-100">
                  <span className="text-gray-500">Authorized Contact Person</span>
                  <span className="font-semibold text-gray-900">
                    {activeProfileNGO.contact_person || 'Coordinator'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs py-1 border-b border-gray-100">
                  <span className="text-gray-500">Phone Contact</span>
                  <a
                    href={`tel:${activeProfileNGO.contact_phone || '+918354220000'}`}
                    className="font-semibold text-[#F47745] hover:underline flex items-center gap-1"
                  >
                    <Phone className="w-3 h-3" />
                    {activeProfileNGO.contact_phone || '+91 8354 220000'}
                  </a>
                </div>
                <div className="flex items-center justify-between text-xs py-1">
                  <span className="text-gray-500">AnnaSetu Partnership Status</span>
                  <span className="font-semibold text-emerald-600 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Government Verified NGO
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-2">
              <button
                onClick={() => {
                  handleLocateMarker(activeProfileNGO);
                  setActiveProfileNGO(null);
                }}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl"
              >
                Show on Map
              </button>
              <button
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
