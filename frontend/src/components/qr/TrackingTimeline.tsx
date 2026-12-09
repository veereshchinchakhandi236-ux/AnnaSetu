import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Clock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  AlertTriangle,
} from 'lucide-react';
import { QRTrackingBundle } from '../../types';

interface TrackingTimelineProps {
  bundle: QRTrackingBundle;
}

const ROLE_LABEL_MAP: Record<string, string> = {
  donor: 'Donor',
  ngo: 'NGO',
  volunteer: 'Volunteer',
  admin: 'Admin',
  system: 'AnnaSetu System',
};

export const TrackingTimeline: React.FC<TrackingTimelineProps> = ({ bundle }) => {
  const { t } = useTranslation();
  const { events, inspection } = bundle;

  const isAcceptedInspection = inspection.human_inspection_status === 'inspected_accepted';
  const isRejectedInspection = inspection.human_inspection_status === 'inspected_rejected';

  return (
    <div className="space-y-5">
      {/* Food Inspection & FreshCheck AI Panel */}
      <div className="bg-white dark:bg-dark-card rounded-2xl border border-charcoal/10 dark:border-dark-border p-4 sm:p-5 shadow-soft dark:shadow-dark-soft space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-secondary" />
            <h4 className="font-bold text-sm text-primary dark:text-dark-text">
              {t('qr.inspectionPanelTitle', 'FreshCheck AI & Human Food Inspection')}
            </h4>
          </div>
          {isAcceptedInspection ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald/15 text-emerald border border-emerald/30">
              <ShieldCheck className="w-3.5 h-3.5" />
              {t('qr.inspectionAccepted', 'Human Inspection Passed')}
            </span>
          ) : isRejectedInspection ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
              <AlertTriangle className="w-3.5 h-3.5" />
              {t('qr.inspectionRejected', 'Rejected on Inspection')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              <Clock className="w-3.5 h-3.5" />
              {t('qr.inspectionPending', 'Human Inspection Pending')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-surface dark:bg-dark-elevated p-3.5 rounded-xl border border-gray-200/70 dark:border-dark-border">
          <div>
            <p className="text-[11px] text-charcoal/60 dark:text-dark-muted">
              {t('qr.aiVisualResult', 'FreshCheck AI Preliminary Screening')}
            </p>
            <p className="font-bold text-primary dark:text-dark-text mt-0.5">
              {inspection.visual_assessment || t('qr.noAiScanAttached', 'Not linked yet')}
            </p>
            {inspection.detected_food_category && (
              <p className="text-[11px] text-charcoal/70 dark:text-dark-muted mt-0.5">
                {inspection.detected_food_category} ({t('qr.confidence', 'Confidence')}: {inspection.confidence_label})
              </p>
            )}
          </div>

          <div>
            <p className="text-[11px] text-charcoal/60 dark:text-dark-muted">
              {t('qr.humanInspectionResult', 'Authorized Human Inspection')}
            </p>
            <p className="font-bold text-primary dark:text-dark-text mt-0.5">
              {isAcceptedInspection
                ? t('qr.inspectionAccepted', 'Accepted for Distribution')
                : isRejectedInspection
                ? t('qr.inspectionRejected', 'Rejected — Do Not Distribute')
                : t('qr.inspectionPending', 'Pending Physical Check')}
            </p>
            {inspection.inspector_name && (
              <p className="text-[11px] text-charcoal/70 dark:text-dark-muted mt-0.5">
                {t('qr.inspector', 'Inspector')}: {inspection.inspector_name}
                {inspection.inspection_timestamp &&
                  ` • ${new Date(inspection.inspection_timestamp).toLocaleString()}`}
              </p>
            )}
          </div>
        </div>

        {inspection.inspection_notes && (
          <p className="text-xs text-charcoal/80 dark:text-dark-text bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-lg px-3 py-2">
            <span className="font-bold">{t('qr.inspectionRemarks', 'Inspection Remarks')}:</span>{' '}
            {inspection.inspection_notes}
          </p>
        )}

        <div className="flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/60 rounded-xl px-3 py-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{inspection.disclaimer}</span>
        </div>
      </div>

      {/* Real Event Timeline (Strictly Observed Events Only) */}
      <div className="bg-white dark:bg-dark-card rounded-2xl border border-charcoal/10 dark:border-dark-border p-4 sm:p-5 shadow-soft dark:shadow-dark-soft">
        <h4 className="font-bold text-sm text-primary dark:text-dark-text mb-4">
          {t('qr.timelineTitle', 'Verified Donation Traceability Timeline')}
        </h4>

        {events.length === 0 ? (
          <p className="text-xs text-charcoal/60 dark:text-dark-muted py-4 text-center">
            {t('qr.noEventsYet', 'No tracking events have been recorded yet.')}
          </p>
        ) : (
          <ol className="relative border-s-2 border-emerald/30 dark:border-emerald/40 ms-3 space-y-5">
            {events.map((evt, idx) => {
              const isLatest = idx === events.length - 1;
              return (
                <li key={evt.id} className="ms-5">
                  <span
                    className={`absolute -start-[11px] flex items-center justify-center w-5 h-5 rounded-full ring-4 ring-white dark:ring-dark-card ${
                      isLatest ? 'bg-secondary text-white' : 'bg-emerald text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                  </span>

                  <div className="bg-surface dark:bg-dark-elevated rounded-xl p-3 border border-gray-200/70 dark:border-dark-border">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-xs sm:text-sm text-primary dark:text-dark-text">
                        {evt.event_label}
                      </p>
                      <span className="text-[11px] font-mono text-charcoal/60 dark:text-dark-muted">
                        {new Date(evt.timestamp).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-charcoal/75 dark:text-dark-muted">
                      <span className="inline-flex items-center gap-1 font-semibold text-primary dark:text-dark-text">
                        <UserCheck className="w-3 h-3 text-secondary" />
                        {evt.responsible_user_name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-primary/10 dark:bg-white/10 text-primary dark:text-dark-text font-semibold text-[10px]">
                        {ROLE_LABEL_MAP[evt.responsible_role] || evt.responsible_role}
                      </span>
                      {evt.location_label && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-emerald" />
                          {evt.location_label}
                        </span>
                      )}
                    </div>

                    {evt.notes && (
                      <p className="text-xs text-charcoal/75 dark:text-dark-muted mt-1.5">
                        {evt.notes}
                      </p>
                    )}

                    {evt.inspection_reference_id && (
                      <p className="text-[10px] font-mono text-emerald mt-1">
                        Inspection Ref: {evt.inspection_reference_id}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
};
