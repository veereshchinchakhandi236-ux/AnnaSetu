import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import { Modal } from '../common/Modal';
import { DeliveryStatusChip } from './DeliveryStatusTimeline';
import { BackupRoutePreviewMap } from './BackupRoutePreviewMap';
import {
  Truck,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  Settings,
  RefreshCw,
  MapPin,
  FileText,
} from 'lucide-react';

export const AdminBackupMonitoringSection: React.FC = () => {
  const { t, formatDate } = useLanguage();
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Configurable thresholds
  const [primaryRadius, setPrimaryRadius] = useState('25');
  const [expandedRadius, setExpandedRadius] = useState('85');
  const [waitTimeout, setWaitTimeout] = useState('15');

  // Manual Reassignment Modal
  const [reassignDonation, setReassignDonation] = useState<any>(null);
  const [reassignOptions, setReassignOptions] = useState<any>(null);
  const [loadingReassignOpts, setLoadingReassignOpts] = useState(false);

  // Active Assignment Route Preview Modal
  const [previewAssignment, setPreviewAssignment] = useState<any>(null);

  const loadOverview = async () => {
    try {
      const data = await api.getAdminBackupOverview();
      setOverview(data);
      if (data?.config) {
        setPrimaryRadius(String(data.config.primary_volunteer_radius_km ?? 25));
        setExpandedRadius(String(data.config.expanded_volunteer_radius_km ?? 85));
        setWaitTimeout(String(data.config.volunteer_wait_timeout_mins ?? 15));
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load backup monitoring overview.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleVerifyPartner = async (
    partnerId: string,
    status: 'verified' | 'rejected' | 'suspended',
    orgName: string
  ) => {
    const note =
      status === 'verified'
        ? 'Approved after reviewing registration & vehicle credentials'
        : prompt(`Enter reason for setting "${orgName}" to ${status}:`) || `${status} by Admin`;

    setActionLoading(partnerId);
    setFeedback(null);
    try {
      await api.verifyDeliveryPartner(partnerId, status, note);
      setFeedback({
        type: 'success',
        text: `Delivery partner ${orgName} updated to ${status.toUpperCase()}.`,
      });
      await loadOverview();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Verification update failed.' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading('config');
    setFeedback(null);
    try {
      await api.updateBackupConfig({
        primary_volunteer_radius_km: Number(primaryRadius),
        expanded_volunteer_radius_km: Number(expandedRadius),
        volunteer_wait_timeout_mins: Number(waitTimeout),
      });
      setFeedback({ type: 'success', text: 'Backup search radii & timeout thresholds saved.' });
      await loadOverview();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update backup config.' });
    } finally {
      setActionLoading(null);
    }
  };

  const openReassignModal = async (donationId: string, foodName: string) => {
    setReassignDonation({ id: donationId, food_name: foodName });
    setLoadingReassignOpts(true);
    try {
      const opts = await api.getBackupOptions(donationId);
      setReassignOptions(opts);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load reassignment options.' });
      setReassignDonation(null);
    } finally {
      setLoadingReassignOpts(false);
    }
  };

  const handleExecuteReassign = async (
    method: 'ngo_vehicle' | 'partner_ngo' | 'delivery_partner' | 'reopen_volunteer_search',
    providerId?: string,
    vehicleId?: string
  ) => {
    if (!reassignDonation) return;
    setActionLoading('reassign');
    setFeedback(null);
    try {
      await api.adminReassignBackupDelivery({
        donationId: reassignDonation.id,
        method,
        providerId,
        vehicleId,
        notes: 'Admin manual reassignment action',
      });
      setFeedback({
        type: 'success',
        text: `Manual reassignment initiated (${method.replace('_', ' ')}) for "${reassignDonation.food_name}".`,
      });
      setReassignDonation(null);
      await loadOverview();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to reassign delivery.' });
    } finally {
      setActionLoading(null);
    }
  };

  if (loading && !overview) {
    return (
      <div className="bg-white dark:bg-dark-card rounded-3xl p-8 border border-charcoal/5 dark:border-dark-border flex items-center justify-center gap-2 text-xs">
        <Loader2 className="w-5 h-5 animate-spin text-secondary" />
        <span>Loading Smart Backup Delivery Monitoring...</span>
      </div>
    );
  }

  const stats = overview?.stats || {};
  const alerts = overview?.alerts || [];
  const partners = overview?.delivery_partners || [];
  const ngoVehicles = overview?.ngo_vehicles || [];
  const assignments = overview?.assignments || [];

  return (
    <div id="admin-backup-monitoring" className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft space-y-6 transition-colors">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 dark:border-dark-border pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
            Admin Control Tower
          </span>
          <h3 className="text-xl font-bold font-serif text-primary dark:text-dark-text flex items-center gap-2">
            <Truck className="w-5 h-5 text-secondary" />
            <span>{t('backup.adminMonitoringTitle', 'Smart Backup Delivery Monitoring')}</span>
          </h3>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-dark-border text-xs font-bold flex items-center gap-1.5 hover:bg-surface dark:hover:bg-dark-elevated self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Backup Status</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald/10 border-emerald/25 text-emerald-dark dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* 6 Summary Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Requests', val: stats.total_backup_requests ?? 0, tone: 'text-primary dark:text-dark-text' },
          { label: 'Pending', val: stats.pending_requests ?? 0, tone: 'text-amber-600' },
          { label: 'Accepted', val: stats.accepted_requests ?? 0, tone: 'text-blue-600' },
          { label: 'Completed', val: stats.completed_deliveries ?? 0, tone: 'text-emerald' },
          { label: 'Failed', val: stats.failed_deliveries ?? 0, tone: 'text-red-600' },
          { label: 'Unassigned Donations', val: stats.unassigned_donations ?? 0, tone: 'text-secondary' },
        ].map((card) => (
          <div
            key={card.label}
            className="p-3.5 rounded-2xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border"
          >
            <span className="text-[11px] font-semibold text-charcoal/60 dark:text-dark-muted block">
              {card.label}
            </span>
            <p className={`text-2xl font-extrabold font-serif mt-1 ${card.tone}`}>{card.val}</p>
          </div>
        ))}
      </div>

      {/* Live Alerts & Configurable Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-primary dark:text-dark-text flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Active Backup Alerts ({alerts.length})</span>
          </h4>
          {alerts.length === 0 ? (
            <p className="text-xs text-charcoal/60 dark:text-dark-muted">
              No urgent unassigned donations or delivery failures requiring admin intervention right now.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {alerts.map((al: any, i: number) => (
                <div
                  key={`${al.donation_id}-${al.type}-${i}`}
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                    al.severity === 'critical'
                      ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                      : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  <div>
                    <div className="font-bold">
                      {al.food_name} ({al.ngo_name || 'Accepted NGO'})
                    </div>
                    <div className="text-[11px] mt-0.5">{al.message}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openReassignModal(al.donation_id, al.food_name)}
                    className="px-3 py-1.5 rounded-xl bg-primary text-white text-[11px] font-bold flex-shrink-0"
                  >
                    Manual Reassign
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-5 p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border space-y-3 text-xs"
        >
          <h4 className="text-xs font-bold uppercase tracking-wider text-primary dark:text-dark-text flex items-center gap-1.5">
            <Settings className="w-4 h-4 text-secondary" />
            <span>Search Radius &amp; Timeout Settings</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Primary Radius (km)</label>
              <input
                type="number"
                min={5}
                max={200}
                value={primaryRadius}
                onChange={(e) => setPrimaryRadius(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Expanded Radius (km)</label>
              <input
                type="number"
                min={10}
                max={500}
                value={expandedRadius}
                onChange={(e) => setExpandedRadius(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Wait Timeout (mins)</label>
              <input
                type="number"
                min={1}
                max={120}
                value={waitTimeout}
                onChange={(e) => setWaitTimeout(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={actionLoading === 'config'}
            className="w-full py-2 rounded-xl bg-primary dark:bg-secondary text-white font-bold text-xs"
          >
            {actionLoading === 'config' ? 'Saving...' : 'Save Dispatch Thresholds'}
          </button>
        </form>
      </div>

      {/* Delivery Partner Verification Queue */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-primary dark:text-dark-text font-serif flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald" />
          <span>Delivery Partner Verification Queue &amp; Directory ({partners.length})</span>
        </h4>
        {partners.length === 0 ? (
          <div className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated text-xs text-charcoal/60 dark:text-dark-muted">
            No commercial delivery partners registered yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-100 dark:border-dark-border text-[11px] uppercase text-charcoal/50 dark:text-dark-muted">
                  <th className="py-2.5 pr-3">Organization &amp; Owner</th>
                  <th className="py-2.5 px-3">Service Areas &amp; Fleet</th>
                  <th className="py-2.5 px-3">Verification Docs</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Admin Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-dark-border">
                {partners.map((p: any) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-3">
                      <div className="font-bold text-primary dark:text-dark-text">{p.organization_name}</div>
                      <div className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                        Owner: {p.owner_name} • {p.contact_number}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[11px]">
                      <div>{(p.service_locations || []).join(', ') || p.current_location}</div>
                      <div className="text-charcoal/60 dark:text-dark-muted">
                        {(p.vehicles || []).length} vehicles • Completed: {p.total_deliveries_completed || 0}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-mono bg-surface dark:bg-dark-elevated px-2 py-1 rounded">
                        <FileText className="w-3 h-3" />
                        {(p.verification_documents || []).join(', ') || 'None'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          p.verification_status === 'verified'
                            ? 'bg-emerald/10 text-emerald-dark dark:text-emerald-300'
                            : p.verification_status === 'pending'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                        }`}
                      >
                        {p.verification_status}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {p.verification_status !== 'verified' && (
                          <button
                            type="button"
                            disabled={actionLoading === p.id}
                            onClick={() => handleVerifyPartner(p.id, 'verified', p.organization_name)}
                            className="px-2.5 py-1 rounded-lg bg-emerald text-white font-bold text-[11px]"
                          >
                            Approve
                          </button>
                        )}
                        {p.verification_status !== 'rejected' && p.verification_status !== 'verified' && (
                          <button
                            type="button"
                            disabled={actionLoading === p.id}
                            onClick={() => handleVerifyPartner(p.id, 'rejected', p.organization_name)}
                            className="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 font-bold text-[11px]"
                          >
                            Reject
                          </button>
                        )}
                        {p.verification_status === 'verified' && (
                          <button
                            type="button"
                            disabled={actionLoading === p.id}
                            onClick={() => handleVerifyPartner(p.id, 'suspended', p.organization_name)}
                            className="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 font-bold text-[11px]"
                          >
                            Suspend
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* NGO Vehicles & Backup Delivery Assignments History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-2.5">
          <h4 className="text-sm font-bold text-primary dark:text-dark-text font-serif">
            Registered NGO Vehicles ({ngoVehicles.length})
          </h4>
          {ngoVehicles.length === 0 ? (
            <p className="text-xs text-charcoal/60 dark:text-dark-muted p-4 rounded-2xl bg-surface dark:bg-dark-elevated">
              No NGO vehicles registered yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {ngoVehicles.map((v: any) => (
                <div
                  key={v.id}
                  className="p-3 rounded-xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border flex justify-between items-center gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-primary dark:text-dark-text">
                      {v.ngo_name} — {v.registration_number}
                    </div>
                    <div className="text-[11px] text-charcoal/65 dark:text-dark-muted">
                      {v.vehicle_type} • Cap {v.capacity_kg} kg • {v.driver_name}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-dark-card text-[10px] font-bold uppercase">
                    {v.availability_status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-2.5">
          <h4 className="text-sm font-bold text-primary dark:text-dark-text font-serif">
            Backup Delivery Assignments &amp; History ({assignments.length})
          </h4>
          {assignments.length === 0 ? (
            <p className="text-xs text-charcoal/60 dark:text-dark-muted p-4 rounded-2xl bg-surface dark:bg-dark-elevated">
              No backup delivery assignments executed yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {assignments.map((a: any) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-primary dark:text-dark-text">
                      {a.food_name || 'Donation'} ({a.quantity_kg || 0} kg) → {a.accepting_ngo_name}
                    </div>
                    <div className="text-[11px] text-charcoal/65 dark:text-dark-muted">
                      Method: <strong>{a.assignment_method.replace('_', ' ')}</strong> • {a.provider_name} • Est. {a.estimated_distance_km} km
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <DeliveryStatusChip status={a.status} backupMode />
                    <button
                      type="button"
                      onClick={() => setPreviewAssignment(a)}
                      className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-dark-border text-[11px] font-semibold bg-white dark:bg-dark-card"
                    >
                      Route
                    </button>
                    {a.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => openReassignModal(a.donation_id, a.food_name)}
                        className="px-2.5 py-1 rounded-lg bg-secondary text-white text-[11px] font-bold"
                      >
                        Reassign
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Manual Reassign Modal */}
      <Modal
        isOpen={Boolean(reassignDonation)}
        onClose={() => setReassignDonation(null)}
        title={`Admin Manual Reassignment — ${reassignDonation?.food_name || ''}`}
        maxWidth="2xl"
      >
        {loadingReassignOpts ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-secondary" />
            <span>Finding eligible vehicles &amp; verified partners...</span>
          </div>
        ) : reassignOptions ? (
          <div className="space-y-4 text-xs">
            <button
              type="button"
              disabled={actionLoading === 'reassign'}
              onClick={() => handleExecuteReassign('reopen_volunteer_search')}
              className="w-full py-2.5 rounded-xl border border-secondary text-secondary font-bold hover:bg-secondary/5"
            >
              Reopen Volunteer Dispatch Search
            </button>

            <div className="space-y-2">
              <h5 className="font-bold text-primary dark:text-dark-text">Eligible NGO Vehicles</h5>
              {reassignOptions.options?.ngo_vehicles?.filter((v: any) => v.is_eligible).length === 0 ? (
                <p className="text-charcoal/60">No eligible NGO vehicles.</p>
              ) : (
                reassignOptions.options?.ngo_vehicles
                  ?.filter((v: any) => v.is_eligible)
                  .map((item: any) => (
                    <div key={item.vehicle.id} className="p-2.5 rounded-xl bg-surface dark:bg-dark-elevated flex justify-between items-center">
                      <span>
                        {item.vehicle.vehicle_type} ({item.vehicle.registration_number}) — Cap {item.vehicle.capacity_kg} kg
                      </span>
                      <button
                        type="button"
                        disabled={actionLoading === 'reassign'}
                        onClick={() => handleExecuteReassign('ngo_vehicle', item.vehicle.ngo_id, item.vehicle.id)}
                        className="px-3 py-1 rounded-lg bg-primary text-white font-bold text-[11px]"
                      >
                        Assign Directly
                      </button>
                    </div>
                  ))
              )}
            </div>

            <div className="space-y-2">
              <h5 className="font-bold text-primary dark:text-dark-text">Verified Partner NGOs</h5>
              {reassignOptions.options?.partner_ngos?.length === 0 ? (
                <p className="text-charcoal/60">No verified partner NGOs with available vehicles.</p>
              ) : (
                reassignOptions.options?.partner_ngos?.map((item: any) => (
                  <div key={item.ngo.id} className="p-2.5 rounded-xl bg-surface dark:bg-dark-elevated flex justify-between items-center">
                    <span>
                      {item.ngo.ngo_name} ({item.available_vehicles?.[0]?.registration_number}) — {item.distance_km} km
                    </span>
                    <button
                      type="button"
                      disabled={actionLoading === 'reassign'}
                      onClick={() =>
                        handleExecuteReassign('partner_ngo', item.ngo.id, item.available_vehicles?.[0]?.id)
                      }
                      className="px-3 py-1 rounded-lg bg-emerald text-white font-bold text-[11px]"
                    >
                      Dispatch Priority Request
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h5 className="font-bold text-primary dark:text-dark-text">Verified Delivery Partners</h5>
              {reassignOptions.options?.delivery_partners?.length === 0 ? (
                <p className="text-charcoal/60">No verified &amp; available delivery partners.</p>
              ) : (
                reassignOptions.options?.delivery_partners?.map((item: any) => (
                  <div key={item.partner.id} className="p-2.5 rounded-xl bg-surface dark:bg-dark-elevated flex justify-between items-center">
                    <span>
                      {item.partner.organization_name} ({item.available_vehicles?.[0]?.registration_number}) — {item.distance_km} km
                    </span>
                    <button
                      type="button"
                      disabled={actionLoading === 'reassign'}
                      onClick={() =>
                        handleExecuteReassign('delivery_partner', item.partner.id, item.available_vehicles?.[0]?.id)
                      }
                      className="px-3 py-1 rounded-lg bg-amber-600 text-white font-bold text-[11px]"
                    >
                      Dispatch Partner Request
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Assignment Route Preview Modal */}
      <Modal
        isOpen={Boolean(previewAssignment)}
        onClose={() => setPreviewAssignment(null)}
        title={`Backup Route — ${previewAssignment?.provider_name || ''}`}
        maxWidth="2xl"
      >
        {previewAssignment && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-surface dark:bg-dark-elevated">
              <div>
                Food: <strong>{previewAssignment.food_name}</strong> ({previewAssignment.quantity_kg} kg)
              </div>
              <div>
                Estimated Arrival:{' '}
                <strong>
                  {previewAssignment.estimated_arrival_time
                    ? formatDate(previewAssignment.estimated_arrival_time)
                    : 'Calculating...'}
                </strong>
              </div>
            </div>
            {previewAssignment.pickup_latitude && previewAssignment.delivery_latitude ? (
              <BackupRoutePreviewMap
                pickup={{
                  lat: previewAssignment.pickup_latitude,
                  lon: previewAssignment.pickup_longitude,
                  label: previewAssignment.pickup_address,
                }}
                delivery={{
                  lat: previewAssignment.delivery_latitude,
                  lon: previewAssignment.delivery_longitude,
                  label: previewAssignment.accepting_ngo_name,
                }}
                provider={
                  previewAssignment.provider_latitude && previewAssignment.provider_longitude
                    ? {
                        lat: previewAssignment.provider_latitude,
                        lon: previewAssignment.provider_longitude,
                        label: previewAssignment.provider_name,
                        roleLabel: 'Provider',
                      }
                    : undefined
                }
              />
            ) : (
              <p className="text-charcoal/60">Coordinates not available on assignment snapshot.</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
