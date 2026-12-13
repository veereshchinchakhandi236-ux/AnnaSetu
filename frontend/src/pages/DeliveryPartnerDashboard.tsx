import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNotifications } from '../contexts/NotificationContext';
import { api } from '../services/api';
import { BackupDeliveryAssignment, BackupDeliveryRequest, DeliveryPartnerProfile, PartnerVehicle } from '../types';
import { Modal } from '../components/common/Modal';
import { BackupRoutePreviewMap } from '../components/backup/BackupRoutePreviewMap';
import { DeliveryStatusChip, DeliveryTimelineModal } from '../components/backup/DeliveryStatusTimeline';
import {
  Truck,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  Phone,
  Plus,
  Loader2,
  Power,
  Navigation,
  LocateFixed,
} from 'lucide-react';

export const DeliveryPartnerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t, formatDate } = useLanguage();
  const { lastBackupUpdate } = useNotifications();

  const [data, setData] = useState<{
    partner: DeliveryPartnerProfile;
    is_verified: boolean;
    vehicles: PartnerVehicle[];
    incoming_requests: BackupDeliveryRequest[];
    assignments: BackupDeliveryAssignment[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Vehicle Modal
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [vType, setVType] = useState('Van');
  const [vReg, setVReg] = useState('');
  const [vDriverName, setVDriverName] = useState('');
  const [vDriverContact, setVDriverContact] = useState('');
  const [vCap, setVCap] = useState('200');
  const [vLoc, setVLoc] = useState('Bagalkote');

  // Timeline modal
  const [timelineDonationId, setTimelineDonationId] = useState<string | null>(null);

  const loadDashboard = async () => {
    try {
      const res = await api.getDeliveryPartnerDashboard();
      setData(res);
      if (res?.partner?.current_location) {
        setVLoc(res.partner.current_location);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load delivery partner dashboard.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (lastBackupUpdate) {
      loadDashboard();
    }
  }, [lastBackupUpdate]);

  const handleToggleAvailability = async () => {
    if (!data?.partner) return;
    const next = data.partner.availability_status === 'available' ? 'offline' : 'available';
    setActionLoading('avail');
    try {
      await api.updateDeliveryPartnerAvailability({ availability_status: next });
      setFeedback({ type: 'success', text: `Partner status updated to ${next.toUpperCase()}.` });
      await loadDashboard();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update status.' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleShareLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setActionLoading('gps');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await api.updateDeliveryPartnerAvailability({
            latitude: Number(pos.coords.latitude.toFixed(5)),
            longitude: Number(pos.coords.longitude.toFixed(5)),
          });
          setFeedback({ type: 'success', text: 'Current GPS base coordinates updated.' });
          await loadDashboard();
        } catch (err: any) {
          setFeedback({ type: 'error', text: err.message || 'Location update failed.' });
        } finally {
          setActionLoading(null);
        }
      },
      (err) => {
        setActionLoading(null);
        alert(`Unable to fetch location: ${err.message}`);
      },
      { timeout: 8000 }
    );
  };

  const handleRespondRequest = async (reqId: string, action: 'accept' | 'reject') => {
    let reason: string | undefined;
    if (action === 'reject') {
      reason = prompt('Reason for declining pickup request (optional):') || 'Driver unavailable';
    }
    setActionLoading(reqId);
    setFeedback(null);
    try {
      await api.respondBackupRequest(reqId, action, reason);
      setFeedback({
        type: 'success',
        text:
          action === 'accept'
            ? 'Delivery assignment confirmed! Proceed to pickup location.'
            : 'Delivery request rejected.',
      });
      await loadDashboard();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Unable to process response.' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpdateAssignmentStatus = async (
    assignmentId: string,
    status: 'pickup_started' | 'food_collected' | 'in_transit' | 'delivered' | 'failed'
  ) => {
    let failureReason: string | undefined;
    if (status === 'failed') {
      const input = prompt('Enter reason delivery failed (will alert NGO and Admin immediately):');
      if (!input) return;
      failureReason = input;
    }
    setActionLoading(`assign-${assignmentId}`);
    setFeedback(null);
    try {
      await api.updateBackupAssignmentStatus(assignmentId, { status, failureReason });
      setFeedback({
        type: 'success',
        text: `Delivery status updated to ${status.replace('_', ' ').toUpperCase()}.`,
      });
      await loadDashboard();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update assignment.' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading('add-v');
    setFeedback(null);
    try {
      await api.createPartnerVehicle({
        vehicle_type: vType,
        registration_number: vReg,
        driver_name: vDriverName,
        driver_contact: vDriverContact,
        capacity_kg: Number(vCap),
        current_location: vLoc,
      });
      setVReg('');
      setVDriverName('');
      setVDriverContact('');
      setShowAddVehicle(false);
      setFeedback({ type: 'success', text: 'Vehicle added to your delivery partner fleet.' });
      await loadDashboard();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to add vehicle.' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleVehicle = async (veh: PartnerVehicle) => {
    const next = veh.availability_status === 'available' ? 'offline' : 'available';
    setActionLoading(veh.id);
    try {
      await api.updatePartnerVehicle(veh.id, { availability_status: next });
      await loadDashboard();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update vehicle.' });
    } finally {
      setActionLoading(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-secondary" />
      </div>
    );
  }

  const partner = data?.partner;
  const isVerified = Boolean(data?.is_verified);
  const incomingPending = (data?.incoming_requests || []).filter((r) => r.status === 'pending');
  const activeAssignments = (data?.assignments || []).filter(
    (a) => !['confirmed', 'cancelled', 'failed'].includes(a.status)
  );
  const pastAssignments = (data?.assignments || []).filter((a) =>
    ['confirmed', 'cancelled', 'failed'].includes(a.status)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-charcoal dark:text-dark-text">
      {/* Header Card */}
      <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-bold">
              {t('backup.deliveryPartnerPortal', 'Verified Delivery Partner Portal')}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                partner?.verification_status === 'verified'
                  ? 'bg-emerald/10 text-emerald-dark dark:text-emerald-300'
                  : partner?.verification_status === 'pending'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-red-100 text-red-700'
              }`}
            >
              Verification: {partner?.verification_status}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-serif text-primary dark:text-dark-text">
            {partner?.organization_name || user?.name}
          </h1>
          <p className="text-xs text-charcoal/65 dark:text-dark-muted">
            Owner: {partner?.owner_name} • Service Corridors:{' '}
            {(partner?.service_locations || []).join(', ') || partner?.current_location} • Completed Deliveries:{' '}
            <strong>{partner?.total_deliveries_completed ?? 0}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={actionLoading === 'gps'}
            onClick={handleShareLocation}
            className="px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border text-xs font-semibold flex items-center gap-1.5 hover:bg-surface dark:hover:bg-dark-elevated"
          >
            <LocateFixed className="w-4 h-4 text-secondary" />
            <span>Update Base GPS</span>
          </button>

          <button
            type="button"
            disabled={actionLoading === 'avail'}
            onClick={handleToggleAvailability}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-soft ${
              partner?.availability_status === 'available'
                ? 'bg-emerald text-white'
                : 'bg-gray-200 dark:bg-dark-elevated text-charcoal dark:text-dark-text'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>
              Status: {partner?.availability_status?.toUpperCase()} (Toggle)
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddVehicle(true)}
            className="px-4 py-2.5 rounded-xl bg-primary dark:bg-secondary text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Fleet Vehicle</span>
          </button>
        </div>
      </div>

      {/* Verification Gate Warning */}
      {!isVerified && (
        <div className="p-5 rounded-3xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <h3 className="font-bold text-sm text-amber-900 dark:text-amber-200">
              Account {partner?.verification_status?.toUpperCase()} — Assignments Locked
            </h3>
            <p className="text-amber-800 dark:text-amber-300">
              Only admin-verified delivery partners can receive or accept food rescue delivery requests.{' '}
              {partner?.verification_notes ? `Admin note: ${partner.verification_notes}` : 'An administrator will review your registration documents shortly.'}
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald/10 border-emerald/25 text-emerald-dark dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Incoming Delivery Requests */}
      <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft space-y-4">
        <h2 className="text-lg font-bold font-serif text-primary dark:text-dark-text flex items-center gap-2">
          <Clock className="w-5 h-5 text-secondary" />
          <span>Incoming Backup Delivery Requests ({incomingPending.length})</span>
        </h2>

        {incomingPending.length === 0 ? (
          <p className="text-xs text-charcoal/60 dark:text-dark-muted p-4 rounded-2xl bg-surface dark:bg-dark-elevated">
            {isVerified
              ? 'No incoming backup delivery requests pending right now.'
              : 'Incoming requests will appear here once your partner verification is approved.'}
          </p>
        ) : (
          <div className="space-y-4">
            {incomingPending.map((reqItem) => (
              <div
                key={reqItem.id}
                className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-charcoal/10 dark:border-dark-border space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-bold text-sm text-primary dark:text-dark-text">
                      {reqItem.donation?.food_name} — {reqItem.donation?.quantity_kg} kg ({reqItem.donation?.food_category})
                    </div>
                    <div className="text-xs text-charcoal/70 dark:text-dark-muted space-y-0.5">
                      <div>
                        <MapPin className="w-3.5 h-3.5 inline text-secondary mr-1" />
                        Pickup: {reqItem.donation?.pickup_address}
                      </div>
                      <div>
                        <ShieldCheck className="w-3.5 h-3.5 inline text-emerald mr-1" />
                        Destination NGO: {reqItem.accepting_ngo?.ngo_name} ({reqItem.accepting_ngo?.address})
                      </div>
                      {reqItem.pickup_to_delivery_route && (
                        <div>
                          <Navigation className="w-3.5 h-3.5 inline text-primary mr-1" />
                          Est. Pickup-to-NGO Route: {reqItem.pickup_to_delivery_route.distance_km} km (~{reqItem.pickup_to_delivery_route.duration_mins} mins) • Approach: {reqItem.distance_km} km (~{reqItem.estimated_travel_mins} mins)
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={actionLoading === reqItem.id}
                      onClick={() => handleRespondRequest(reqItem.id, 'reject')}
                      className="px-4 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50 flex items-center gap-1"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading === reqItem.id}
                      onClick={() => handleRespondRequest(reqItem.id, 'accept')}
                      className="px-5 py-2 rounded-xl bg-emerald text-white text-xs font-bold shadow-soft hover:bg-emerald-dark flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Accept &amp; Confirm</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Confirmed Assignments */}
      <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft space-y-4">
        <h2 className="text-lg font-bold font-serif text-primary dark:text-dark-text flex items-center gap-2">
          <Truck className="w-5 h-5 text-emerald" />
          <span>Active Delivery Assignments ({activeAssignments.length})</span>
        </h2>

        {activeAssignments.length === 0 ? (
          <p className="text-xs text-charcoal/60 dark:text-dark-muted p-4 rounded-2xl bg-surface dark:bg-dark-elevated">
            No active pickup assignments right now.
          </p>
        ) : (
          <div className="space-y-6">
            {activeAssignments.map((a) => (
              <div
                key={a.id}
                className="p-5 rounded-2xl bg-surface dark:bg-dark-elevated border border-charcoal/10 dark:border-dark-border space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-primary dark:text-dark-text">
                        {a.donation?.food_name} ({a.donation?.quantity_kg} kg)
                      </span>
                      <DeliveryStatusChip status={a.status} backupMode />
                    </div>
                    <p className="text-xs text-charcoal/70 dark:text-dark-muted">
                      Vehicle: {a.vehicle_type} ({a.vehicle_registration}) • Driver: {a.driver_name} ({a.driver_contact})
                    </p>
                    <p className="text-xs text-charcoal/70 dark:text-dark-muted">
                      Pickup: {a.donation?.pickup_address} → Deliver to: {a.accepting_ngo?.ngo_name} ({a.accepting_ngo?.address})
                    </p>
                    {a.estimated_arrival_time && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                        Estimated Arrival: {formatDate(a.estimated_arrival_time)} ({a.estimated_distance_km} km total route)
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {a.status === 'assigned' && (
                      <button
                        type="button"
                        disabled={actionLoading === `assign-${a.id}`}
                        onClick={() => handleUpdateAssignmentStatus(a.id, 'pickup_started')}
                        className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold"
                      >
                        Start Pickup
                      </button>
                    )}
                    {a.status === 'pickup_started' && (
                      <button
                        type="button"
                        disabled={actionLoading === `assign-${a.id}`}
                        onClick={() => handleUpdateAssignmentStatus(a.id, 'food_collected')}
                        className="px-4 py-2 rounded-xl bg-secondary text-white text-xs font-bold"
                      >
                        Confirm Collection
                      </button>
                    )}
                    {a.status === 'food_collected' && (
                      <button
                        type="button"
                        disabled={actionLoading === `assign-${a.id}`}
                        onClick={() => handleUpdateAssignmentStatus(a.id, 'in_transit')}
                        className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
                      >
                        Mark In Transit
                      </button>
                    )}
                    {a.status === 'in_transit' && (
                      <button
                        type="button"
                        disabled={actionLoading === `assign-${a.id}`}
                        onClick={() => handleUpdateAssignmentStatus(a.id, 'delivered')}
                        className="px-4 py-2 rounded-xl bg-emerald text-white text-xs font-bold"
                      >
                        Confirm Delivered
                      </button>
                    )}
                    {a.status !== 'delivered' && (
                      <button
                        type="button"
                        disabled={actionLoading === `assign-${a.id}`}
                        onClick={() => handleUpdateAssignmentStatus(a.id, 'failed')}
                        className="px-3 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-bold"
                      >
                        Report Failure
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTimelineDonationId(a.donation_id)}
                      className="px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border text-xs font-semibold bg-white dark:bg-dark-card"
                    >
                      Timeline
                    </button>
                  </div>
                </div>

                {a.donation && a.accepting_ngo && (
                  <BackupRoutePreviewMap
                    pickup={{
                      lat: a.donation.pickup_latitude,
                      lon: a.donation.pickup_longitude,
                      label: a.donation.pickup_address,
                    }}
                    delivery={{
                      lat: a.accepting_ngo.latitude,
                      lon: a.accepting_ngo.longitude,
                      label: a.accepting_ngo.ngo_name,
                    }}
                    provider={
                      partner
                        ? {
                            lat: partner.latitude,
                            lon: partner.longitude,
                            label: partner.organization_name,
                            roleLabel: 'Fleet Base',
                          }
                        : undefined
                    }
                    heightClass="h-52"
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Partner Vehicle Fleet */}
      <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft space-y-4">
        <h2 className="text-lg font-bold font-serif text-primary dark:text-dark-text">
          Partner Fleet Vehicles ({data?.vehicles?.length || 0})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(data?.vehicles || []).map((v) => (
            <div
              key={v.id}
              className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-primary dark:text-dark-text">
                  {v.vehicle_type} • {v.registration_number}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white dark:bg-dark-card text-[10px] font-bold uppercase">
                  {v.availability_status}
                </span>
              </div>
              <div className="text-[11px] text-charcoal/65 dark:text-dark-muted">
                Driver: {v.driver_name} ({v.driver_contact}) • Cap: {v.capacity_kg} kg
              </div>
              {v.availability_status !== 'assigned' && (
                <button
                  type="button"
                  disabled={actionLoading === v.id}
                  onClick={() => handleToggleVehicle(v)}
                  className="w-full py-1.5 rounded-xl border border-gray-200 dark:border-dark-border font-semibold bg-white dark:bg-dark-card"
                >
                  {v.availability_status === 'available' ? 'Set Offline' : 'Set Available'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {pastAssignments.length > 0 && (
        <div className="bg-white dark:bg-dark-card rounded-3xl p-6 border border-charcoal/5 dark:border-dark-border shadow-soft space-y-3">
          <h3 className="text-sm font-bold text-primary dark:text-dark-text font-serif">
            Completed &amp; Past Assignments ({pastAssignments.length})
          </h3>
          <div className="space-y-2 text-xs">
            {pastAssignments.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-xl bg-surface dark:bg-dark-elevated flex items-center justify-between gap-2"
              >
                <div>
                  <strong>{a.donation?.food_name || a.donation_id}</strong> → {a.accepting_ngo?.ngo_name} ({a.vehicle_registration})
                </div>
                <DeliveryStatusChip status={a.status} backupMode />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Partner Vehicle Modal */}
      <Modal
        isOpen={showAddVehicle}
        onClose={() => setShowAddVehicle(false)}
        title="Add Delivery Partner Vehicle"
      >
        <form onSubmit={handleAddVehicle} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Vehicle Type *</label>
              <input
                type="text"
                required
                value={vType}
                onChange={(e) => setVType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Registration Number *</label>
              <input
                type="text"
                required
                value={vReg}
                onChange={(e) => setVReg(e.target.value)}
                placeholder="e.g. KA29-C-8910"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Driver Name *</label>
              <input
                type="text"
                required
                value={vDriverName}
                onChange={(e) => setVDriverName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Driver Contact *</label>
              <input
                type="tel"
                required
                value={vDriverContact}
                onChange={(e) => setVDriverContact(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Capacity (kg) *</label>
              <input
                type="number"
                required
                min={10}
                value={vCap}
                onChange={(e) => setVCap(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Location</label>
              <input
                type="text"
                value={vLoc}
                onChange={(e) => setVLoc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-dark-border">
            <button
              type="button"
              onClick={() => setShowAddVehicle(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 dark:border-dark-border font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading === 'add-v'}
              className="px-5 py-2 rounded-xl bg-emerald text-white font-bold"
            >
              Add Vehicle
            </button>
          </div>
        </form>
      </Modal>

      <DeliveryTimelineModal
        isOpen={Boolean(timelineDonationId)}
        onClose={() => setTimelineDonationId(null)}
        donationId={timelineDonationId}
      />
    </div>
  );
};
