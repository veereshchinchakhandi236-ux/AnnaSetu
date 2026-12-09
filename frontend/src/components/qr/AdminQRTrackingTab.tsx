import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  QrCode,
  Activity,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Search,
  RefreshCw,
  Eye,
  PlusCircle,
  Loader2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useNotifications } from '../../contexts/NotificationContext';
import { AdminQROverviewResponse, AdminQRRecordSummary } from '../../types';
import { QRTrackingStatusBadge } from './QRCodeCard';
import { TrackingModal } from './TrackingModal';
import { UrgencyBadge } from '../common/Badge';

const DISTRICTS = ['All', 'Bagalkote', 'Belagavi', 'Dharwad', 'Bengaluru Urban', 'Mysuru', 'Vijayapura', 'Kalaburagi'];

export const AdminQRTrackingSection: React.FC = () => {
  const { t } = useTranslation();
  const { lastTrackingUpdate } = useNotifications();
  const [data, setData] = useState<AdminQROverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [delayedOnly, setDelayedOnly] = useState(false);

  // Modal state
  const [inspectingDonationId, setInspectingDonationId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminQROverview({
        search: search || undefined,
        status: statusFilter,
        district: districtFilter === 'All' ? undefined : districtFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        delayed_only: delayedOnly,
      });
      setData(res);
    } catch (err) {
      console.error('Admin QR overview error:', err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, districtFilter, startDate, endDate, delayedOnly]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (lastTrackingUpdate) {
      loadOverview();
    }
  }, [lastTrackingUpdate, loadOverview]);

  const handleGenerateMissingQR = async (donationId: string) => {
    setGeneratingId(donationId);
    try {
      await api.generateDonationQR(donationId);
      await loadOverview();
      setInspectingDonationId(donationId);
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingId(null);
    }
  };

  const stats = data?.stats || {
    total_qr_codes: 0,
    total_donations: 0,
    active_tracking_records: 0,
    completed_deliveries: 0,
    pending_inspections: 0,
    delayed_tracking_count: 0,
  };
  const records: AdminQRRecordSummary[] = data?.records || [];

  return (
    <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft space-y-6 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary bg-secondary/10 px-2.5 py-0.5 rounded-full">
            {t('qr.adminBadge', 'QR Traceability & Safety')}
          </span>
          <h3 className="text-xl font-bold text-primary dark:text-dark-text font-serif mt-1.5 flex items-center gap-2">
            <QrCode className="w-5 h-5 text-secondary" />
            <span>{t('qr.adminManagementTitle', 'QR Tracking Management')}</span>
          </h3>
          <p className="text-xs text-charcoal/60 dark:text-dark-muted mt-0.5">
            {t(
              'qr.adminManagementSubtitle',
              'Monitor generated QR codes, real-time food handover timelines, inspection status, and tracking delays.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="px-4 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-elevated text-xs font-bold text-primary dark:text-dark-text hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-1.5 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('qr.refresh', 'Refresh')}</span>
        </button>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-200/70 dark:border-dark-border">
          <div className="flex items-center justify-between text-[11px] font-semibold text-charcoal/60 dark:text-dark-muted mb-1">
            <span>{t('qr.totalQrGenerated', 'QR Codes Generated')}</span>
            <QrCode className="w-3.5 h-3.5 text-primary dark:text-secondary" />
          </div>
          <div className="text-2xl font-extrabold text-primary dark:text-dark-text font-serif">
            {stats.total_qr_codes}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-200/70 dark:border-dark-border">
          <div className="flex items-center justify-between text-[11px] font-semibold text-charcoal/60 dark:text-dark-muted mb-1">
            <span>{t('qr.activeTracking', 'Active Tracking')}</span>
            <Activity className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-blue-700 dark:text-blue-400 font-serif">
            {stats.active_tracking_records}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-200/70 dark:border-dark-border">
          <div className="flex items-center justify-between text-[11px] font-semibold text-charcoal/60 dark:text-dark-muted mb-1">
            <span>{t('qr.completedDeliveries', 'Completed Deliveries')}</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald" />
          </div>
          <div className="text-2xl font-extrabold text-emerald font-serif">
            {stats.completed_deliveries}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-200/70 dark:border-dark-border">
          <div className="flex items-center justify-between text-[11px] font-semibold text-charcoal/60 dark:text-dark-muted mb-1">
            <span>{t('qr.pendingInspections', 'Pending Inspections')}</span>
            <Clock className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 font-serif">
            {stats.pending_inspections}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-200/70 dark:border-dark-border col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-charcoal/60 dark:text-dark-muted mb-1">
            <span>{t('qr.trackingDelays', 'Tracking Delays')}</span>
            <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
          </div>
          <div className="text-2xl font-extrabold text-red-600 dark:text-red-400 font-serif">
            {stats.delayed_tracking_count}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-200/70 dark:border-dark-border text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-charcoal/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('qr.searchPlaceholder', 'Search Donation ID, QR ID, food or NGO...')}
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card text-charcoal dark:text-dark-text"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card text-charcoal dark:text-dark-text font-semibold"
        >
          <option value="all">{t('qr.allStatuses', 'All Tracking Statuses')}</option>
          <option value="generated">QR Generated</option>
          <option value="matched">NGO Matched</option>
          <option value="accepted">NGO Accepted</option>
          <option value="in_transit">In Transit</option>
          <option value="inspected">Inspected</option>
          <option value="delivered">Delivered</option>
          <option value="received">NGO Received</option>
          <option value="expired">Expired</option>
        </select>

        <select
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card text-charcoal dark:text-dark-text font-semibold"
        >
          {DISTRICTS.map((d) => (
            <option key={d} value={d}>
              {d === 'All' ? t('qr.allLocations', 'All Districts') : d}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          aria-label="From Date"
          className="px-2.5 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card text-charcoal dark:text-dark-text"
        />

        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          aria-label="To Date"
          className="px-2.5 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card text-charcoal dark:text-dark-text"
        />

        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card cursor-pointer font-semibold">
          <input
            type="checkbox"
            checked={delayedOnly}
            onChange={(e) => setDelayedOnly(e.target.checked)}
            className="rounded text-secondary focus:ring-secondary"
          />
          <span>{t('qr.delaysOnly', 'Delays Only')}</span>
        </label>
      </div>

      {/* History Table */}
      <div className="overflow-x-auto">
        {loading && records.length === 0 ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-charcoal/60 dark:text-dark-muted">
            <Loader2 className="w-5 h-5 animate-spin text-secondary" />
            <span>{t('common.loading', 'Loading...')}</span>
          </div>
        ) : records.length === 0 ? (
          <p className="text-center py-8 text-xs text-charcoal/60 dark:text-dark-muted">
            {t('qr.noMatchingRecords', 'No donation tracking records match these filters.')}
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-surface dark:bg-dark-elevated text-charcoal/70 dark:text-dark-muted uppercase tracking-wider font-semibold border-b border-gray-100 dark:border-dark-border">
              <tr>
                <th className="px-4 py-3 rounded-l-xl">QR / Donation ID</th>
                <th className="px-4 py-3">Food Batch</th>
                <th className="px-4 py-3">Location &amp; Parties</th>
                <th className="px-4 py-3">Tracking Status</th>
                <th className="px-4 py-3">Inspection</th>
                <th className="px-4 py-3">Scans / Delays</th>
                <th className="px-4 py-3 rounded-r-xl">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
              {records.map((rec) => (
                <tr key={rec.donation_id} className="hover:bg-surface/40 dark:hover:bg-dark-elevated/40">
                  <td className="px-4 py-3">
                    <div className="font-mono font-bold text-primary dark:text-dark-text">
                      {rec.qr_code_id || t('qr.notGeneratedYet', 'Pending Auto-QR')}
                    </div>
                    <div className="text-[10px] font-mono text-charcoal/50 dark:text-dark-muted truncate max-w-[140px]">
                      {rec.donation_id}
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <div className="font-bold text-primary dark:text-dark-text">{rec.food_name}</div>
                    <div className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                      {rec.quantity_kg} kg • {rec.meals_count} meals
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <div className="font-semibold text-charcoal dark:text-dark-text">{rec.district}</div>
                    <div className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                      {rec.donor_organization} → {rec.ngo_organization || 'Unassigned'}
                    </div>
                  </td>

                  <td className="px-4 py-3 space-y-1">
                    <QRTrackingStatusBadge status={rec.tracking_status} />
                    <div>
                      <UrgencyBadge urgency={rec.urgency_level} remainingMinutes={rec.remaining_minutes} />
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        rec.human_inspection_status === 'inspected_accepted'
                          ? 'bg-emerald/15 text-emerald'
                          : rec.human_inspection_status === 'inspected_rejected'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {rec.human_inspection_status === 'inspected_accepted'
                        ? 'Inspected OK'
                        : rec.human_inspection_status === 'inspected_rejected'
                        ? 'Rejected'
                        : 'Pending'}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <div className="font-semibold text-charcoal dark:text-dark-text">
                      {rec.scan_count} scans ({rec.events_count} events)
                    </div>
                    {rec.delay_reason && (
                      <div className="text-[10px] text-red-600 dark:text-red-400 font-semibold mt-0.5">
                        {rec.delay_reason}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {rec.qr_generated ? (
                        <button
                          type="button"
                          onClick={() => setInspectingDonationId(rec.donation_id)}
                          className="px-3 py-1.5 rounded-lg bg-primary dark:bg-secondary text-white font-bold text-[11px] inline-flex items-center gap-1 hover:opacity-95"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{t('qr.viewTrackBtn', 'Track & QR')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={generatingId === rec.donation_id}
                          onClick={() => handleGenerateMissingQR(rec.donation_id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald text-white font-bold text-[11px] inline-flex items-center gap-1 hover:opacity-95 disabled:opacity-50"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>{t('qr.generateQrBtn', 'Generate QR')}</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <TrackingModal
        isOpen={Boolean(inspectingDonationId)}
        onClose={() => setInspectingDonationId(null)}
        donationId={inspectingDonationId}
      />
    </div>
  );
};
