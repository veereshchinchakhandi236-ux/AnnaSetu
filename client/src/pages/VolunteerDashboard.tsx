import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { VolunteerTask } from '../types';
import { StatusBadge } from '../components/common/Badge';
import { KarnatakaMap } from '../components/map/KarnatakaMap';
import { Modal } from '../components/common/Modal';
import {
  Truck,
  MapPin,
  CheckCircle2,
  Clock,
  Phone,
  Navigation,
  ShieldCheck,
  LocateFixed,
  PackageCheck,
  Award,
  ArrowRight,
  Loader2,
  AlertCircle,
  Building2,
  Utensils,
} from 'lucide-react';

export const VolunteerDashboard: React.FC = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Availability state
  const [isAvailable, setIsAvailable] = useState(true);
  const [detectingGps, setDetectingGps] = useState(false);

  // Delivery Proof Modal
  const [proofModalOpen, setProofModalOpen] = useState(false);
  const [proofNotes, setProofNotes] = useState('Delivered directly to NGO distribution team.');

  const fetchDashboard = async () => {
    try {
      const data = await api.getVolunteerDashboard();
      setDashboardData(data);
      if (data.profile) {
        setIsAvailable(data.profile.availability_status === 'available');
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleToggleAvailability = async () => {
    const nextStatus = isAvailable ? 'offline' : 'available';
    try {
      await api.updateVolunteerLocation({ availability_status: nextStatus });
      setIsAvailable(!isAvailable);
      setSuccessMsg(`Availability updated to ${nextStatus.toUpperCase()}`);
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Failed to update availability status.');
    }
  };

  const handleSyncCurrentGps = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      async pos => {
        try {
          await api.updateVolunteerLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
          setSuccessMsg('Your real-time GPS location updated successfully!');
          await fetchDashboard();
        } catch (err) {
          alert('Failed to sync location to server.');
        } finally {
          setDetectingGps(false);
        }
      },
      err => {
        alert(`Location permission denied or timed out: ${err.message}`);
        setDetectingGps(false);
      },
      { timeout: 8000 }
    );
  };

  const handleAcceptTask = async (taskId: string) => {
    setActionLoading(taskId);
    setSuccessMsg(null);
    try {
      await api.acceptTask(taskId);
      setSuccessMsg('Task accepted! Open the navigation route below and head to the donor.');
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Could not claim task.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpdateStatus = async (status: string) => {
    if (!dashboardData?.active_task) return;
    setActionLoading(status);

    try {
      await api.updateTaskStatus({
        taskId: dashboardData.active_task.id,
        status,
        notes: status === 'picked_up' ? 'Food inspected & picked up from donor' : undefined,
      });

      setSuccessMsg(`Task status updated: ${status.replace('_', ' ').toUpperCase()}`);
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Failed to update task status.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCompleteDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dashboardData?.active_task) return;

    setActionLoading('delivering');
    try {
      await api.updateTaskStatus({
        taskId: dashboardData.active_task.id,
        status: 'delivered',
        notes: proofNotes,
      });

      setProofModalOpen(false);
      setSuccessMsg('Food delivery confirmed! NGO has been notified to complete receipt.');
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Failed to complete delivery.');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-secondary" />
      </div>
    );
  }

  const volunteerProfile = dashboardData?.profile || profile;
  const stats = dashboardData?.stats || {
    total_deliveries: 0,
    rating: 5.0,
    vehicle_type: 'bike',
    available_tasks_count: 0,
  };
  const activeTask: VolunteerTask | null = dashboardData?.active_task || null;
  const availableTasks: VolunteerTask[] = dashboardData?.available_tasks || [];
  const completedTasks: VolunteerTask[] = dashboardData?.completed_tasks || [];

  // Active Task Map Markers
  const activeTaskMarkers = activeTask
    ? [
        {
          id: 'pickup-point',
          type: 'donor' as const,
          name: `Pickup: ${activeTask.donor_name}`,
          latitude: activeTask.pickup_latitude,
          longitude: activeTask.pickup_longitude,
          address: activeTask.pickup_address,
          contact_phone: activeTask.donor_phone,
        },
        {
          id: 'delivery-point',
          type: 'ngo' as const,
          name: `Delivery: ${activeTask.ngo_name}`,
          latitude: activeTask.delivery_latitude,
          longitude: activeTask.delivery_longitude,
          address: activeTask.delivery_address,
          contact_phone: activeTask.ngo_phone,
        },
      ]
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 1. Header Banner */}
      <div className="bg-primary rounded-3xl p-6 sm:p-8 text-white shadow-elevated relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-2 z-10">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider bg-secondary px-2.5 py-0.5 rounded text-white">
              Food Rescue Volunteer
            </span>
            <span className="text-xs text-gray-300">
              Vehicle: {volunteerProfile?.vehicle_type?.toUpperCase()} • {volunteerProfile?.city || 'Bagalkote'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-serif">
            {volunteerProfile?.full_name || user?.name}
          </h1>
          <p className="text-sm text-gray-300 max-w-xl">
            Collect surplus food from donors, navigate routes safely, and deliver to community NGOs.
          </p>
        </div>

        {/* Controls: Availability & GPS Sync */}
        <div className="flex flex-wrap items-center gap-3 z-10">
          <button
            type="button"
            onClick={handleToggleAvailability}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-soft ${
              isAvailable
                ? 'bg-emerald text-white hover:bg-emerald-dark'
                : 'bg-gray-600 text-gray-200 hover:bg-gray-500'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isAvailable ? 'bg-white animate-pulse' : 'bg-gray-400'
              }`}
            />
            <span>{isAvailable ? 'Status: Active & Ready' : 'Status: Offline'}</span>
          </button>

          <button
            type="button"
            onClick={handleSyncCurrentGps}
            disabled={detectingGps}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-all flex items-center gap-1.5"
          >
            <LocateFixed className="w-4 h-4 text-accent" />
            <span>{detectingGps ? 'Syncing...' : 'Sync Device GPS'}</span>
          </button>
        </div>
      </div>

      {/* Success Notification */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald/10 border border-emerald/30 text-emerald-dark flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-xs font-bold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Key Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white p-5 rounded-2xl border border-charcoal/5 shadow-soft">
          <div className="flex items-center justify-between text-charcoal/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Completed Rescues</span>
            <Truck className="w-4 h-4 text-secondary" />
          </div>
          <div className="text-3xl font-extrabold text-primary font-serif">
            {stats.total_deliveries}
          </div>
          <p className="text-[11px] text-emerald-dark font-medium mt-1">Verified deliveries</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-charcoal/5 shadow-soft">
          <div className="flex items-center justify-between text-charcoal/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Volunteer Rating</span>
            <Award className="w-4 h-4 text-accent" />
          </div>
          <div className="text-3xl font-extrabold text-primary font-serif">
            ★ {stats.rating.toFixed(1)}
          </div>
          <p className="text-[11px] text-charcoal/60 font-medium mt-1">From NGOs & Donors</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-charcoal/5 shadow-soft">
          <div className="flex items-center justify-between text-charcoal/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Tasks Available</span>
            <Clock className="w-4 h-4 text-primary" />
          </div>
          <div className="text-3xl font-extrabold text-secondary font-serif">
            {stats.available_tasks_count}
          </div>
          <p className="text-[11px] text-charcoal/60 font-medium mt-1">Nearby in Bagalkote</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-charcoal/5 shadow-soft">
          <div className="flex items-center justify-between text-charcoal/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Vehicle Type</span>
            <Navigation className="w-4 h-4 text-emerald" />
          </div>
          <div className="text-2xl font-extrabold text-primary font-serif uppercase">
            {stats.vehicle_type}
          </div>
          <p className="text-[11px] text-charcoal/60 font-medium mt-1">Ready for rapid transit</p>
        </div>
      </div>

      {/* 3. ACTIVE TASK COMMAND CENTER (When Volunteer has claimed a task) */}
      {activeTask && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-secondary shadow-elevated space-y-6 animate-in zoom-in-95 duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider bg-secondary/10 text-secondary px-2.5 py-1 rounded-md">
                Active Rescue Task In Progress
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-primary font-serif mt-1">
                {activeTask.food_name} ({activeTask.quantity_kg} kg)
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-charcoal/60">Verification Code:</span>
              <span className="text-sm font-mono font-bold bg-primary text-white px-3 py-1 rounded-lg">
                {activeTask.verification_code}
              </span>
            </div>
          </div>

          {/* Interactive Route Map */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-charcoal/70">
              <span className="font-semibold">Interactive Leaflet Transit Route</span>
              <span>
                Road Distance: <strong>{activeTask.route?.distance_km || activeTask.route_distance_km} km</strong> • ~{activeTask.route?.duration_mins || activeTask.estimated_duration_mins} mins
              </span>
            </div>

            <KarnatakaMap
              markers={activeTaskMarkers}
              center={[activeTask.pickup_latitude, activeTask.pickup_longitude]}
              zoom={13}
              routeGeometry={activeTask.route?.geometry}
              routeSummary={activeTask.route?.summary}
              height="340px"
            />
          </div>

          {/* Locations Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-surface border border-gray-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-primary uppercase">
                <Utensils className="w-4 h-4 text-secondary" />
                <span>Step 1: Pickup Location (Donor)</span>
              </div>
              <h4 className="font-bold text-sm text-primary">{activeTask.donor_name}</h4>
              <p className="text-xs text-charcoal/70">{activeTask.pickup_address}</p>
              {activeTask.donor_phone && (
                <div className="text-xs font-semibold text-secondary flex items-center gap-1 pt-1">
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call Donor: {activeTask.donor_phone}</span>
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-surface border border-gray-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-dark uppercase">
                <Building2 className="w-4 h-4 text-emerald" />
                <span>Step 2: Delivery Location (NGO)</span>
              </div>
              <h4 className="font-bold text-sm text-primary">{activeTask.ngo_name}</h4>
              <p className="text-xs text-charcoal/70">{activeTask.delivery_address}</p>
              {activeTask.ngo_phone && (
                <div className="text-xs font-semibold text-emerald-dark flex items-center gap-1 pt-1">
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call NGO: {activeTask.ngo_phone}</span>
                </div>
              )}
            </div>
          </div>

          {/* Step-by-Step Task Pipeline Buttons */}
          <div className="border-t border-gray-100 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal/70 mb-3">
              Task Execution Stage: {activeTask.status.replace('_', ' ').toUpperCase()}
            </h4>

            <div className="flex flex-wrap items-center gap-3">
              {activeTask.status === 'accepted' && (
                <button
                  type="button"
                  disabled={actionLoading === 'heading_to_pickup'}
                  onClick={() => handleUpdateStatus('heading_to_pickup')}
                  className="py-3 px-6 rounded-xl bg-primary hover:bg-primary-700 text-white font-bold text-xs shadow-soft transition-all flex items-center gap-2"
                >
                  <Navigation className="w-4 h-4 text-secondary" />
                  <span>Start Navigation (Heading to Donor)</span>
                </button>
              )}

              {activeTask.status === 'heading_to_pickup' && (
                <button
                  type="button"
                  disabled={actionLoading === 'picked_up'}
                  onClick={() => handleUpdateStatus('picked_up')}
                  className="py-3 px-6 rounded-xl bg-emerald hover:bg-emerald-dark text-white font-bold text-xs shadow-soft transition-all flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Arrived at Donor & Collected Food (Confirm Pickup)</span>
                </button>
              )}

              {activeTask.status === 'picked_up' && (
                <button
                  type="button"
                  disabled={actionLoading === 'heading_to_delivery'}
                  onClick={() => handleUpdateStatus('heading_to_delivery')}
                  className="py-3 px-6 rounded-xl bg-primary hover:bg-primary-700 text-white font-bold text-xs shadow-soft transition-all flex items-center gap-2"
                >
                  <Navigation className="w-4 h-4 text-secondary" />
                  <span>Start Heading to NGO Delivery Center</span>
                </button>
              )}

              {activeTask.status === 'heading_to_delivery' && (
                <button
                  type="button"
                  onClick={() => setProofModalOpen(true)}
                  className="py-3 px-6 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-xs shadow-coral transition-all flex items-center gap-2"
                >
                  <PackageCheck className="w-4 h-4" />
                  <span>Arrived at NGO & Submit Delivery Handover</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Available Tasks Feed */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-charcoal/5 shadow-soft">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-primary font-serif">
              Available Food Rescue Opportunities
            </h2>
            <p className="text-xs text-charcoal/60">
              Surplus food accepted by local NGOs requiring volunteer collection & transit
            </p>
          </div>
          <span className="text-xs font-bold text-secondary">
            {availableTasks.length} Available
          </span>
        </div>

        {availableTasks.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-2xl border border-dashed border-gray-200">
            <Truck className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-primary">No pending pickup tasks right now</p>
            <p className="text-xs text-charcoal/60 mt-0.5">
              Keep your availability status active. As soon as an NGO accepts a donation, it will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {availableTasks.map(task => (
              <div
                key={task.id}
                className="p-5 rounded-2xl border border-gray-200 bg-surface/30 hover:border-secondary transition-all shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-secondary bg-secondary/10 px-2.5 py-0.5 rounded-full">
                    {task.distance_from_volunteer_km
                      ? `${task.distance_from_volunteer_km} km from you`
                      : 'Nearby'}
                  </span>
                  <span className="text-xs text-charcoal/60">
                    Route: {task.route_distance_km} km (~{task.estimated_duration_mins} mins)
                  </span>
                </div>

                <h3 className="font-bold text-base text-primary">
                  {task.food_name} ({task.quantity_kg} kg)
                </h3>

                <div className="space-y-1.5 text-xs text-charcoal/70 bg-white p-3 rounded-xl border border-gray-100">
                  <div>
                    Pickup: <strong>{task.donor_name}</strong> ({task.pickup_address})
                  </div>
                  <div>
                    Delivery: <strong>{task.ngo_name}</strong> ({task.delivery_address})
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    disabled={actionLoading === task.id || Boolean(activeTask)}
                    onClick={() => handleAcceptTask(task.id)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-xs shadow-soft transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {actionLoading === task.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Accept Delivery Task</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/map?fromLat=${task.pickup_latitude}&fromLon=${task.pickup_longitude}&toLat=${task.delivery_latitude}&toLon=${task.delivery_longitude}`)}
                    className="py-2.5 px-3.5 rounded-xl border border-gray-200 bg-white hover:bg-surface text-charcoal text-xs font-semibold"
                  >
                    <MapPin className="w-4 h-4 text-secondary" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Completed Tasks History */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-charcoal/5 shadow-soft">
        <h2 className="text-xl font-bold text-primary font-serif mb-4">Completed Deliveries</h2>
        {completedTasks.length === 0 ? (
          <p className="text-xs text-charcoal/60">No deliveries logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface text-charcoal/70 uppercase tracking-wider font-semibold border-b border-gray-100">
                <tr>
                  <th className="px-4 py-3 rounded-l-xl">Food Item</th>
                  <th className="px-4 py-3">Donor</th>
                  <th className="px-4 py-3">Delivered To NGO</th>
                  <th className="px-4 py-3">Distance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 rounded-r-xl">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {completedTasks.map(t => (
                  <tr key={t.id} className="hover:bg-surface/40 transition-colors">
                    <td className="px-4 py-3 font-semibold text-primary">
                      {t.food_name} ({t.quantity_kg} kg)
                    </td>
                    <td className="px-4 py-3">{t.donor_name}</td>
                    <td className="px-4 py-3">{t.ngo_name}</td>
                    <td className="px-4 py-3">{t.route_distance_km} km</td>
                    <td className="px-4 py-3">
                      <span className="text-emerald-dark font-bold">✓ Delivered</span>
                    </td>
                    <td className="px-4 py-3 text-charcoal/60">
                      {new Date(t.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= MODAL: Delivery Proof ================= */}
      <Modal
        isOpen={proofModalOpen}
        onClose={() => setProofModalOpen(false)}
        title="Confirm Delivery Handover"
        maxWidth="md"
      >
        <form onSubmit={handleCompleteDelivery} className="space-y-4">
          <p className="text-xs text-charcoal/70">
            Provide the verification code to the NGO staff and enter confirmation details.
          </p>

          <div className="bg-surface p-3 rounded-xl border border-gray-200 text-center">
            <span className="text-[11px] font-bold text-charcoal/60 uppercase">
              Show this code to NGO Receiver:
            </span>
            <div className="text-2xl font-mono font-extrabold text-primary tracking-widest mt-0.5">
              {activeTask?.verification_code}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">
              Handover Notes / Recipient Name
            </label>
            <textarea
              rows={3}
              value={proofNotes}
              onChange={e => setProofNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-secondary/40"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setProofModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-charcoal"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading === 'delivering'}
              className="px-5 py-2 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs font-bold shadow-soft flex items-center gap-1.5"
            >
              {actionLoading === 'delivering' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span>Confirm Handover to NGO</span>
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
