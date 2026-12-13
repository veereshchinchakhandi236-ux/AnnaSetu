import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNotifications } from '../contexts/NotificationContext';
import { api, getAssetUrl } from '../services/api';
import { DonationRequest, VolunteerTask, Donation, FoodQualityAssessment } from '../types';
import { StatusBadge, UrgencyBadge, VegIndicator } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { TrackingModal } from '../components/qr/TrackingModal';
import { QRScannerModal } from '../components/qr/QRScannerModal';
import { NGOSmartBackupSection } from '../components/backup/NGOSmartBackupSection';
import {
  Building2,
  CheckCircle2,
  XCircle,
  Truck,
  MapPin,
  Clock,
  Phone,
  ShieldCheck,
  TrendingUp,
  PackageCheck,
  Sparkles,
  Loader2,
  AlertCircle,
  Eye,
  Award,
  AlertOctagon,
  HelpCircle,
  FileCheck2,
  ShieldAlert,
  QrCode,
  Navigation,
} from 'lucide-react';

export const NGODashboard: React.FC = () => {
  const { user, profile } = useAuth();
  const { t, formatDate, formatNumber } = useLanguage();
  const { lastBackupUpdate } = useNotifications();
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Confirm Received Modal
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [selectedTaskToConfirm, setSelectedTaskToConfirm] = useState<VolunteerTask | null>(null);
  const [selectedBackupDonationConfirmId, setSelectedBackupDonationConfirmId] = useState<string | null>(null);
  const [selectedBackupDonationId, setSelectedBackupDonationId] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [confirmNotes, setConfirmNotes] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [trackingDonationId, setTrackingDonationId] = useState<string | null>(null);

  // FreshCheck Inspection Modal State
  const [inspectionModalOpen, setInspectionModalOpen] = useState(false);
  const [inspectingRequest, setInspectingRequest] = useState<DonationRequest | null>(null);
  const [inspectingAssessment, setInspectingAssessment] = useState<FoodQualityAssessment | null>(null);
  const [inspectionNotes, setInspectionNotes] = useState('');
  const [savingInspection, setSavingInspection] = useState(false);

  // NGO Capacity & Availability Management State
  const [capAvailable, setCapAvailable] = useState(true);
  const [capHours, setCapHours] = useState('08:00 - 21:00');
  const [capStorageKg, setCapStorageKg] = useState(150);
  const [capFreeKg, setCapFreeKg] = useState(150);
  const [capServingPeople, setCapServingPeople] = useState(300);
  const [capColdStorage, setCapColdStorage] = useState(false);
  const [capDietary, setCapDietary] = useState<'all' | 'veg_only'>('all');
  const [savingAvailability, setSavingAvailability] = useState(false);

  const fetchDashboard = async () => {
    try {
      const data = await api.getNGODashboard();
      setDashboardData(data);
      if (data?.profile) {
        setCapAvailable(data.profile.is_available !== false);
        setCapHours(data.profile.operating_hours || '08:00 - 21:00');
        setCapStorageKg(data.profile.storage_capacity_kg ?? 150);
        setCapFreeKg(data.profile.available_capacity_kg ?? 150);
        setCapServingPeople(data.profile.serving_capacity_people ?? data.profile.max_meals_capacity ?? 300);
        setCapColdStorage(Boolean(data.profile.has_cold_storage));
        setCapDietary(data.profile.dietary_preferences === 'veg_only' ? 'veg_only' : 'all');
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAvailability(true);
    setSuccessMsg(null);
    try {
      await api.updateNGOAvailability({
        is_available: capAvailable,
        operating_hours: capHours,
        storage_capacity_kg: Number(capStorageKg),
        available_capacity_kg: Number(capFreeKg),
        serving_capacity_people: Number(capServingPeople),
        has_cold_storage: capColdStorage,
        dietary_preferences: capDietary,
      });
      setSuccessMsg('NGO capacity, operating hours, and availability updated!');
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Failed to update NGO availability.');
    } finally {
      setSavingAvailability(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  useEffect(() => {
    if (lastBackupUpdate) {
      fetchDashboard();
    }
  }, [lastBackupUpdate]);

  const handleOpenInspectionModal = async (request: DonationRequest) => {
    setInspectingRequest(request);
    setInspectionNotes('Physical inspection performed: packaging intact, temperature verified.');
    setInspectingAssessment(request.donation?.quality_assessment || null);
    setInspectionModalOpen(true);

    if (!request.donation?.quality_assessment) {
      try {
        const ass = await api.getFoodAssessmentByDonation(request.donation_id);
        if (ass) setInspectingAssessment(ass);
      } catch {}
    }
  };

  const handleRecordInspectionOutcome = async (outcome: 'inspected_accepted' | 'inspected_rejected') => {
    if (!inspectingRequest) return;
    setSavingInspection(true);

    try {
      if (inspectingAssessment) {
        await api.recordFoodInspection(inspectingAssessment.id, {
          status: outcome,
          notes: inspectionNotes,
        });
      }

      if (outcome === 'inspected_accepted') {
        await api.acceptDonation({
          donationId: inspectingRequest.donation_id,
          requestId: inspectingRequest.id,
        });
        setSuccessMsg('Manual inspection recorded as PASSED. Donation accepted and dispatched to volunteers!');
      } else {
        await api.rejectDonation({
          requestId: inspectingRequest.id,
          reason: `Inspection Failed: ${inspectionNotes || 'Unsuitable for redistribution'}`,
        });
        setSuccessMsg('Manual inspection recorded as REJECTED. Donation declined per food safety standards.');
      }

      setInspectionModalOpen(false);
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Failed to record inspection outcome.');
    } finally {
      setSavingInspection(false);
    }
  };

  const handleAcceptRequest = async (request: DonationRequest) => {
    setActionLoading(request.id);
    setSuccessMsg(null);
    try {
      const res = await api.acceptDonation({
        donationId: request.donation_id,
        requestId: request.id,
      });
      setSuccessMsg('Donation accepted! A delivery task has been created for local volunteers.');
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Failed to accept donation.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectRequest = async (request: DonationRequest) => {
    if (!confirm('Are you sure you want to decline this donation match?')) return;
    setActionLoading(request.id);
    try {
      await api.rejectDonation({
        requestId: request.id,
        reason: 'Capacity full or outside distribution scope',
      });
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Failed to decline request.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleOpenConfirmModal = (task: VolunteerTask) => {
    setSelectedBackupDonationConfirmId(null);
    setSelectedTaskToConfirm(task);
    setVerificationCode(task.verification_code || '');
    setConfirmNotes('Food arrived in good quality and ready for distribution.');
    setConfirmModalOpen(true);
  };

  const handleOpenConfirmForDonation = (donationId: string) => {
    const matchingTask = activeTasks.find((t) => t.donation_id === donationId) || null;
    setSelectedTaskToConfirm(matchingTask);
    setSelectedBackupDonationConfirmId(donationId);
    setVerificationCode(matchingTask?.verification_code || '');
    setConfirmNotes('Backup delivery arrived in good condition and verified by NGO.');
    setConfirmModalOpen(true);
  };

  const handleConfirmReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTaskToConfirm && !selectedBackupDonationConfirmId) return;

    setActionLoading('confirming');
    try {
      await api.confirmReceived({
        ...(selectedTaskToConfirm?.id ? { taskId: selectedTaskToConfirm.id } : {}),
        donationId: selectedBackupDonationConfirmId || selectedTaskToConfirm?.donation_id,
        ...(verificationCode.trim() ? { verificationCode: verificationCode.trim() } : {}),
        notes: confirmNotes,
      });

      setSuccessMsg('Food delivery verified & marked complete! Inventory updated.');
      setConfirmModalOpen(false);
      setSelectedBackupDonationConfirmId(null);
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Verification failed.');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-emerald" />
      </div>
    );
  }

  const ngoProfile = dashboardData?.profile || profile;
  const stats = dashboardData?.stats || {
    total_food_received_kg: 0,
    total_meals_distributed: 0,
    storage_capacity_kg: 100,
    available_capacity_kg: 100,
    pending_requests_count: 0,
    active_deliveries_count: 0,
  };
  const incomingRequests: DonationRequest[] = dashboardData?.incoming_requests || [];
  const activeTasks: VolunteerTask[] = dashboardData?.active_tasks || [];
  const acceptedDonations: Donation[] = dashboardData?.accepted_donations || [];
  const nearbyAvailableDonations: Donation[] = dashboardData?.nearby_available_donations || [];

  // Capacity calculations
  const storageUsed = Math.max(0, stats.storage_capacity_kg - stats.available_capacity_kg);
  const capacityPercent = Math.min(
    100,
    Math.round((storageUsed / (stats.storage_capacity_kg || 1)) * 100)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 1. Header Banner */}
      <div className="bg-primary dark:bg-dark-surface rounded-3xl p-6 sm:p-8 text-white shadow-elevated relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border border-transparent dark:border-dark-border">
        <div className="space-y-2 z-10">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider bg-emerald px-2.5 py-0.5 rounded text-white">
              {t('ngo.dashboardTitle', 'Verified NGO Command Center')}
            </span>
            <span className="text-xs text-gray-300">
              Reg: {ngoProfile?.registration_number || 'KAR-BGK'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-serif">
            {ngoProfile?.ngo_name || user?.name}
          </h1>
          <p className="text-sm text-gray-300 max-w-xl">
            {ngoProfile?.address || 'Bagalkote'}, Karnataka • Service Area: {ngoProfile?.service_area || 'Bagalkote Taluk'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3 z-10">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="px-5 py-3 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm shadow-soft transition-all flex items-center gap-2"
          >
            <QrCode className="w-4 h-4" />
            <span>{t('qr.scanQrBtn', 'Scan / Track QR')}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/map')}
            className="px-5 py-3 rounded-xl bg-emerald hover:bg-emerald-dark text-white font-bold text-sm shadow-soft transition-all flex items-center gap-2"
          >
            <MapPin className="w-4 h-4" />
            <span>{t('nav.karnatakaMap', 'Interactive NGO Map')}</span>
          </button>
        </div>
      </div>

      {/* Success Banner */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald/10 border border-emerald/30 text-emerald-dark dark:text-emerald-400 flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-xs font-bold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Key Metrics & Capacity Utilization */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
          <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Received</span>
            <PackageCheck className="w-4 h-4 text-emerald" />
          </div>
          <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
            {stats.total_food_received_kg.toLocaleString()} kg
          </div>
          <p className="text-[11px] text-charcoal/60 dark:text-dark-muted font-medium mt-1">Verified rescue intake</p>
        </div>

        <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
          <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Meals Distributed</span>
            <TrendingUp className="w-4 h-4 text-secondary" />
          </div>
          <div className="text-3xl font-extrabold text-secondary font-serif">
            {stats.total_meals_distributed.toLocaleString()}
          </div>
          <p className="text-[11px] text-charcoal/60 dark:text-dark-muted font-medium mt-1">Beneficiary plates served</p>
        </div>

        <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
          <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Pending Requests</span>
            <Clock className="w-4 h-4 text-accent" />
          </div>
          <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
            {stats.pending_requests_count}
          </div>
          <p className="text-[11px] text-charcoal/60 dark:text-dark-muted font-medium mt-1">Awaiting your acceptance</p>
        </div>

        {/* Capacity Utilization Progress Bar Card */}
        <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft flex flex-col justify-between transition-colors">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-charcoal/70 dark:text-dark-muted mb-1">
              <span>Storage Capacity</span>
              <span>
                <strong className="text-charcoal dark:text-dark-text">{stats.available_capacity_kg} kg</strong> free of {stats.storage_capacity_kg} kg
              </span>
            </div>

            <div className="w-full bg-gray-100 dark:bg-dark-surface h-2.5 rounded-full overflow-hidden my-2">
              <div
                className={`h-full transition-all duration-500 ${
                  capacityPercent > 80 ? 'bg-red-500' : 'bg-emerald'
                }`}
                style={{ width: `${capacityPercent}%` }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-charcoal/60 dark:text-dark-muted">
            <span>{capacityPercent}% utilized</span>
            {ngoProfile?.has_cold_storage && (
              <span className="text-emerald-dark dark:text-emerald-400 font-semibold">✓ Cold Storage Ready</span>
            )}
          </div>
          <div className="mt-2 pt-2 border-t border-gray-100 dark:border-dark-border flex items-center justify-between text-[11px] text-charcoal/70 dark:text-dark-muted">
            <span>Completed: <strong>{stats.completed_deliveries_count ?? 0}</strong></span>
            <span>Pending Inspections: <strong className="text-secondary">{stats.pending_inspections_count ?? 0}</strong></span>
          </div>
        </div>
      </div>

      {/* 2B. NGO Capacity & Availability Control Panel */}
      <form
        onSubmit={handleSaveAvailability}
        className="bg-white dark:bg-dark-card rounded-3xl p-6 border border-charcoal/5 dark:border-dark-border shadow-soft space-y-4 transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-primary dark:text-dark-text font-serif">
              NGO Capacity &amp; Availability Console
            </h2>
            <p className="text-xs text-charcoal/60 dark:text-dark-muted">
              Update live food acceptance availability, operating hours, dietary scope, and storage capacity
            </p>
          </div>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-200 dark:border-dark-border cursor-pointer text-xs font-bold">
            <input
              type="checkbox"
              checked={capAvailable}
              onChange={e => setCapAvailable(e.target.checked)}
              className="rounded text-emerald focus:ring-emerald"
            />
            <span className={capAvailable ? 'text-emerald-dark dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
              {capAvailable ? 'Currently Accepting Food' : 'Paused / Unavailable'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-charcoal/70 dark:text-dark-muted mb-1">Operating Hours</label>
            <input
              type="text"
              value={capHours}
              onChange={e => setCapHours(e.target.value)}
              placeholder="08:00 - 21:00"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text"
            />
          </div>
          <div>
            <label className="block font-semibold text-charcoal/70 dark:text-dark-muted mb-1">Max Capacity (kg)</label>
            <input
              type="number"
              min="10"
              value={capStorageKg}
              onChange={e => setCapStorageKg(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text"
            />
          </div>
          <div>
            <label className="block font-semibold text-charcoal/70 dark:text-dark-muted mb-1">Available Free (kg)</label>
            <input
              type="number"
              min="0"
              max={capStorageKg}
              value={capFreeKg}
              onChange={e => setCapFreeKg(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text"
            />
          </div>
          <div>
            <label className="block font-semibold text-charcoal/70 dark:text-dark-muted mb-1">People Served Cap</label>
            <input
              type="number"
              min="1"
              value={capServingPeople}
              onChange={e => setCapServingPeople(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text"
            />
          </div>
          <div>
            <label className="block font-semibold text-charcoal/70 dark:text-dark-muted mb-1">Dietary Scope</label>
            <select
              value={capDietary}
              onChange={e => setCapDietary(e.target.value === 'veg_only' ? 'veg_only' : 'all')}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text"
            >
              <option value="all">Veg &amp; Non-Veg</option>
              <option value="veg_only">Pure Veg Only</option>
            </select>
          </div>
          <div className="flex flex-col justify-end gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={capColdStorage}
                onChange={e => setCapColdStorage(e.target.checked)}
                className="rounded text-emerald"
              />
              <span>Cold Storage</span>
            </label>
            <button
              type="submit"
              disabled={savingAvailability}
              className="w-full py-2 px-3 rounded-xl bg-emerald hover:bg-emerald-dark text-white font-bold text-xs transition-all"
            >
              {savingAvailability ? 'Saving...' : 'Save Capacity'}
            </button>
          </div>
        </div>
      </form>

      {/* 3. Incoming Smart Match Requests */}
      <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-primary dark:text-dark-text font-serif">
              Incoming Donation Matches & Requests
            </h2>
            <p className="text-xs text-charcoal/60 dark:text-dark-muted">
              Matched by our smart algorithm based on your capacity, categories, and proximity
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-primary/10 dark:bg-dark-elevated text-primary dark:text-dark-text text-xs font-bold">
            {incomingRequests.length} Pending
          </span>
        </div>

        {incomingRequests.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-2xl border border-dashed border-gray-200 dark:border-dark-border">
            <CheckCircle2 className="w-8 h-8 text-emerald mx-auto mb-2" />
            <p className="text-sm font-semibold text-primary dark:text-dark-text">No pending requests right now</p>
            <p className="text-xs text-charcoal/60 dark:text-dark-muted mt-0.5">
              You are all caught up! When a local donor posts surplus food near you, it will appear here instantly.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {incomingRequests.map(req => {
              const donation = req.donation;
              if (!donation) return null;

              return (
                <div
                  key={req.id}
                  className="rounded-2xl border-2 border-primary/10 dark:border-dark-border hover:border-primary/40 bg-surface/40 dark:bg-dark-elevated p-5 transition-all shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary text-xs font-bold">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{req.match_score}% Match Score</span>
                      </div>
                      {donation.quality_assessment && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            donation.quality_assessment.visual_assessment === 'No Obvious Visible Warning Signs'
                              ? 'bg-emerald/10 text-emerald-dark dark:text-emerald-400'
                              : donation.quality_assessment.visual_assessment === 'Possible Visible Spoilage Signs'
                              ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>FreshCheck: {donation.quality_assessment.visual_assessment === 'No Obvious Visible Warning Signs' ? 'No Warning' : 'Check'}</span>
                        </span>
                      )}
                      <VegIndicator isVegetarian={donation.is_vegetarian} />
                      {donation.urgency_level && (
                        <UrgencyBadge urgency={donation.urgency_level} remainingMinutes={donation.remaining_minutes} />
                      )}
                      <span className="text-xs text-charcoal/60 dark:text-dark-muted font-medium">
                        Posted {new Date(req.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-primary dark:text-dark-text font-serif">
                      {donation.food_name}
                    </h3>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-charcoal/70 dark:text-dark-muted">
                      <span className="font-semibold text-primary dark:text-dark-text">
                        Donor: {donation.donor_name || 'Local Restaurant'}
                      </span>
                      <span>•</span>
                      <span className="font-bold text-secondary">{donation.quantity_kg} kg</span>
                      <span>•</span>
                      <span>~{donation.meals_count} meals</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-secondary" />
                        Pickup by:{' '}
                        {new Date(donation.pickup_deadline).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    {/* Match Reasons */}
                    <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-charcoal/80 dark:text-dark-muted">
                      {req.match_reasons.map((r, i) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border">
                          ✓ {r}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Accept / Inspect / Directions / Reject Action Buttons */}
                  <div className="flex sm:flex-col items-center gap-2 w-full md:w-auto">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/map?destLat=${donation.pickup_latitude}&destLng=${donation.pickup_longitude}&destName=${encodeURIComponent(
                            donation.donor_name || donation.food_name
                          )}&destType=donor&destAddress=${encodeURIComponent(donation.pickup_address || '')}`
                        )
                      }
                      className="flex-1 md:w-40 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-soft transition-all flex items-center justify-center gap-1.5"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Get Directions</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenInspectionModal(req)}
                      className="flex-1 md:w-40 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary/90 dark:bg-dark-surface dark:hover:bg-dark-card border border-transparent dark:border-dark-border text-white font-bold text-xs shadow-soft transition-all flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5 text-secondary" />
                      <span>Inspect Food Quality</span>
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading === req.id}
                      onClick={() => handleAcceptRequest(req)}
                      className="flex-1 md:w-40 py-2.5 px-4 rounded-xl bg-emerald hover:bg-emerald-dark text-white font-bold text-xs shadow-soft transition-all flex items-center justify-center gap-1.5"
                    >
                      {actionLoading === req.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Accept Donation</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading === req.id}
                      onClick={() => handleRejectRequest(req)}
                      className="flex-1 md:w-40 py-2 px-4 rounded-xl border border-gray-200 dark:border-dark-border text-charcoal/70 dark:text-dark-muted hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-800 text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Active Volunteer Pickups & Incoming Deliveries */}
      <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
        <h2 className="text-xl font-bold text-primary dark:text-dark-text font-serif mb-2">
          Active Volunteer Pickups & Deliveries
        </h2>
        <p className="text-xs text-charcoal/60 dark:text-dark-muted mb-6">
          Track volunteers in-transit and confirm food delivery when they arrive
        </p>

        {activeTasks.length === 0 ? (
          <p className="text-xs text-charcoal/60 dark:text-dark-muted">No active volunteer deliveries in progress.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {activeTasks.map(task => (
              <div
                key={task.id}
                className="p-5 rounded-2xl border border-gray-200 dark:border-dark-border bg-surface/30 dark:bg-dark-elevated space-y-3 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <StatusBadge status={task.status} />
                  <span className="text-xs font-mono font-bold bg-primary/10 dark:bg-dark-surface text-primary dark:text-dark-text px-2 py-0.5 rounded">
                    Code: {task.verification_code}
                  </span>
                </div>

                <h3 className="font-bold text-base text-primary dark:text-dark-text">
                  {task.food_name} ({task.quantity_kg} kg)
                </h3>

                <div className="space-y-1.5 text-xs text-charcoal/70 dark:text-dark-muted bg-white dark:bg-dark-card p-3 rounded-xl border border-gray-100 dark:border-dark-border">
                  <div className="flex items-center justify-between">
                    <span>From Donor:</span>
                    <strong className="text-primary dark:text-dark-text">{task.donor_name}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Assigned Volunteer:</span>
                    <strong className="text-secondary">{task.volunteer_name || 'Volunteer Dispatched'}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Route Distance:</span>
                    <strong className="text-charcoal dark:text-dark-text">{task.route_distance_km} km (~{task.estimated_duration_mins} mins)</strong>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpenConfirmModal(task)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald hover:bg-emerald-dark text-white font-bold text-xs shadow-soft transition-all flex items-center justify-center gap-1.5"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>Confirm Food Received</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTrackingDonationId(task.donation_id)}
                    className="py-2.5 px-3.5 rounded-xl bg-primary dark:bg-secondary text-white text-xs font-bold flex items-center gap-1 transition-colors"
                    title="View Live QR Timeline"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/map?fromLat=${task.pickup_latitude}&fromLon=${task.pickup_longitude}&toLat=${task.delivery_latitude}&toLon=${task.delivery_longitude}`)}
                    className="py-2.5 px-3.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card hover:bg-surface dark:hover:bg-dark-surface text-charcoal dark:text-dark-text text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <MapPin className="w-4 h-4 text-secondary" />
                    <span>View Route</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4.5 Smart Backup Delivery Management */}
      <NGOSmartBackupSection
        acceptedDonations={acceptedDonations}
        ngoProfile={ngoProfile}
        selectedDonationId={selectedBackupDonationId}
        onSelectDonationId={setSelectedBackupDonationId}
        onRefreshDashboard={fetchDashboard}
        onConfirmReceiptForDonation={handleOpenConfirmForDonation}
      />

      {/* ================= MODAL: Confirm Food Delivery ================= */}
      <Modal
        isOpen={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        title="Confirm Food Delivery Receipt"
        maxWidth="md"
      >
        <form onSubmit={handleConfirmReceipt} className="space-y-4">
          <p className="text-xs text-charcoal/70 dark:text-dark-muted">
            Verify the volunteer's handover and confirm that the food arrived safely in good condition.
          </p>

          <div>
            <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
              Verification Code (from Volunteer)
            </label>
            <input
              type="text"
              value={verificationCode}
              onChange={e => setVerificationCode(e.target.value)}
              required={Boolean(selectedTaskToConfirm)}
              placeholder={selectedTaskToConfirm ? 'Verification code' : 'Optional for backup vehicle delivery'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald/40 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
              Quality & Condition Notes
            </label>
            <textarea
              rows={2}
              value={confirmNotes}
              onChange={e => setConfirmNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-xs focus:outline-none focus:ring-2 focus:ring-emerald/40 transition-colors"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setConfirmModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 dark:border-dark-border text-xs font-semibold text-charcoal dark:text-dark-text hover:bg-surface dark:hover:bg-dark-surface transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading === 'confirming'}
              className="px-5 py-2 rounded-xl bg-emerald hover:bg-emerald-dark text-white text-xs font-bold shadow-soft flex items-center gap-1.5"
            >
              {actionLoading === 'confirming' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span>Confirm & Log Inventory</span>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* ================= MODAL: FreshCheck AI Food Quality Inspection & Verification ================= */}
      <Modal
        isOpen={inspectionModalOpen}
        onClose={() => setInspectionModalOpen(false)}
        title="Food Quality & Freshness Inspection"
        maxWidth="2xl"
      >
        {inspectingRequest && inspectingRequest.donation && (
          <div className="space-y-4">
            {/* Food Photo & AI Assessment Badge */}
            <div className="relative rounded-2xl overflow-hidden aspect-video bg-black/5 dark:bg-dark-surface border border-gray-200 dark:border-dark-border">
              {inspectingAssessment?.image_url || inspectingRequest.donation.image_url ? (
                <img
                  src={getAssetUrl(inspectingAssessment?.image_url || inspectingRequest.donation.image_url)}
                  alt={inspectingRequest.donation.food_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-charcoal/40 dark:text-dark-muted bg-surface dark:bg-dark-surface">
                  <Eye className="w-10 h-10 mb-2 opacity-50" />
                  <span className="text-xs font-semibold">No food photograph provided by donor</span>
                </div>
              )}

              {inspectingAssessment && (
                <div className="absolute top-3 right-3">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm flex items-center gap-1.5 ${
                      inspectingAssessment.visual_assessment === 'No Obvious Visible Warning Signs'
                        ? 'bg-emerald text-white'
                        : inspectingAssessment.visual_assessment === 'Possible Visible Spoilage Signs'
                        ? 'bg-red-600 text-white'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{inspectingAssessment.visual_assessment}</span>
                  </span>
                </div>
              )}
            </div>

            {/* Donation Summary Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 dark:border-dark-border pb-3">
              <div>
                <h3 className="font-bold text-base text-[#17243A] dark:text-dark-text font-serif">
                  {inspectingRequest.donation.food_name}
                </h3>
                <p className="text-xs text-charcoal/60 dark:text-dark-muted">
                  Donor: <strong className="text-charcoal dark:text-dark-text">{inspectingRequest.donation.donor_name}</strong> • Quantity:{' '}
                  <strong className="text-charcoal dark:text-dark-text">{inspectingRequest.donation.quantity_kg} kg (~{inspectingRequest.donation.meals_count} meals)</strong>
                </p>
              </div>

              <span className="text-xs text-charcoal/50 dark:text-dark-muted font-mono">
                Match Score: {inspectingRequest.match_score}%
              </span>
            </div>

            {/* Donor-Submitted Handling & Storage History */}
            <div className="p-3.5 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-100 dark:border-dark-border space-y-2 text-xs transition-colors">
              <span className="font-bold text-[#17243A] dark:text-dark-text block">Donor Storage & Handling History:</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-charcoal/70 dark:text-dark-muted">
                <div>
                  <span className="text-[10px] text-charcoal/50 dark:text-dark-muted block">Prepared At</span>
                  <span className="font-semibold text-charcoal dark:text-dark-text">
                    {new Date(inspectingRequest.donation.preparation_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-charcoal/50 dark:text-dark-muted block">Pickup Deadline</span>
                  <span className="font-semibold text-charcoal dark:text-dark-text">
                    {new Date(inspectingRequest.donation.pickup_deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-charcoal/50 dark:text-dark-muted block">Expiry / Shelf-life</span>
                  <span className="font-semibold text-charcoal dark:text-dark-text">
                    {new Date(inspectingRequest.donation.expiry_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
              {inspectingRequest.donation.special_instructions && (
                <p className="pt-2 border-t border-gray-200/60 dark:border-dark-border text-[11px] text-charcoal/80 dark:text-dark-muted">
                  <strong className="text-charcoal dark:text-dark-text">Special Instructions:</strong> {inspectingRequest.donation.special_instructions}
                </p>
              )}
            </div>

            {/* AI Visual Observations & Recommendation */}
            {inspectingAssessment && (
              <div className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-dark-elevated border border-secondary/20 dark:border-secondary/30 space-y-2 text-xs transition-colors">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#17243A] dark:text-dark-text flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-secondary" />
                    <span>FreshCheck AI Visual Findings:</span>
                  </span>
                  <span className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                    Category: <strong className="text-charcoal dark:text-dark-text">{inspectingAssessment.detected_food_category}</strong> (Confidence: {inspectingAssessment.confidence_label})
                  </span>
                </div>

                <ul className="list-disc list-inside space-y-1 text-charcoal/80 dark:text-dark-muted">
                  {inspectingAssessment.visible_observations.map((obs, idx) => (
                    <li key={idx}>{obs}</li>
                  ))}
                </ul>

                <p className="pt-2 border-t border-gray-100 dark:border-dark-border text-[11px] text-charcoal/70 dark:text-dark-muted">
                  <strong className="text-charcoal dark:text-dark-text">AI Guidance:</strong> {inspectingAssessment.ai_recommendation}
                </p>
              </div>
            )}

            {/* Mandatory Disclaimer */}
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] leading-relaxed">
              <strong>Mandatory Safety Disclaimer: </strong>
              AI image analysis is only a preliminary visual assessment. It cannot detect harmful microorganisms, toxins, or hidden contamination. Final food acceptance requires appropriate human inspection and food safety checks.
            </div>

            {/* NGO Manual Inspection Outcome Recording Section */}
            <div className="pt-3 border-t border-gray-200 dark:border-dark-border space-y-3">
              <label className="block text-xs font-bold text-[#17243A] dark:text-dark-text">
                Record Physical Inspection Outcome (FSSAI Compliance) *
              </label>
              <textarea
                rows={2}
                value={inspectionNotes}
                onChange={(e) => setInspectionNotes(e.target.value)}
                placeholder="Enter physical sensory inspection observations (smell, temperature, appearance, packaging cleanliness)..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-xs focus:outline-none focus:ring-2 focus:ring-secondary/40 transition-colors"
              />

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setInspectionModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border text-xs font-semibold text-charcoal dark:text-dark-text hover:bg-surface dark:hover:bg-dark-surface transition-colors"
                >
                  Close
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    disabled={savingInspection}
                    onClick={() => handleRecordInspectionOutcome('inspected_rejected')}
                    className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Inspection Failed (Reject)</span>
                  </button>

                  <button
                    type="button"
                    disabled={savingInspection}
                    onClick={() => handleRecordInspectionOutcome('inspected_accepted')}
                    className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-emerald hover:bg-emerald-dark text-white font-bold text-xs shadow-soft flex items-center justify-center gap-1.5 transition-all"
                  >
                    {savingInspection ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Inspection Passed & Accept</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <QRScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onActionCompleted={fetchDashboard}
      />

      <TrackingModal
        isOpen={Boolean(trackingDonationId)}
        onClose={() => setTrackingDonationId(null)}
        donationId={trackingDonationId}
      />
    </div>
  );
};
