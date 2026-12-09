import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useTranslation } from 'react-i18next';
import { Download, Printer, QrCode, ShieldCheck, ScanLine } from 'lucide-react';
import { QRTrackingBundle } from '../../types';

interface QRCodeCardProps {
  bundle: QRTrackingBundle;
}

const STATUS_BADGE_MAP: Record<string, { labelKey: string; fallback: string; cls: string }> = {
  generated: {
    labelKey: 'qr.statusGenerated',
    fallback: 'QR Generated',
    cls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  matched: {
    labelKey: 'qr.statusMatched',
    fallback: 'NGO Matched',
    cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800',
  },
  accepted: {
    labelKey: 'qr.statusAccepted',
    fallback: 'NGO Accepted',
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  },
  in_transit: {
    labelKey: 'qr.statusInTransit',
    fallback: 'In Transit',
    cls: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800',
  },
  inspected: {
    labelKey: 'qr.statusInspected',
    fallback: 'Inspected',
    cls: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800',
  },
  delivered: {
    labelKey: 'qr.statusDelivered',
    fallback: 'Delivered',
    cls: 'bg-emerald/15 text-emerald border-emerald/30',
  },
  received: {
    labelKey: 'qr.statusReceived',
    fallback: 'NGO Received',
    cls: 'bg-emerald/20 text-emerald border-emerald/40',
  },
  expired: {
    labelKey: 'qr.statusExpired',
    fallback: 'Expired',
    cls: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800',
  },
  cancelled: {
    labelKey: 'qr.statusCancelled',
    fallback: 'Cancelled',
    cls: 'bg-gray-100 text-gray-600 border-gray-300 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700',
  },
};

export const QRTrackingStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const { t } = useTranslation();
  const cfg = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.generated;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${cfg.cls}`}>
      {t(cfg.labelKey, cfg.fallback)}
    </span>
  );
};

export const QRCodeCard: React.FC<QRCodeCardProps> = ({ bundle }) => {
  const { t } = useTranslation();
  const { qr_tracking, donation } = bundle;
  const [dataUrl, setDataUrl] = useState<string>(bundle.qr_image_data_url || '');

  useEffect(() => {
    if (bundle.qr_image_data_url) {
      setDataUrl(bundle.qr_image_data_url);
      return;
    }
    QRCode.toDataURL(qr_tracking.qr_payload, {
      width: 320,
      margin: 2,
      color: { dark: '#17243A', light: '#FFFFFF' },
    })
      .then(setDataUrl)
      .catch(() => {});
  }, [bundle.qr_image_data_url, qr_tracking.qr_payload]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `AnnaSetu-QR-${qr_tracking.qr_code_id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    if (!dataUrl) return;
    const printWin = window.open('', '_blank', 'width=480,height=640');
    if (!printWin) return;
    printWin.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>AnnaSetu Food Donation QR - ${qr_tracking.qr_code_id}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #17243A; text-align: center; }
            .card { border: 2px solid #17243A; border-radius: 16px; padding: 20px; max-width: 360px; margin: 0 auto; }
            .brand { font-size: 20px; font-weight: 800; margin-bottom: 4px; }
            .sub { font-size: 11px; color: #F47745; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 14px; }
            img { width: 220px; height: 220px; display: block; margin: 12px auto; }
            .meta { font-size: 12px; text-align: left; background: #F7F5F0; padding: 12px; border-radius: 10px; line-height: 1.6; }
            .code { font-family: monospace; font-weight: 700; font-size: 13px; margin: 6px 0 12px; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="brand">AnnaSetu (ಅನ್ನಸೇತು)</div>
            <div class="sub">Verified Food Batch Tracking Tag</div>
            <img src="${dataUrl}" alt="Donation QR Code" />
            <div class="code">${qr_tracking.qr_code_id}</div>
            <div class="meta">
              <strong>Food Batch:</strong> ${donation.food_name}<br/>
              <strong>Quantity:</strong> ${donation.quantity_kg} kg (${donation.meals_count} meals)<br/>
              <strong>Donor:</strong> ${donation.donor_organization}<br/>
              <strong>Donation ID:</strong> ${donation.id}<br/>
              <strong>Generated:</strong> ${new Date(qr_tracking.created_at).toLocaleString()}
            </div>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  return (
    <div className="bg-white dark:bg-dark-card rounded-2xl border border-charcoal/10 dark:border-dark-border p-5 shadow-soft dark:shadow-dark-soft space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/10 dark:bg-secondary/20 flex items-center justify-center text-primary dark:text-secondary">
            <QrCode className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-primary dark:text-dark-text">
              {t('qr.trackingCodeTitle', 'Food Donation QR Label')}
            </h3>
            <p className="text-[11px] font-mono text-charcoal/60 dark:text-dark-muted">
              {qr_tracking.qr_code_id}
            </p>
          </div>
        </div>
        <QRTrackingStatusBadge status={qr_tracking.tracking_status} />
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5 bg-surface dark:bg-dark-elevated rounded-2xl p-4 border border-gray-200/80 dark:border-dark-border">
        <div className="bg-white p-2.5 rounded-xl border border-gray-200 shadow-xs shrink-0">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR Code for ${donation.food_name}`}
              className="w-36 h-36 sm:w-40 sm:h-40 object-contain"
            />
          ) : (
            <div className="w-36 h-36 flex items-center justify-center text-xs text-charcoal/50">
              {t('common.loading', 'Loading...')}
            </div>
          )}
        </div>

        <div className="flex-1 w-full space-y-2 text-xs">
          <p className="font-bold text-sm text-primary dark:text-dark-text">{donation.food_name}</p>
          <div className="space-y-1 text-charcoal/75 dark:text-dark-muted">
            <p>
              <span className="font-semibold text-charcoal dark:text-dark-text">{t('qr.donationId', 'Donation ID')}:</span>{' '}
              <span className="font-mono break-all">{donation.id}</span>
            </p>
            <p>
              <span className="font-semibold text-charcoal dark:text-dark-text">{t('qr.quantity', 'Batch Size')}:</span>{' '}
              {donation.quantity_kg} kg ({donation.meals_count} {t('common.meals', 'meals')})
            </p>
            <p>
              <span className="font-semibold text-charcoal dark:text-dark-text">{t('qr.donor', 'Donor')}:</span>{' '}
              {donation.donor_organization}
            </p>
            {donation.ngo_organization && (
              <p>
                <span className="font-semibold text-charcoal dark:text-dark-text">{t('qr.assignedNgo', 'Assigned NGO')}:</span>{' '}
                {donation.ngo_organization}
              </p>
            )}
            <p className="flex items-center gap-1.5 pt-0.5 text-[11px] text-emerald font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t('qr.signedTagNote', 'HMAC-Verified Traceability Identifier')}</span>
            </p>
            <p className="flex items-center gap-1.5 text-[11px] text-charcoal/60 dark:text-dark-muted">
              <ScanLine className="w-3.5 h-3.5 shrink-0" />
              <span>
                {t('qr.scanCount', 'Total Verified Scans')}: <strong>{qr_tracking.scan_count || 0}</strong>
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleDownload}
          disabled={!dataUrl}
          className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-primary dark:bg-secondary text-white hover:opacity-95 font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t('qr.downloadQr', 'Download QR Code')}</span>
        </button>
        <button
          type="button"
          onClick={handlePrint}
          disabled={!dataUrl}
          className="flex-1 sm:flex-none px-4 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text hover:bg-surface dark:hover:bg-slate-800 font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{t('qr.printQr', 'Print QR Code')}</span>
        </button>
      </div>
    </div>
  );
};
