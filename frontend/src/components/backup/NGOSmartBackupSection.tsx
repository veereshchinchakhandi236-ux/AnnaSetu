import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  BackupDeliveryAssignment,
  BackupDeliveryRequest,
  NGOVehicle,
} from '../../types';
import { Modal } from '../common/Modal';
import { DeliveryStatusChip, DeliveryTimelineContent } from './DeliveryStatusTimeline';
import { BackupRoutePreviewMap } from './BackupRoutePreviewMap';
import {
  Truck,
  Users,
  Building2,
  ShieldCheck,
  Plus,
  Loader2,
  CheckCircle2,
  XCircle,
  MapPin,
  Clock,
  Navigation,
  AlertTriangle,
  Power,
  Send,
} from 'lucide-react';

interface NGOSmartBackupSectionProps {
  acceptedDonations: any[];
  ngoProfile: any;
  selectedDonationId: string | null;
  onSelectDonationId: (id: string | null) => void;
  onRefreshDashboard: () => Promise<void>;
  onConfirmReceiptForDonation: (donationId: string) => void;
}

export const NGOSmartBackupSection: React.FC<NGOSmartBackupSectionProps> = ({
  acceptedDonations,
  ngoProfile,
  selectedDonationId,
  onSelectDonationId,
  onRefreshDashboard,
  onConfirmReceiptForDonation,
}) => {
  const { t, formatDate } = useLanguage();

  const [backupData, setBackupData] = useState<any>(null);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [vehicles, setVehicles] = useState<NGOVehicle[]>([]);
  const [incomingPartnerReqs, setIncomingPartnerReqs] = useState<BackupDeliveryRequest[]>([]);
  const [outgoingInfo, setOutgoingInfo] = useState<{
    requests: BackupDeliveryRequest[];
    assignments: BackupDeliveryAssignment[];
  }>({ requests: [], assignments: [] });
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Vehicle Modal
  const [showAddVehicleModal, setShowAddVehicleModal] = useState(false);
  const [vehType, setVehType] = useState('Van');
  const [vehReg, setVehReg] = useState('');
  const [vehDriverName, setVehDriverName] = useState('');
  const [vehDriverContact, setVehDriverContact] = useState('');
  const [vehCapacity, setVehCapacity] = useState('150');
  const [vehLocation, setVehLocation] = useState(ngoProfile?.address || ngoProfile?.city || 'Bagalkote');

  // Confirmation dialog before important vehicle/partner assignments
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Track route modal toggle
  const [showTimelineAndRoute, setShowTimelineAndRoute] = useState(true);

  const activeDonationId =
    selectedDonationId ||
    acceptedDonations.find((d) => ['accepted', 'in_transit', 'delivered'].includes(d.status))?.id ||
    null;

  const loadVehiclesAndRequests = async () => {
    try {
      const [vehRes, inRes, outRes] = await Promise.all([
        api.listNGOVehicles().catch(() => ({ vehicles: [], assignments: [] })),
        api.getIncomingBackupRequests().catch(() => []),
        api.getOutgoingBackupRequests().catch(() => ({ requests: [], assignments: [] })),
      ]);
      setVehicles(vehRes.vehicles || []);
      setIncomingPartnerReqs(Array.isArray(inRes) ? inRes : []);
      setOutgoingInfo(outRes || { requests: [], assignments: [] });
    } catch {
      // Keep UI functional
    }
  };

  const loadBackupOptions = async (donationId: string) => {
    setLoadingOptions(true);
    try {
      const data = await api.getBackupOptions(donationId);
      setBackupData(data);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load backup options.' });
    } finally {
      setLoadingOptions(false);
    }
  };

  useEffect(() => {
    loadVehiclesAndRequests();
  }, []);

  useEffect(() => {
    if (activeDonationId) {
      loadBackupOptions(activeDonationId);
    } else {
      setBackupData(null);
    }
  }, [activeDonationId]);

  const refreshAll = async () => {
    await Promise.all([
      loadVehiclesAndRequests(),
      activeDonationId ? loadBackupOptions(activeDonationId) : Promise.resolve(),
      onRefreshDashboard(),
    ]);
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading('add-veh');
    setFeedback(null);
    try {
      await api.createNGOVehicle({
        vehicle_type: vehType,
        registration_number: vehReg,
        driver_name: vehDriverName,
        driver_contact: vehDriverContact,
        capacity_kg: Number(vehCapacity),
        current_location: vehLocation,
      });
      setFeedback({ type: 'success', text: `Vehicle ${vehReg.toUpperCase()} added to your NGO fleet.` });
      setVehReg('');
      setVehDriverName('');
      setVehDriverContact('');
      setShowAddVehicleModal(false);
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to register vehicle.' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleVehicleStatus = async (veh: NGOVehicle) => {
    const nextStatus = veh.availability_status === 'available' ? 'offline' : 'available';
    setActionLoading(veh.id);
    setFeedback(null);
    try {
      await api.updateNGOVehicle(veh.id, { availability_status: nextStatus });
      setFeedback({
        type: 'success',
        text: `Vehicle ${veh.registration_number} marked ${nextStatus.toUpperCase()}.`,
      });
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update vehicle availability.' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleSendRequest = (
    optionType: 'expanded_volunteer' | 'partner_ngo' | 'delivery_partner',
    targetProviderId: string,
    targetLabel: string,
    targetVehicleId?: string
  ) => {
    if (!activeDonationId) return;
    setConfirmDialog({
      title: 'Confirm Backup Delivery Request',
      description: `Send pickup request to ${targetLabel}? They must explicitly accept before assignment is confirmed.`,
      onConfirm: async () => {
        setActionLoading(`${optionType}-${targetProviderId}`);
        setFeedback(null);
        try {
          await api.sendBackupRequest({
            donationId: activeDonationId,
            optionType,
            targetProviderId,
            targetVehicleId,
          });
          setFeedback({
            type: 'success',
            text: `Backup request sent to ${targetLabel}. Awaiting confirmation.`,
          });
          await refreshAll();
        } catch (err: any) {
          setFeedback({ type: 'error', text: err.message || 'Failed to dispatch backup request.' });
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const handleAssignOwnVehicle = (veh: NGOVehicle) => {
    if (!activeDonationId) return;
    setConfirmDialog({
      title: 'Confirm NGO-Owned Vehicle Dispatch',
      description: `Confirm assigning ${veh.vehicle_type} (${veh.registration_number}), Driver: ${veh.driver_name} (${veh.driver_contact}) to collect this donation?`,
      onConfirm: async () => {
        setActionLoading(`assign-${veh.id}`);
        setFeedback(null);
        try {
          await api.assignNGOVehicle({
            donationId: activeDonationId,
            vehicleId: veh.id,
            confirmed: true,
          });
          setFeedback({
            type: 'success',
            text: `NGO vehicle ${veh.registration_number} assigned for pickup!`,
          });
          await refreshAll();
        } catch (err: any) {
          setFeedback({ type: 'error', text: err.message || 'Failed to assign vehicle.' });
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const handleAssignmentProgress = async (
    assignmentId: string,
    status: 'pickup_started' | 'food_collected' | 'in_transit' | 'delivered' | 'failed'
  ) => {
    let failureReason: string | undefined;
    if (status === 'failed') {
      const input = prompt('Please enter the reason delivery could not be completed:');
      if (!input) return;
      failureReason = input;
    }

    setActionLoading(`prog-${assignmentId}`);
    setFeedback(null);
    try {
      await api.updateBackupAssignmentStatus(assignmentId, { status, failureReason });
      setFeedback({ type: 'success', text: `Delivery status updated to ${status.replace('_', ' ')}.` });
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update assignment status.' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleRespondPartnerRequest = async (reqId: string, action: 'accept' | 'reject') => {
    let reason: string | undefined;
    if (action === 'reject') {
      reason = prompt('Reason for declining transportation request (optional):') || 'Vehicle unavailable';
    }
    setActionLoading(reqId);
    setFeedback(null);
    try {
      await api.respondBackupRequest(reqId, action, reason);
      setFeedback({
        type: 'success',
        text:
          action === 'accept'
            ? 'Partner NGO transportation accepted! Pickup & route details added.'
            : 'Partner NGO transportation request declined.',
      });
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to respond to request.' });
    } finally {
      setActionLoading(null);
    }
  };

  const activeAssign: BackupDeliveryAssignment | null = backupData?.active_assignment || null;
  const activeDonationObj = backupData?.donation;
  const assistingAssignments = (outgoingInfo.assignments || []).filter(
    (a) =>
      a.assignment_method === 'partner_ngo' &&
      a.assisting_ngo_id === ngoProfile?.id &&
      !['confirmed', 'cancelled', 'failed'].includes(a.status)
  );

  return (
    <div id="smart-backup-section" className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft space-y-6 transition-colors">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 dark:border-dark-border pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold mb-1.5 border border-amber-200 dark:border-amber-800">
            <Truck className="w-3.5 h-3.5" />
            <span>4-Tier Resilient Food Logistics</span>
          </div>
          <h3 className="text-xl font-bold font-serif text-primary dark:text-dark-text">
            {t('backup.title', 'Smart Backup Delivery')}
          </h3>
          <p className="text-xs text-charcoal/65 dark:text-dark-muted mt-0.5">
            {t(
              'backup.subtitle',
              'Coordinate nearby/surrounding volunteers, your own NGO vehicles, partner NGOs, or verified delivery partners when no volunteer is available.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {acceptedDonations.length > 0 && (
            <select
              value={activeDonationId || ''}
              onChange={(e) => onSelectDonationId(e.target.value || null)}
              className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-elevated text-xs font-semibold text-primary dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-secondary/40"
            >
              {acceptedDonations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.food_name} ({d.quantity_kg} kg) — {d.delivery_status || d.status}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowAddVehicleModal(true)}
            className="px-4 py-2 rounded-xl bg-primary dark:bg-secondary text-white font-bold text-xs shadow-soft flex items-center gap-1.5 hover:opacity-95 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('backup.addVehicle', 'Add NGO Vehicle')}</span>
          </button>
        </div>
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
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* NGO Vehicle Fleet Management Strip */}
      <div className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-primary dark:text-dark-text flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-secondary" />
            <span>Your NGO Vehicle Fleet ({vehicles.length})</span>
          </h4>
          <span className="text-[11px] text-charcoal/60 dark:text-dark-muted">
            Only vehicles belonging to {ngoProfile?.ngo_name}
          </span>
        </div>

        {vehicles.length === 0 ? (
          <p className="text-xs text-charcoal/60 dark:text-dark-muted">
            No NGO vehicles registered yet. Click <strong>Add NGO Vehicle</strong> to register your van or transport vehicle for emergency backups.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {vehicles.map((veh) => (
              <div
                key={veh.id}
                className="p-3.5 rounded-2xl bg-white dark:bg-dark-card border border-gray-100 dark:border-dark-border space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-xs text-primary dark:text-dark-text">
                    {veh.vehicle_type} • {veh.registration_number}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      veh.availability_status === 'available'
                        ? 'bg-emerald/10 text-emerald-dark dark:text-emerald-300'
                        : veh.availability_status === 'assigned'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'bg-gray-100 text-gray-600 dark:bg-dark-elevated dark:text-dark-muted'
                    }`}
                  >
                    {veh.availability_status.toUpperCase()}
                  </span>
                </div>
                <div className="text-[11px] text-charcoal/70 dark:text-dark-muted space-y-0.5">
                  <div>
                    Driver: <strong>{veh.driver_name}</strong> ({veh.driver_contact})
                  </div>
                  <div>
                    Capacity: <strong>{veh.capacity_kg} kg</strong> • Location: {veh.current_location}
                  </div>
                </div>
                {veh.availability_status !== 'assigned' && (
                  <button
                    type="button"
                    disabled={actionLoading === veh.id}
                    onClick={() => handleToggleVehicleStatus(veh)}
                    className="w-full py-1.5 rounded-xl border border-gray-200 dark:border-dark-border text-[11px] font-semibold hover:bg-surface dark:hover:bg-dark-elevated flex items-center justify-center gap-1"
                  >
                    <Power className="w-3 h-3" />
                    <span>
                      {veh.availability_status === 'available' ? 'Mark Offline' : 'Mark Available'}
                    </span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Incoming Partner NGO Transportation Requests (when another NGO asks THIS NGO for vehicle help) */}
      {(incomingPartnerReqs.some((r) => r.status === 'pending') || assistingAssignments.length > 0) && (
        <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
            <Building2 className="w-4 h-4" />
            <span>Partner NGO Transportation Assistance</span>
          </h4>
          {incomingPartnerReqs
            .filter((r) => r.status === 'pending')
            .map((reqItem) => (
              <div
                key={reqItem.id}
                className="p-3.5 rounded-xl bg-white dark:bg-dark-card border border-indigo-100 dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-primary dark:text-dark-text">
                    {reqItem.accepting_ngo?.ngo_name || 'Partner NGO'} requests transport for{' '}
                    {reqItem.donation?.food_name} ({reqItem.donation?.quantity_kg} kg)
                  </div>
                  <div className="text-[11px] text-charcoal/70 dark:text-dark-muted">
                    Pickup: {reqItem.donation?.pickup_address} • Est. {reqItem.distance_km} km (~{reqItem.estimated_travel_mins} mins)
                  </div>
                  <div className="text-[10px] text-emerald-dark dark:text-emerald-300 font-medium">
                    Donation ownership &amp; receipt confirmation remains with {reqItem.accepting_ngo?.ngo_name}.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={actionLoading === reqItem.id}
                    onClick={() => handleRespondPartnerRequest(reqItem.id, 'reject')}
                    className="px-3 py-1.5 rounded-xl border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50 flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionLoading === reqItem.id}
                    onClick={() => handleRespondPartnerRequest(reqItem.id, 'accept')}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald text-white text-xs font-bold hover:bg-emerald-dark flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Accept Transport</span>
                  </button>
                </div>
              </div>
            ))}

          {assistingAssignments.map((a) => (
            <div
              key={a.id}
              className="p-3.5 rounded-xl bg-white dark:bg-dark-card border border-emerald/25 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-primary dark:text-dark-text">
                  Assisting Delivery Assignment ({a.vehicle_registration}) — Status: {a.status.replace('_', ' ').toUpperCase()}
                </span>
                <div className="flex flex-wrap gap-2">
                  {a.status === 'assigned' && (
                    <button
                      type="button"
                      onClick={() => handleAssignmentProgress(a.id, 'pickup_started')}
                      className="px-3 py-1.5 rounded-xl bg-primary text-white text-[11px] font-bold"
                    >
                      Start Pickup
                    </button>
                  )}
                  {a.status === 'pickup_started' && (
                    <button
                      type="button"
                      onClick={() => handleAssignmentProgress(a.id, 'food_collected')}
                      className="px-3 py-1.5 rounded-xl bg-secondary text-white text-[11px] font-bold"
                    >
                      Confirm Collection
                    </button>
                  )}
                  {a.status === 'food_collected' && (
                    <button
                      type="button"
                      onClick={() => handleAssignmentProgress(a.id, 'in_transit')}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-[11px] font-bold"
                    >
                      In Transit
                    </button>
                  )}
                  {a.status === 'in_transit' && (
                    <button
                      type="button"
                      onClick={() => handleAssignmentProgress(a.id, 'delivered')}
                      className="px-3 py-1.5 rounded-xl bg-emerald text-white text-[11px] font-bold"
                    >
                      Complete Delivery
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Selected Donation Backup Dispatch Console */}
      {!activeDonationId ? (
        <div className="p-6 rounded-2xl bg-surface dark:bg-dark-elevated text-center text-xs text-charcoal/65 dark:text-dark-muted">
          Accept a donation above to view real-time nearby volunteers and 4-tier Smart Backup Delivery options.
        </div>
      ) : loadingOptions && !backupData ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-charcoal/60">
          <Loader2 className="w-5 h-5 animate-spin text-secondary" />
          <span>Evaluating nearby volunteers &amp; backup logistics...</span>
        </div>
      ) : backupData ? (
        <div className="space-y-5">
          {/* Status Banner & Active Assignment Controls */}
          <div className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-charcoal/10 dark:border-dark-border flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm text-primary dark:text-dark-text">
                  {activeDonationObj?.food_name} ({activeDonationObj?.quantity_kg} kg)
                </span>
                <DeliveryStatusChip
                  status={activeDonationObj?.delivery_status || 'Searching for Volunteer'}
                  backupMode={activeDonationObj?.backup_mode}
                />
              </div>
              <p className="text-[11px] text-charcoal/65 dark:text-dark-muted">
                Pickup: {activeDonationObj?.pickup_address} • Recommended Priority:{' '}
                <strong className="text-secondary uppercase">
                  {String(backupData.recommended_priority || '').replace('_', ' ')}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeAssign &&
                activeAssign.assignment_method === 'ngo_vehicle' &&
                !['delivered', 'confirmed', 'failed', 'cancelled'].includes(activeAssign.status) && (
                  <>
                    {activeAssign.status === 'assigned' && (
                      <button
                        type="button"
                        disabled={actionLoading === `prog-${activeAssign.id}`}
                        onClick={() => handleAssignmentProgress(activeAssign.id, 'pickup_started')}
                        className="px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold"
                      >
                        Start Pickup
                      </button>
                    )}
                    {activeAssign.status === 'pickup_started' && (
                      <button
                        type="button"
                        disabled={actionLoading === `prog-${activeAssign.id}`}
                        onClick={() => handleAssignmentProgress(activeAssign.id, 'food_collected')}
                        className="px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-bold"
                      >
                        Confirm Collection
                      </button>
                    )}
                    {activeAssign.status === 'food_collected' && (
                      <button
                        type="button"
                        disabled={actionLoading === `prog-${activeAssign.id}`}
                        onClick={() => handleAssignmentProgress(activeAssign.id, 'in_transit')}
                        className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
                      >
                        Mark In Transit
                      </button>
                    )}
                    {activeAssign.status === 'in_transit' && (
                      <button
                        type="button"
                        disabled={actionLoading === `prog-${activeAssign.id}`}
                        onClick={() => handleAssignmentProgress(activeAssign.id, 'delivered')}
                        className="px-3.5 py-2 rounded-xl bg-emerald text-white text-xs font-bold"
                      >
                        Complete Delivery
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={actionLoading === `prog-${activeAssign.id}`}
                      onClick={() => handleAssignmentProgress(activeAssign.id, 'failed')}
                      className="px-3 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50"
                    >
                      Report Failed
                    </button>
                  </>
                )}

              {(activeDonationObj?.status === 'delivered' ||
                activeAssign?.status === 'delivered') &&
                activeDonationObj?.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => onConfirmReceiptForDonation(activeDonationObj.id)}
                    className="px-4 py-2 rounded-xl bg-emerald text-white text-xs font-bold shadow-soft flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm Receipt &amp; Generate Certificate</span>
                  </button>
                )}

              <button
                type="button"
                onClick={() => setShowTimelineAndRoute(!showTimelineAndRoute)}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border text-xs font-semibold hover:bg-white dark:hover:bg-dark-card"
              >
                {showTimelineAndRoute ? 'Hide Map & Timeline' : 'Track Route & Timeline'}
              </button>
            </div>
          </div>

          {activeDonationObj?.status === 'expired' && (
            <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>
                This donation expired prior to collection. Backup vehicle and partner assignments are disabled for food safety.
              </span>
            </div>
          )}

          {/* 4 Backup Option Cards */}
          {!activeAssign && activeDonationObj?.status === 'accepted' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* OPTION 1: Nearby & Surrounding Volunteers */}
              <div className="p-4 rounded-2xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-primary dark:text-dark-text">
                        Option 1: Nearby &amp; Surrounding Volunteers
                      </h5>
                      <p className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                        Primary ({backupData.config?.primary_volunteer_radius_km} km) &amp; Bagalkote Focus Towns ({backupData.config?.expanded_volunteer_radius_km} km)
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface dark:bg-dark-elevated">
                    {(backupData.options?.nearby_volunteers?.length || 0) +
                      (backupData.options?.expanded_volunteers?.length || 0)}{' '}
                    Found
                  </span>
                </div>

                {backupData.options?.nearby_volunteers?.length === 0 &&
                backupData.options?.expanded_volunteers?.length === 0 ? (
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl">
                    No available registered volunteers in nearby or surrounding towns right now. Choose Option 2, 3, or 4 below.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {[
                      ...(backupData.options?.nearby_volunteers || []).map((x: any) => ({ ...x, tierLabel: 'Nearby' })),
                      ...(backupData.options?.expanded_volunteers || []).map((x: any) => ({ ...x, tierLabel: 'Surrounding Town' })),
                    ].map((item: any) => (
                      <div
                        key={item.volunteer.id}
                        className="p-3 rounded-xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border flex items-center justify-between gap-2"
                      >
                        <div className="text-[11px] space-y-0.5 min-w-0">
                          <div className="font-bold text-primary dark:text-dark-text truncate">
                            {item.volunteer.full_name} ({item.volunteer.city})
                          </div>
                          <div className="text-charcoal/65 dark:text-dark-muted">
                            {item.tierLabel} • {item.volunteer.vehicle_type} • {item.distance_km} km • Est. ~{item.estimated_arrival_mins} mins
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={actionLoading === `expanded_volunteer-${item.volunteer.id}`}
                          onClick={() =>
                            handleSendRequest(
                              'expanded_volunteer',
                              item.volunteer.id,
                              `${item.volunteer.full_name} (${item.volunteer.city})`
                            )
                          }
                          className="px-3 py-1.5 rounded-xl bg-secondary text-white text-[11px] font-bold flex items-center gap-1 flex-shrink-0"
                        >
                          <Send className="w-3 h-3" />
                          <span>Request</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* OPTION 2: Accepting NGO's Own Vehicle */}
              <div className="p-4 rounded-2xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-primary/10 dark:bg-secondary/15 text-primary dark:text-secondary flex items-center justify-center">
                      <Truck className="w-4 h-4" />
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-primary dark:text-dark-text">
                        Option 2: NGO-Owned Vehicle
                      </h5>
                      <p className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                        Dispatch your own verified organization vehicle &amp; driver
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface dark:bg-dark-elevated">
                    {backupData.options?.ngo_vehicles?.filter((v: any) => v.is_eligible).length || 0} Eligible
                  </span>
                </div>

                {backupData.options?.ngo_vehicles?.length === 0 ? (
                  <p className="text-xs text-charcoal/60 dark:text-dark-muted bg-surface dark:bg-dark-elevated p-3 rounded-xl">
                    You have no registered vehicles. Click <strong>Add NGO Vehicle</strong> above to register one.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {backupData.options?.ngo_vehicles?.map((item: any) => (
                      <div
                        key={item.vehicle.id}
                        className="p-3 rounded-xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border flex items-center justify-between gap-2"
                      >
                        <div className="text-[11px] space-y-0.5 min-w-0">
                          <div className="font-bold text-primary dark:text-dark-text truncate">
                            {item.vehicle.vehicle_type} • {item.vehicle.registration_number}
                          </div>
                          <div className="text-charcoal/65 dark:text-dark-muted">
                            Driver: {item.vehicle.driver_name} • Cap: {item.vehicle.capacity_kg} kg • Est. {item.distance_km} km (~{item.estimated_arrival_mins} mins)
                          </div>
                          {!item.is_eligible && (
                            <div className="text-[10px] text-red-600 font-semibold">{item.ineligible_reason}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={!item.is_eligible || actionLoading === `assign-${item.vehicle.id}`}
                          onClick={() => handleAssignOwnVehicle(item.vehicle)}
                          className="px-3 py-1.5 rounded-xl bg-primary dark:bg-secondary disabled:opacity-40 text-white text-[11px] font-bold flex-shrink-0"
                        >
                          Assign Vehicle
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* OPTION 3: Partner NGO Transportation */}
              <div className="p-4 rounded-2xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald/10 text-emerald flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-primary dark:text-dark-text">
                        Option 3: Partner NGO Transportation
                      </h5>
                      <p className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                        Request transport help from nearby verified partner NGOs (you retain donation ownership)
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface dark:bg-dark-elevated">
                    {backupData.options?.partner_ngos?.length || 0} Ready
                  </span>
                </div>

                {backupData.options?.partner_ngos?.length === 0 ? (
                  <p className="text-xs text-charcoal/60 dark:text-dark-muted bg-surface dark:bg-dark-elevated p-3 rounded-xl">
                    No nearby verified partner NGOs have an idle vehicle with sufficient capacity right now.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {backupData.options?.partner_ngos?.map((item: any) => {
                      const topVeh = item.available_vehicles?.[0];
                      return (
                        <div
                          key={item.ngo.id}
                          className="p-3 rounded-xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border flex items-center justify-between gap-2"
                        >
                          <div className="text-[11px] space-y-0.5 min-w-0">
                            <div className="font-bold text-primary dark:text-dark-text truncate">
                              {item.ngo.ngo_name} ({item.ngo.city})
                            </div>
                            <div className="text-charcoal/65 dark:text-dark-muted">
                              {topVeh?.vehicle_type} ({topVeh?.registration_number}, {topVeh?.capacity_kg} kg) • Est. {item.distance_km} km (~{item.estimated_arrival_mins} mins)
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!topVeh || actionLoading === `partner_ngo-${item.ngo.id}`}
                            onClick={() =>
                              handleSendRequest(
                                'partner_ngo',
                                item.ngo.id,
                                `${item.ngo.ngo_name} (${topVeh.registration_number})`,
                                topVeh?.id
                              )
                            }
                            className="px-3 py-1.5 rounded-xl bg-emerald text-white text-[11px] font-bold flex-shrink-0"
                          >
                            Request Assist
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* OPTION 4: Verified Delivery Partner */}
              <div className="p-4 rounded-2xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-primary dark:text-dark-text">
                        Option 4: Verified Delivery Partner
                      </h5>
                      <p className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                        Admin-verified commercial fleet partners (explicit acceptance required)
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface dark:bg-dark-elevated">
                    {backupData.options?.delivery_partners?.length || 0} Verified
                  </span>
                </div>

                {backupData.options?.delivery_partners?.length === 0 ? (
                  <p className="text-xs text-charcoal/60 dark:text-dark-muted bg-surface dark:bg-dark-elevated p-3 rounded-xl">
                    No verified delivery partners are currently available with required vehicle capacity.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {backupData.options?.delivery_partners?.map((item: any) => {
                      const topVeh = item.available_vehicles?.[0];
                      return (
                        <div
                          key={item.partner.id}
                          className="p-3 rounded-xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border flex items-center justify-between gap-2"
                        >
                          <div className="text-[11px] space-y-0.5 min-w-0">
                            <div className="font-bold text-primary dark:text-dark-text truncate">
                              {item.partner.organization_name} ({item.partner.current_location})
                            </div>
                            <div className="text-charcoal/65 dark:text-dark-muted">
                              {topVeh?.vehicle_type} ({topVeh?.registration_number}, {topVeh?.capacity_kg} kg) • Est. {item.distance_km} km (~{item.estimated_arrival_mins} mins)
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!topVeh || actionLoading === `delivery_partner-${item.partner.id}`}
                            onClick={() =>
                              handleSendRequest(
                                'delivery_partner',
                                item.partner.id,
                                `${item.partner.organization_name} (${topVeh.registration_number})`,
                                topVeh?.id
                              )
                            }
                            className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-[11px] font-bold flex-shrink-0"
                          >
                            Request Partner
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Map & Timeline */}
          {showTimelineAndRoute && activeDonationObj && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-white dark:bg-dark-card border border-gray-100 dark:border-dark-border">
                <BackupRoutePreviewMap
                  pickup={{
                    lat: activeDonationObj.pickup_latitude,
                    lon: activeDonationObj.pickup_longitude,
                    label: activeDonationObj.pickup_address,
                  }}
                  delivery={
                    ngoProfile
                      ? {
                          lat: ngoProfile.latitude,
                          lon: ngoProfile.longitude,
                          label: ngoProfile.ngo_name,
                        }
                      : undefined
                  }
                  provider={
                    activeAssign?.provider_latitude && activeAssign?.provider_longitude
                      ? {
                          lat: activeAssign.provider_latitude,
                          lon: activeAssign.provider_longitude,
                          label: activeAssign.provider_name,
                          roleLabel: activeAssign.assignment_method.replace('_', ' '),
                        }
                      : undefined
                  }
                />
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-dark-card border border-gray-100 dark:border-dark-border space-y-2">
                <h5 className="text-xs font-bold text-primary dark:text-dark-text uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-secondary" />
                  <span>Delivery Status Timeline</span>
                </h5>
                <DeliveryTimelineContent donationId={activeDonationId} compact />
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Add NGO Vehicle Modal */}
      <Modal
        isOpen={showAddVehicleModal}
        onClose={() => setShowAddVehicleModal(false)}
        title="Register NGO-Owned Vehicle"
      >
        <form onSubmit={handleAddVehicle} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Vehicle Type *</label>
              <select
                value={vehType}
                onChange={(e) => setVehType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              >
                <option value="Van">Cargo Van / Tempo</option>
                <option value="Pickup Truck">Mini Pickup Truck</option>
                <option value="Insulated Van">Insulated Food Van</option>
                <option value="Car">Car / SUV</option>
                <option value="Auto Carrier">Three-Wheeler Carrier</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Registration Number *</label>
              <input
                type="text"
                required
                value={vehReg}
                onChange={(e) => setVehReg(e.target.value)}
                placeholder="e.g. KA29-G-1024"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Driver Name *</label>
              <input
                type="text"
                required
                value={vehDriverName}
                onChange={(e) => setVehDriverName(e.target.value)}
                placeholder="Driver full name"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Driver Contact Number *</label>
              <input
                type="tel"
                required
                value={vehDriverContact}
                onChange={(e) => setVehDriverContact(e.target.value)}
                placeholder="+91 98450 12345"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Capacity (kg) *</label>
              <input
                type="number"
                required
                min={10}
                max={5000}
                value={vehCapacity}
                onChange={(e) => setVehCapacity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Current Base Location *</label>
              <input
                type="text"
                required
                value={vehLocation}
                onChange={(e) => setVehLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-dark-border">
            <button
              type="button"
              onClick={() => setShowAddVehicleModal(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 dark:border-dark-border font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading === 'add-veh'}
              className="px-5 py-2 rounded-xl bg-emerald text-white font-bold"
            >
              {actionLoading === 'add-veh' ? 'Saving...' : 'Save Vehicle'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirmation Dialog */}
      <Modal
        isOpen={Boolean(confirmDialog)}
        onClose={() => setConfirmDialog(null)}
        title={confirmDialog?.title || 'Confirm Action'}
        maxWidth="md"
      >
        {confirmDialog && (
          <div className="space-y-4 text-xs">
            <p className="text-charcoal/80 dark:text-dark-muted leading-relaxed">
              {confirmDialog.description}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-dark-border font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  await fn();
                }}
                className="px-5 py-2 rounded-xl bg-secondary text-white font-bold shadow-soft"
              >
                Confirm &amp; Proceed
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
