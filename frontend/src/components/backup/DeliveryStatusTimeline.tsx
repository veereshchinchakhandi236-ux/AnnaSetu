import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  BackupDeliveryAssignment,
  DeliveryStatusHistoryEntry,
  DeliveryTrackingStatus,
} from '../../types';
import { Modal } from '../common/Modal';
import {
  CheckCircle2,
  Clock,
  Truck,
  AlertTriangle,
  XCircle,
  Loader2,
  Navigation,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

export const DeliveryStatusChip: React.FC<{
  status?: DeliveryTrackingStatus | string;
  backupMode?: boolean;
}> = ({ status, backupMode }) => {
  if (!status) return null;

  let tone =
    'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
  if (
    status === 'Completed' ||
    status === 'NGO Receipt Confirmed' ||
    status === 'Delivered' ||
    status === 'Delivery Assigned'
  ) {
    tone =
      'bg-emerald/10 dark:bg-emerald/20 text-emerald-dark dark:text-emerald-300 border-emerald/20';
  } else if (
    status === 'Delivery Failed' ||
    status === 'Donation Expired' ||
    status === 'Assignment Cancelled' ||
    status === 'Request Rejected'
  ) {
    tone =
      'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800';
  } else if (
    status === 'Backup Delivery Activated' ||
    status === 'Backup Request Sent' ||
    status === 'Awaiting Confirmation'
  ) {
    tone =
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${tone}`}
    >
      {backupMode ? <Truck className="w-3 h-3" /> : <Navigation className="w-3 h-3" />}
      <span>{status}</span>
    </span>
  );
};

interface TimelinePanelProps {
  donationId: string;
  compact?: boolean;
}

export const DeliveryTimelineContent: React.FC<TimelinePanelProps> = ({ donationId, compact }) => {
  const { t, formatDate } = useLanguage();
  const [data, setData] = useState<{
    donation?: any;
    active_assignment?: BackupDeliveryAssignment | null;
    history?: DeliveryStatusHistoryEntry[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getDeliveryTimeline(donationId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load delivery timeline.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [donationId]);

  if (loading) {
    return (
      <div className="py-8 flex items-center justify-center gap-2 text-xs text-charcoal/60 dark:text-dark-muted">
        <Loader2 className="w-4 h-4 animate-spin text-secondary" />
        <span>Loading delivery timeline...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
        {error}
      </div>
    );
  }

  const history = data?.history || [];
  const assignment = data?.active_assignment;

  return (
    <div className="space-y-4">
      {assignment && (
        <div className="p-3.5 rounded-2xl bg-surface dark:bg-dark-elevated border border-charcoal/10 dark:border-dark-border space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-primary dark:text-dark-text flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-secondary" />
              <span>{assignment.provider_name}</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-secondary/10 text-secondary font-bold text-[10px] uppercase">
              {assignment.assignment_method.replace('_', ' ')}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-charcoal/70 dark:text-dark-muted">
            {assignment.vehicle_registration && (
              <div>
                Vehicle: <strong className="text-primary dark:text-dark-text">{assignment.vehicle_type} ({assignment.vehicle_registration})</strong>
              </div>
            )}
            {assignment.driver_name && (
              <div>
                Driver: <strong className="text-primary dark:text-dark-text">{assignment.driver_name}</strong>
                {assignment.driver_contact ? ` (${assignment.driver_contact})` : ''}
              </div>
            )}
            {assignment.assisting_ngo_name && (
              <div className="sm:col-span-2 text-emerald-dark dark:text-emerald-300">
                Assisting Partner NGO: <strong>{assignment.assisting_ngo_name}</strong> (Accepting NGO retains receipt confirmation & ownership)
              </div>
            )}
            {assignment.estimated_arrival_time && (
              <div className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  {t('backup.estimatedEtaLabel', 'Estimated Arrival (OSRM Route)')}:{' '}
                  <strong>{formatDate(assignment.estimated_arrival_time)}</strong>
                  {assignment.estimated_distance_km ? ` (${assignment.estimated_distance_km} km)` : ''}
                </span>
              </div>
            )}
            {assignment.confirmed_arrival_time && (
              <div className="flex items-center gap-1 text-emerald-dark dark:text-emerald-300 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {t('backup.confirmedArrivalLabel', 'Confirmed Arrival')}:{' '}
                  {formatDate(assignment.confirmed_arrival_time)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {history.length === 0 ? (
        <div className="p-4 rounded-xl bg-surface dark:bg-dark-elevated text-xs text-charcoal/60 dark:text-dark-muted text-center">
          No delivery status events recorded yet.
        </div>
      ) : (
        <div className={`space-y-2.5 ${compact ? 'max-h-72 overflow-y-auto pr-1' : ''}`}>
          {history.map((entry, idx) => {
            const isFailure = ['Delivery Failed', 'Donation Expired', 'Assignment Cancelled', 'Request Rejected'].includes(
              entry.status
            );
            const isComplete = ['Completed', 'NGO Receipt Confirmed', 'Delivered', 'Delivery Assigned'].includes(
              entry.status
            );
            return (
              <div
                key={entry.id || idx}
                className="flex items-start gap-3 p-3 rounded-xl bg-surface dark:bg-dark-elevated border border-charcoal/5 dark:border-dark-border"
              >
                <div className="mt-0.5 flex-shrink-0">
                  {isFailure ? (
                    <XCircle className="w-4 h-4 text-red-500" />
                  ) : isComplete ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-500" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-primary dark:text-dark-text">{entry.status}</span>
                    <span className="text-[10px] text-charcoal/50 dark:text-dark-muted">
                      {formatDate(entry.timestamp)}
                    </span>
                  </div>
                  {entry.notes && (
                    <p className="text-[11px] text-charcoal/75 dark:text-dark-muted mt-0.5">{entry.notes}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 mt-1 text-[10px] text-charcoal/55 dark:text-dark-muted">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="w-3 h-3" />
                      {entry.updated_by_name} ({entry.updated_by_role})
                    </span>
                    {entry.assignment_method && (
                      <span className="px-1.5 py-0.5 rounded bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border">
                        Method: {entry.assignment_method.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const DeliveryTimelineModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  donationId: string | null;
  foodName?: string;
}> = ({ isOpen, onClose, donationId, foodName }) => {
  const { t } = useLanguage();
  if (!isOpen || !donationId) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${t('backup.deliveryTimeline', 'Delivery Status Timeline')}${foodName ? ` — ${foodName}` : ''}`}
      maxWidth="2xl"
    >
      <DeliveryTimelineContent donationId={donationId} />
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl border border-gray-200 dark:border-dark-border text-xs font-semibold text-charcoal dark:text-dark-text hover:bg-surface dark:hover:bg-dark-elevated"
        >
          Close
        </button>
      </div>
    </Modal>
  );
};
