import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { useTranslation } from 'react-i18next';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  Search,
  Upload,
  AlertCircle,
  Truck,
  PackageCheck,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { QRTrackingBundle } from '../../types';
import { QRCodeCard } from './QRCodeCard';
import { TrackingTimeline } from './TrackingTimeline';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onActionCompleted?: () => void;
  initialDonationId?: string;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  isOpen,
  onClose,
  onActionCompleted,
  initialDonationId,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [manualInput, setManualInput] = useState(initialDonationId || '');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [bundle, setBundle] = useState<QRTrackingBundle | null>(null);
  const [lastScannedRaw, setLastScannedRaw] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setError(null);
      setStatusMessage(null);
      setBundle(null);
      setCameraError(null);
    } else if (initialDonationId) {
      setManualInput(initialDonationId);
      handleVerifyScan(initialDonationId);
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, initialDonationId]);

  const handleVerifyScan = async (
    rawCode: string,
    action: 'view' | 'pickup' | 'deliver' | 'receive' = 'view'
  ) => {
    const clean = rawCode.trim();
    if (!clean) {
      setError(t('qr.enterIdPrompt', 'Please enter a Donation ID, QR ID, or scan a QR code.'));
      return;
    }
    if (action === 'view') {
      setLoading(true);
    } else {
      setActionLoading(true);
    }
    setError(null);
    setStatusMessage(null);

    try {
      const res = await api.scanQR({ qr_input: clean, action });
      setBundle(res);
      setLastScannedRaw(clean);
      setStatusMessage(res.message || t('qr.scanSuccess', 'QR verified successfully.'));
      stopCamera();
      if (action !== 'view' && onActionCompleted) {
        onActionCompleted();
      }
    } catch (err: any) {
      setError(err.message || t('qr.scanFailed', 'Unable to verify scanned QR code.'));
    } finally {
      setLoading(false);
      setActionLoading(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        t('qr.cameraUnsupported', 'Camera API is unavailable on this browser. Please upload a QR image or use Manual Lookup.')
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          scanFrameLoop();
        }
      }, 150);
    } catch {
      setCameraError(
        t(
          'qr.cameraDenied',
          'Camera permission was denied or no camera device is present. You can upload a QR image or enter the Donation/QR ID below.'
        )
      );
      stopCamera();
    }
  };

  const scanFrameLoop = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.height = video.videoHeight;
      canvas.width = video.videoWidth;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (decoded?.data) {
          handleVerifyScan(decoded.data, 'view');
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrameLoop);
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (decoded?.data) {
          handleVerifyScan(decoded.data, 'view');
        } else {
          setError(t('qr.noQrInImage', 'Could not detect a valid QR code inside that image.'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const canVolunteerPickup =
    user?.role === 'volunteer' &&
    bundle?.donation.task_status &&
    ['accepted', 'heading_to_pickup'].includes(bundle.donation.task_status);

  const canVolunteerDeliver =
    user?.role === 'volunteer' &&
    bundle?.donation.task_status &&
    ['picked_up', 'heading_to_delivery'].includes(bundle.donation.task_status);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('qr.scannerTitle', 'Scan or Lookup Donation QR Code')}
      maxWidth="3xl"
    >
      <div className="space-y-5">
        {/* Scanner Controls & Manual Lookup */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Camera / Image Upload Box */}
          <div className="bg-surface dark:bg-dark-elevated rounded-2xl p-4 border border-gray-200 dark:border-dark-border space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs text-primary dark:text-dark-text uppercase tracking-wider">
                {t('qr.cameraScanner', 'Device Camera Scanner')}
              </h4>
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-2.5 py-1 rounded-lg bg-red-100 text-red-700 text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>{t('qr.stopCamera', 'Stop Camera')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-3 py-1.5 rounded-lg bg-secondary text-white text-[11px] font-bold inline-flex items-center gap-1.5 hover:bg-secondary-dark"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{t('qr.startCamera', 'Open Camera')}</span>
                </button>
              )}
            </div>

            {cameraActive && (
              <div className="relative rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                <canvas ref={canvasRef} className="hidden" />
                <div className="absolute inset-0 border-2 border-secondary/70 m-6 rounded-lg pointer-events-none" />
              </div>
            )}

            {cameraError && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800">
                {cameraError}
              </p>
            )}

            <label className="w-full cursor-pointer px-3 py-2 rounded-xl border border-dashed border-gray-300 dark:border-slate-600 bg-white dark:bg-dark-card hover:bg-gray-50 dark:hover:bg-slate-800 text-xs font-semibold text-charcoal dark:text-dark-text flex items-center justify-center gap-2">
              <Upload className="w-3.5 h-3.5 text-secondary" />
              <span>{t('qr.uploadQrImage', 'Upload QR Code Image')}</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleImageFileUpload} />
            </label>
          </div>

          {/* Manual Donation ID / QR ID Lookup */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleVerifyScan(manualInput, 'view');
            }}
            className="bg-surface dark:bg-dark-elevated rounded-2xl p-4 border border-gray-200 dark:border-dark-border flex flex-col justify-between space-y-3"
          >
            <div className="space-y-2">
              <h4 className="font-bold text-xs text-primary dark:text-dark-text uppercase tracking-wider">
                {t('qr.manualLookup', 'Manual Donation / QR ID Lookup')}
              </h4>
              <p className="text-[11px] text-charcoal/65 dark:text-dark-muted">
                {t('qr.manualLookupHint', 'Enter QR tracking code (ASQR-KA-...) or exact Donation ID.')}
              </p>
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="ASQR-KA-2026-... or Donation ID"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card text-xs font-mono text-charcoal dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-secondary/40"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-primary dark:bg-secondary text-white font-bold text-xs flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>{t('qr.lookupVerifyBtn', 'Lookup & Verify')}</span>
            </button>
          </form>
        </div>

        {/* Status / Errors */}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {statusMessage && (
          <div className="p-3.5 rounded-xl bg-emerald/10 border border-emerald/30 flex items-center gap-2 text-xs text-emerald font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Scanned Result & Role Handover Actions */}
        {bundle && (
          <div className="space-y-4">
            {(canVolunteerPickup || canVolunteerDeliver) && (
              <div className="bg-primary/5 dark:bg-secondary/10 border border-primary/15 dark:border-secondary/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-bold text-primary dark:text-dark-text">
                    {t('qr.volunteerHandoverAction', 'Verified Volunteer Handover Step')}
                  </p>
                  <p className="text-charcoal/70 dark:text-dark-muted">
                    {canVolunteerPickup
                      ? t('qr.confirmPickupDesc', 'Confirm collection of food batch from donor via this QR scan.')
                      : t('qr.confirmDeliveryDesc', 'Confirm arrival at NGO facility. Authorized human inspection remains required before distribution.')}
                  </p>
                </div>

                {canVolunteerPickup && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleVerifyScan(lastScannedRaw || bundle.qr_tracking.qr_code_id, 'pickup')}
                    className="px-4 py-2 rounded-xl bg-secondary text-white font-bold text-xs inline-flex items-center gap-1.5 hover:bg-secondary-dark disabled:opacity-50"
                  >
                    <Truck className="w-4 h-4" />
                    <span>{t('qr.confirmPickupBtn', 'Scan & Confirm Pickup')}</span>
                  </button>
                )}

                {canVolunteerDeliver && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleVerifyScan(lastScannedRaw || bundle.qr_tracking.qr_code_id, 'deliver')}
                    className="px-4 py-2 rounded-xl bg-emerald text-white font-bold text-xs inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>{t('qr.confirmDeliveryBtn', 'Scan & Confirm Delivery')}</span>
                  </button>
                )}
              </div>
            )}

            <QRCodeCard bundle={bundle} />
            <TrackingTimeline bundle={bundle} />
          </div>
        )}
      </div>
    </Modal>
  );
};
