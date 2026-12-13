import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { NGOProfile } from '../types';
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  Search,
  Filter,
  CheckCircle2,
  Loader2,
  Sparkles,
  Navigation,
} from 'lucide-react';

export const ExploreNGOsPage: React.FC = () => {
  const navigate = useNavigate();
  const [ngos, setNgos] = useState<NGOProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTown, setSelectedTown] = useState('all');
  const [coldStorageOnly, setColdStorageOnly] = useState(false);

  useEffect(() => {
    api
      .getMapData({ type: 'ngo' })
      .then(data => {
        setNgos(data.markers || []);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const filteredNgos = ngos.filter(ngo => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      ngo.ngo_name.toLowerCase().includes(q) ||
      (ngo.address && ngo.address.toLowerCase().includes(q)) ||
      (ngo.city && ngo.city.toLowerCase().includes(q));

    const matchesTown =
      selectedTown === 'all' ||
      (ngo.city && ngo.city.toLowerCase().includes(selectedTown.toLowerCase()));

    const matchesColdStorage = !coldStorageOnly || ngo.has_cold_storage;

    return matchesSearch && matchesTown && matchesColdStorage;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 dark:bg-secondary/20 px-3 py-1 rounded-full">
          Verified Civil Society Directory
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-primary dark:text-dark-text font-serif">
          Explore Registered NGOs in Karnataka
        </h1>
        <p className="text-sm sm:text-base text-charcoal/70 dark:text-dark-muted">
          Connect with vetted community charities, orphanages, and food distribution centers across
          Bagalkote and neighboring Karnataka districts.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-dark-card p-4 sm:p-5 rounded-2xl border border-charcoal/10 dark:border-dark-border shadow-soft dark:shadow-dark-soft flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by NGO name, area, or road..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={selectedTown}
            onChange={e => setSelectedTown(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border text-xs sm:text-sm bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text font-medium focus:outline-none"
          >
            <option value="all">All Towns (Bagalkote District)</option>
            <option value="bagalkote">Bagalkote City</option>
            <option value="jamkhandi">Jamkhandi</option>
            <option value="badami">Badami</option>
            <option value="mudhol">Mudhol</option>
            <option value="ilkal">Ilkal</option>
          </select>

          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-charcoal dark:text-dark-text bg-surface dark:bg-dark-bg px-3 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border">
            <input
              type="checkbox"
              checked={coldStorageOnly}
              onChange={e => setColdStorageOnly(e.target.checked)}
              className="w-4 h-4 rounded text-secondary focus:ring-secondary"
            />
            <span>Cold Storage Only</span>
          </label>
        </div>
      </div>

      {/* NGO Cards Grid */}
      {loading ? (
        <div className="min-h-[40vh] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-secondary" />
        </div>
      ) : filteredNgos.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-dark-card rounded-3xl border border-gray-200 dark:border-dark-border">
          <Building2 className="w-12 h-12 text-gray-300 dark:text-dark-muted mx-auto mb-3" />
          <h3 className="text-lg font-bold text-primary dark:text-dark-text font-serif">No Matching NGOs Found</h3>
          <p className="text-xs text-charcoal/60 dark:text-dark-muted mt-1">
            Try adjusting your search criteria or clearing filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredNgos.map(ngo => (
            <div
              key={ngo.id}
              className="bg-white dark:bg-dark-card rounded-3xl p-6 border border-charcoal/10 dark:border-dark-border hover:border-emerald hover:shadow-elevated transition-all flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-emerald/10 text-emerald flex items-center justify-center">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider bg-emerald/10 text-emerald-dark dark:text-emerald-light px-2.5 py-1 rounded-full flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verified</span>
                  </span>
                </div>

                <div>
                  <h3 className="font-bold text-lg text-primary dark:text-dark-text font-serif line-clamp-1">
                    {ngo.ngo_name}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-charcoal/60 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-secondary flex-shrink-0" />
                    <span className="line-clamp-1">{ngo.address || `${ngo.city}, Karnataka`}</span>
                  </div>
                </div>

                {/* Storage Capacity Metric */}
                <div className="bg-surface p-3.5 rounded-2xl border border-gray-100 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Available Capacity:</span>
                    <strong className="text-emerald-dark">{ngo.available_capacity_kg} kg</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Total Facility Size:</span>
                    <strong>{ngo.storage_capacity_kg} kg</strong>
                  </div>
                  {ngo.has_cold_storage && (
                    <div className="pt-1 text-[11px] text-blue-700 font-semibold flex items-center gap-1">
                      <span>✓ Equipped with Refrigeration / Cold Units</span>
                    </div>
                  )}
                </div>

                {/* Contact info */}
                <div className="space-y-1 text-xs text-charcoal/70">
                  {ngo.contact_person && (
                    <div>Contact: <strong>{ngo.contact_person}</strong></div>
                  )}
                  {ngo.contact_phone && (
                    <div className="flex items-center gap-1 text-primary font-medium">
                      <Phone className="w-3.5 h-3.5 text-secondary" />
                      <span>{ngo.contact_phone}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-5 mt-5 border-t border-gray-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/map?destLat=${ngo.latitude}&destLng=${ngo.longitude}&destName=${encodeURIComponent(
                        ngo.ngo_name
                      )}&destType=ngo&destAddress=${encodeURIComponent(ngo.address || ngo.city || '')}`
                    )
                  }
                  className="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all text-center flex items-center justify-center gap-1"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Get Directions</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/map?lat=${ngo.latitude}&lon=${ngo.longitude}`)}
                  className="py-2.5 px-3 rounded-xl bg-primary hover:bg-primary-700 text-white text-xs font-bold transition-all text-center flex items-center justify-center gap-1"
                >
                  <MapPin className="w-3.5 h-3.5 text-accent" />
                  <span>Locate</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
