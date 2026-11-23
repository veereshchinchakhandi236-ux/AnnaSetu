import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Donation } from '../types';
import { StatusBadge, VegIndicator } from '../components/common/Badge';
import {
  Utensils,
  MapPin,
  Clock,
  Sparkles,
  Filter,
  PlusCircle,
  Loader2,
  Calendar,
} from 'lucide-react';

export const LiveDonationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [vegOnly, setVegOnly] = useState(false);

  useEffect(() => {
    api
      .getDonations({ available_only: 'false' })
      .then(data => {
        setDonations(data.donations || []);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const filteredDonations = donations.filter(d => {
    const matchesCategory = categoryFilter === 'all' || d.food_category === categoryFilter;
    const matchesVeg = !vegOnly || d.is_vegetarian;
    return matchesCategory && matchesVeg;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 px-3 py-1 rounded-full">
            Real-Time Surplus Feed
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-primary font-serif mt-2">
            Live Food Donations Stream
          </h1>
          <p className="text-sm text-charcoal/70">
            Surplus food packages currently posted across Bagalkote and Karnataka awaiting redistribution.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/register?role=donor')}
          className="px-5 py-3 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-xs shadow-coral transition-all flex items-center gap-2 self-start md:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Post Your Surplus Food</span>
        </button>
      </div>

      {/* Filter Chips */}
      <div className="bg-white p-4 rounded-2xl border border-charcoal/10 shadow-soft flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: 'All Categories' },
            { id: 'cooked_meals', label: 'Cooked Meals' },
            { id: 'bakery', label: 'Bakery & Bread' },
            { id: 'raw_produce', label: 'Vegetables & Fruits' },
            { id: 'dairy', label: 'Dairy & Milk' },
            { id: 'packaged_food', label: 'Packaged Goods' },
          ].map(cat => (
            <button
              type="button"
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                categoryFilter === cat.id
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface border-gray-200 text-charcoal/70 hover:bg-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-charcoal bg-surface px-3 py-1.5 rounded-xl border border-gray-200">
          <input
            type="checkbox"
            checked={vegOnly}
            onChange={e => setVegOnly(e.target.checked)}
            className="w-4 h-4 rounded text-emerald focus:ring-emerald"
          />
          <span>Vegetarian Only</span>
        </label>
      </div>

      {/* Feed Cards Grid */}
      {loading ? (
        <div className="min-h-[40vh] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-secondary" />
        </div>
      ) : filteredDonations.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-gray-200">
          <Utensils className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-primary font-serif">No Donations Found</h3>
          <p className="text-xs text-charcoal/60 mt-1">
            No donations currently match your selected filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDonations.map(item => (
            <div
              key={item.id}
              className="bg-white rounded-3xl p-6 border border-charcoal/10 hover:shadow-elevated transition-all flex flex-col justify-between group"
            >
              <div>
                {item.image_url && (
                  <div className="h-44 rounded-2xl overflow-hidden mb-4 bg-gray-100">
                    <img
                      src={item.image_url}
                      alt={item.food_name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 mb-2">
                  <StatusBadge status={item.status} />
                  <VegIndicator isVegetarian={item.is_vegetarian} />
                </div>

                <h3 className="font-bold text-lg text-primary font-serif line-clamp-1 mb-1">
                  {item.food_name}
                </h3>

                <div className="text-xs text-charcoal/60 mb-3 flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5 text-secondary" />
                  <span>Posted by: <strong>{item.donor_name || 'Donor'}</strong></span>
                </div>

                <div className="bg-surface p-3.5 rounded-2xl border border-gray-100 space-y-1.5 text-xs text-charcoal/80 mb-4">
                  <div className="flex justify-between">
                    <span>Batch Quantity:</span>
                    <strong className="text-secondary">{item.quantity_kg} kg</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Estimated Portions:</span>
                    <strong>~{item.meals_count} meals</strong>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1 border-t border-gray-200/60 text-charcoal/70">
                    <Clock className="w-3.5 h-3.5 text-secondary flex-shrink-0" />
                    <span>
                      Pickup Deadline:{' '}
                      <strong>
                        {new Date(item.pickup_deadline).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-1.5 text-xs text-charcoal/60 mb-2">
                  <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                  <span className="line-clamp-1">{item.pickup_address}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-700 text-white font-bold text-xs transition-all text-center"
                >
                  Sign In to Claim / Accept
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/map?lat=${item.pickup_latitude}&lon=${item.pickup_longitude}`)}
                  className="p-2.5 rounded-xl border border-gray-200 hover:bg-surface text-charcoal"
                  title="View on Map"
                >
                  <MapPin className="w-4 h-4 text-secondary" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
