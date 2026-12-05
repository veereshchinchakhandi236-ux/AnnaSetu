import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Download,
  Filter,
  CheckCircle2,
  Clock,
  Utensils,
  Building2,
  Truck,
  Sparkles,
  Loader2,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts';
import { api } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';

const KARNATAKA_DISTRICTS = [
  'All',
  'Bagalkote',
  'Belagavi',
  'Vijayapura',
  'Dharwad',
  'Gadag',
  'Koppal',
  'Ballari',
  'Vijayanagara',
  'Bengaluru Urban',
  'Mysuru',
  'Kalaburagi',
];

const CHART_COLORS = ['#17243A', '#F47745', '#329B78', '#F4C96B', '#3B82F6', '#8B5CF6'];

export const ImpactPage: React.FC = () => {
  const { formatNumber } = useLanguage();
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [district, setDistrict] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const data = await api.getImpactAnalytics({
        district: district !== 'All' ? district : undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to load impact analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [district, startDate, endDate]);

  const measured = analytics?.measured || {};
  const estimated = analytics?.estimated || {};
  const exportUrl = api.getImpactExportUrl({
    district: district !== 'All' ? district : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  return (
    <div className="min-h-screen bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text py-10 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="bg-primary dark:bg-dark-surface rounded-3xl p-6 sm:p-8 text-white shadow-elevated border border-transparent dark:border-dark-border flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/20 text-accent text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AnnaSetu Impact Intelligence</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold font-serif">
              Verified Food Redistribution Impact
            </h1>
            <p className="text-sm text-gray-300 max-w-2xl">
              Live database analytics separating verified, delivered food rescues from estimated portion totals.
              Cancelled, expired, and uncollected donations are excluded from rescued metrics.
            </p>
          </div>

          <a
            href={exportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-3 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-xs shadow-coral transition-all inline-flex items-center gap-2 self-start md:self-auto shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV Report</span>
          </a>
        </div>

        {/* Filters Toolbar */}
        <div className="bg-white dark:bg-dark-card rounded-2xl p-4 sm:p-5 border border-charcoal/10 dark:border-dark-border shadow-soft flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-bold text-charcoal/70 dark:text-dark-muted">
            <Filter className="w-4 h-4 text-secondary" />
            <span>Filters:</span>
          </div>

          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            aria-label="Filter by District"
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-bg text-xs font-semibold text-charcoal dark:text-dark-text"
          >
            {KARNATAKA_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Karnataka Districts' : `${d} District`}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-charcoal/60 dark:text-dark-muted">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-bg text-xs"
            />
            <span className="text-charcoal/60 dark:text-dark-muted">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-bg text-xs"
            />
          </div>

          {(district !== 'All' || startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setDistrict('All');
                setStartDate('');
                setEndDate('');
              }}
              className="text-xs font-bold text-secondary hover:underline ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="min-h-[40vh] flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-secondary" />
          </div>
        ) : (
          <>
            {/* Measured vs Estimated KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft">
                <div className="flex items-center justify-between text-xs font-semibold text-charcoal/60 dark:text-dark-muted mb-2">
                  <span>Measured Rescued Food</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald/10 text-emerald-dark dark:text-emerald-400 text-[10px] font-bold">
                    MEASURED
                  </span>
                </div>
                <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
                  {formatNumber(measured.measured_rescued_kg || 0)} kg
                </div>
                <p className="text-[11px] text-charcoal/60 dark:text-dark-muted mt-1">
                  {measured.donations_successfully_delivered || 0} of {measured.total_donations_created || 0} created donations delivered
                </p>
              </div>

              <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft">
                <div className="flex items-center justify-between text-xs font-semibold text-charcoal/60 dark:text-dark-muted mb-2">
                  <span>Estimated Meals Served</span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                    ESTIMATED
                  </span>
                </div>
                <div className="text-3xl font-extrabold text-secondary font-serif">
                  ~{formatNumber(estimated.estimated_meals_served || 0)}
                </div>
                <p className="text-[11px] text-charcoal/60 dark:text-dark-muted mt-1">
                  Based on verified delivered batches
                </p>
              </div>

              <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft">
                <div className="flex items-center justify-between text-xs font-semibold text-charcoal/60 dark:text-dark-muted mb-2">
                  <span>Delivery Success Rate</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald" />
                </div>
                <div className="text-3xl font-extrabold text-emerald font-serif">
                  {measured.delivery_success_rate_pct ?? 0}%
                </div>
                <p className="text-[11px] text-charcoal/60 dark:text-dark-muted mt-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>
                    Avg completion:{' '}
                    {measured.avg_delivery_completion_mins != null
                      ? `${measured.avg_delivery_completion_mins} mins`
                      : 'Insufficient completed logs'}
                  </span>
                </p>
              </div>

              <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft">
                <div className="flex items-center justify-between text-xs font-semibold text-charcoal/60 dark:text-dark-muted mb-2">
                  <span>Network Participants</span>
                  <Building2 className="w-4 h-4 text-primary dark:text-secondary" />
                </div>
                <div className="flex items-center gap-4 text-sm font-bold text-primary dark:text-dark-text pt-1">
                  <span className="flex items-center gap-1">
                    <Utensils className="w-3.5 h-3.5 text-secondary" />
                    {measured.participating_donors || 0} Donors
                  </span>
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-emerald" />
                    {measured.verified_ngos || 0} NGOs
                  </span>
                </div>
                <p className="text-[11px] text-charcoal/60 dark:text-dark-muted mt-2 flex items-center gap-1">
                  <Truck className="w-3 h-3 text-violet-500" />
                  <span>{measured.active_volunteers || 0} Active Volunteers</span>
                </p>
              </div>
            </div>

            {estimated.note && (
              <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40 text-xs text-blue-900 dark:text-blue-200 flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>{estimated.note}</span>
              </div>
            )}

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-charcoal/5 dark:border-dark-border shadow-soft space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-primary dark:text-dark-text font-serif flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-secondary" />
                    <span>Monthly Donation vs Rescued Trends (kg)</span>
                  </h3>
                  <span className="text-[11px] text-charcoal/50 dark:text-dark-muted">Live DB Records</span>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics?.monthly_trends || []}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" opacity={0.3} />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="createdKg" name="Posted (kg)" stroke="#94A3B8" strokeWidth={2} />
                      <Line type="monotone" dataKey="rescuedKg" name="Rescued (kg)" stroke="#F47745" strokeWidth={3} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-charcoal/5 dark:border-dark-border shadow-soft space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-primary dark:text-dark-text font-serif">
                    Food Category Distribution (kg)
                  </h3>
                  <span className="text-[11px] text-charcoal/50 dark:text-dark-muted">Posted &amp; Rescued</span>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics?.category_distribution || []}
                        dataKey="created_kg"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {(analytics?.category_distribution || []).map((_: any, idx: number) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* District Breakdown Bar Chart */}
            <div className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-charcoal/5 dark:border-dark-border shadow-soft space-y-4">
              <h3 className="text-base font-bold text-primary dark:text-dark-text font-serif">
                District-wise Activity &amp; Verified NGO Network
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.district_activity || []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" opacity={0.3} />
                    <XAxis dataKey="district" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="rescued_kg" name="Measured Rescued (kg)" fill="#F47745" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="ngos" name="Verified NGOs" fill="#329B78" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="donors" name="Donors" fill="#17243A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
export default ImpactPage;
