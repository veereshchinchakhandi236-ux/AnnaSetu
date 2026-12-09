import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { Modal } from '../common/Modal';
import { api } from '../../services/api';
import { useNotifications } from '../../contexts/NotificationContext';
import { QRTrackingBundle } from '../../types';
import { QRCodeCard } from './QRCodeCard';
import { TrackingTimeline } from './TrackingTimeline';

interface TrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  donationId: string | null;
}

export const TrackingModal: React.FC<TrackingModalProps> = ({ isOpen, onClose, donationId }) => {
  const { t } = useTranslation();
  const { lastTrackingUpdate } = useNotifications();
  const [bundle, setBundle] = useState<QRTrackingBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTracking = useCallback(async () => {
    if (!donationId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.trackDonationQR(donationId);
      setBundle(res);
    } catch (err: any) {
      setError(err.message || t('qr.loadError', 'Unable to load donation tracking details.'));
    } finally {
      setLoading(false);
    }
  }, [donationId, t]);

  useEffect(() => {
    if (isOpen && donationId) {
      loadTracking();
    } else if (!isOpen) {
      setBundle(null);
      setError(null);
    }
  }, [isOpen, donationId, loadTracking]);

  // Real-time Socket.IO timeline sync when event arrives for this open donation
  useEffect(() => {
    if (
      isOpen &&
      donationId &&
      lastTrackingUpdate &&
      lastTrackingUpdate.donation_id === donationId
    ) {
      loadTracking();
    }
  }, [isOpen, donationId, lastTrackingUpdate, loadTracking]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('qr.modalTitle', 'QR Donation Tracking & Traceability')}
      maxWidth="3xl"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-charcoal/60 dark:text-dark-muted">
            {t('qr.realtimeSyncHint', 'Updates automatically when lifecycle milestones occur.')}
          </span>
          <button
            type="button"
            onClick={loadTracking}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-dark-border text-xs font-semibold text-primary dark:text-dark-text hover:bg-surface dark:hover:bg-dark-elevated disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('qr.refresh', 'Refresh')}</span>
          </button>
        </div>

        {loading && !bundle ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-charcoal/60 dark:text-dark-muted">
            <Loader2 className="w-7 h-7 animate-spin text-secondary" />
            <span>{t('qr.loadingTracking', 'Loading live tracking record...')}</span>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-2.5 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : bundle ? (
          <>
            <QRCodeCard bundle={bundle} />
            <TrackingTimeline bundle={bundle} />
          </>
        ) : null}
      </div>
    </Modal>
  );
};
