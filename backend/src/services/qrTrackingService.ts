import crypto from 'crypto';
import QRCode from 'qrcode';
import { config } from '../config.js';
import { db } from '../db/database.js';
import { notificationHub } from './notificationHub.js';
import { ExpiryService } from './expiryService.js';
import {
  Donation,
  DonationTrackingEvent,
  DonorProfile,
  FoodQualityAssessment,
  NGOProfile,
  QRTrackingRecord,
  QRTrackingStatus,
  TrackingEventType,
  User,
  UserRole,
  VolunteerProfile,
} from '../types/index.js';

export const EVENT_LABELS: Record<TrackingEventType, string> = {
  DONATION_CREATED: 'Donation Created',
  QR_CODE_GENERATED: 'QR Code Generated',
  NGO_MATCHED: 'NGO Matched',
  NGO_ACCEPTED: 'NGO Accepted',
  VOLUNTEER_ASSIGNED: 'Volunteer Assigned',
  FOOD_PICKED_UP: 'Food Picked Up',
  FOOD_INSPECTION_COMPLETED: 'Food Inspection Completed',
  FOOD_DELIVERED: 'Food Delivered',
  NGO_RECEIVED_FOOD: 'NGO Received Food',
};

export interface ActorProfilesContext {
  donorProfile?: DonorProfile;
  ngoProfile?: NGOProfile;
  volunteerProfile?: VolunteerProfile;
}

function generateQrSignature(qrCodeId: string, donationId: string): string {
  return crypto
    .createHmac('sha256', config.jwtSecret)
    .update(`${qrCodeId}:${donationId}`)
    .digest('hex')
    .slice(0, 16);
}

function generateUniqueQrCodeId(): string {
  const year = new Date().getFullYear();
  for (let i = 0; i < 10; i++) {
    const token = crypto.randomBytes(3).toString('hex').toUpperCase();
    const candidate = `ASQR-KA-${year}-${token}`;
    if (!db.getQRTrackingByCodeId(candidate)) {
      return candidate;
    }
  }
  return `ASQR-KA-${year}-${Date.now().toString(36).toUpperCase()}`;
}

export class QRTrackingService {
  public static getAuthorizedUserIdsForDonation(donation: Donation): string[] {
    const ids: string[] = [];
    const donor = db.getDonorProfileById(donation.donor_id);
    if (donor?.user_id) ids.push(donor.user_id);

    if (donation.accepted_by_ngo_id) {
      const ngo = db.getNGOProfileById(donation.accepted_by_ngo_id);
      if (ngo?.user_id) ids.push(ngo.user_id);
    }

    if (donation.assigned_volunteer_id) {
      const vol = db.getVolunteerProfileById(donation.assigned_volunteer_id);
      if (vol?.user_id) ids.push(vol.user_id);
    }

    return Array.from(new Set(ids));
  }

  public static verifyActorAccess(
    user: User,
    donation: Donation,
    profiles: ActorProfilesContext,
    mode: 'view' | 'scan' | 'generate'
  ): { allowed: boolean; reason?: string } {
    if (user.role === 'admin') {
      return { allowed: true };
    }

    if (user.role === 'donor') {
      if (profiles.donorProfile?.id && profiles.donorProfile.id === donation.donor_id) {
        return { allowed: true };
      }
      return { allowed: false, reason: 'You are not authorized to access tracking for another donor’s donation.' };
    }

    if (user.role === 'ngo') {
      if (!profiles.ngoProfile) {
        return { allowed: false, reason: 'NGO profile is required.' };
      }
      if (donation.accepted_by_ngo_id === profiles.ngoProfile.id) {
        return { allowed: true };
      }
      const hasMatchedRequest = db
        .getDonationRequests()
        .some((r) => r.donation_id === donation.id && r.ngo_id === profiles.ngoProfile!.id);

      if (mode === 'view' && hasMatchedRequest) {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason: 'This donation is not assigned to your NGO.',
      };
    }

    if (user.role === 'volunteer') {
      if (!profiles.volunteerProfile) {
        return { allowed: false, reason: 'Volunteer profile is required.' };
      }
      const task = db.getVolunteerTasks().find((t) => t.donation_id === donation.id);
      if (task && task.volunteer_id === profiles.volunteerProfile.id) {
        return { allowed: true };
      }
      if (donation.assigned_volunteer_id === profiles.volunteerProfile.id) {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason: 'This donation is not assigned to your volunteer tasks.',
      };
    }

    return { allowed: false, reason: 'Unauthorized role.' };
  }

  public static resolveTrackingStatus(donation: Donation, assessment?: FoodQualityAssessment): QRTrackingStatus {
    if (donation.status === 'cancelled') return 'cancelled';
    if (donation.status === 'expired' || ExpiryService.isDonationExpired(donation)) return 'expired';
    if (donation.status === 'completed') return 'received';
    if (donation.status === 'delivered') return 'delivered';
    if (
      assessment &&
      (assessment.human_inspection_status === 'inspected_accepted' ||
        assessment.human_inspection_status === 'inspected_rejected') &&
      donation.status === 'accepted'
    ) {
      return 'inspected';
    }
    if (donation.status === 'in_transit') return 'in_transit';
    if (donation.status === 'accepted') return 'accepted';
    if (donation.status === 'matched') return 'matched';
    return 'generated';
  }

  private static getLinkedAssessment(donation: Donation): FoodQualityAssessment | undefined {
    return (
      (donation.quality_assessment_id
        ? db.getFoodAssessmentById(donation.quality_assessment_id)
        : undefined) || db.getFoodAssessmentByDonationId(donation.id)
    );
  }

  /**
   * Idempotently ensures a unique QR record exists for a donation and backfills ONLY
   * timeline events corresponding to actions that actually occurred in database history.
   */
  public static ensureQRForDonation(
    donationId: string,
    actor?: { userId: string; userName: string; role: UserRole | 'system' }
  ): QRTrackingRecord | null {
    const donation = db.getDonationById(donationId);
    if (!donation) return null;

    const donorProf = db.getDonorProfileById(donation.donor_id);
    const assessment = this.getLinkedAssessment(donation);
    const currentTrackingStatus = this.resolveTrackingStatus(donation, assessment);

    let qrRecord = db.getQRTrackingByDonationId(donation.id);
    if (!qrRecord) {
      const qrCodeId = generateUniqueQrCodeId();
      const signature = generateQrSignature(qrCodeId, donation.id);
      const qrPayload = JSON.stringify({
        v: 1,
        qr_code_id: qrCodeId,
        donation_id: donation.id,
        sig: signature,
      });

      qrRecord = db.createQRTracking({
        qr_code_id: qrCodeId,
        donation_id: donation.id,
        qr_payload: qrPayload,
        tracking_status: currentTrackingStatus,
        scan_count: 0,
        generated_by_user_id: actor?.userId || donorProf?.user_id || 'system',
        quality_assessment_id: assessment?.id,
      });
    } else if (
      qrRecord.tracking_status !== currentTrackingStatus ||
      (assessment?.id && qrRecord.quality_assessment_id !== assessment.id)
    ) {
      qrRecord =
        db.updateQRTracking(donation.id, {
          tracking_status: currentTrackingStatus,
          ...(assessment?.id && { quality_assessment_id: assessment.id }),
        }) || qrRecord;
    }

    // Backfill strictly real milestones that actually occurred
    db.createTrackingEvent(
      {
        donation_id: donation.id,
        qr_code_id: qrRecord.qr_code_id,
        event_type: 'DONATION_CREATED',
        event_label: EVENT_LABELS.DONATION_CREATED,
        tracking_status: 'generated',
        timestamp: donation.created_at,
        responsible_user_id: donorProf?.user_id || 'system',
        responsible_user_name: donation.donor_name || donorProf?.organization_name || 'Donor',
        responsible_role: 'donor',
        location_label: donation.pickup_address,
        notes: `${donation.food_name} (${donation.quantity_kg} kg, ${donation.meals_count} meals)`,
      },
      true
    );

    db.createTrackingEvent(
      {
        donation_id: donation.id,
        qr_code_id: qrRecord.qr_code_id,
        event_type: 'QR_CODE_GENERATED',
        event_label: EVENT_LABELS.QR_CODE_GENERATED,
        tracking_status: 'generated',
        timestamp: qrRecord.created_at,
        responsible_user_id: actor?.userId || donorProf?.user_id || 'system',
        responsible_user_name: actor?.userName || donation.donor_name || 'AnnaSetu System',
        responsible_role: actor?.role || 'system',
        notes: `Unique Tracking ID: ${qrRecord.qr_code_id}`,
      },
      true
    );

    const requests = db.getDonationRequests().filter((r) => r.donation_id === donation.id);
    if (requests.length > 0) {
      const firstReq = requests[0];
      db.createTrackingEvent(
        {
          donation_id: donation.id,
          qr_code_id: qrRecord.qr_code_id,
          event_type: 'NGO_MATCHED',
          event_label: EVENT_LABELS.NGO_MATCHED,
          tracking_status: 'matched',
          timestamp: firstReq.created_at,
          responsible_user_id: 'system',
          responsible_user_name: firstReq.ngo_name || 'Smart Matching Engine',
          responsible_role: 'system',
          notes: `Matched with ${firstReq.ngo_name || 'Verified NGO'} (${firstReq.match_score}% match)`,
        },
        true
      );
    }

    if (donation.accepted_by_ngo_id) {
      const ngo = db.getNGOProfileById(donation.accepted_by_ngo_id);
      const acceptedReq = requests.find(
        (r) => r.ngo_id === donation.accepted_by_ngo_id && r.status === 'accepted'
      );
      db.createTrackingEvent(
        {
          donation_id: donation.id,
          qr_code_id: qrRecord.qr_code_id,
          event_type: 'NGO_ACCEPTED',
          event_label: EVENT_LABELS.NGO_ACCEPTED,
          tracking_status: 'accepted',
          timestamp: acceptedReq?.responded_at || donation.updated_at,
          responsible_user_id: ngo?.user_id || 'ngo',
          responsible_user_name: ngo?.ngo_name || donation.accepted_ngo_name || 'Verified NGO',
          responsible_role: 'ngo',
          location_label: ngo?.address,
        },
        true
      );
    }

    const task = db.getVolunteerTasks().find((t) => t.donation_id === donation.id);
    if (task?.volunteer_id) {
      const vol = db.getVolunteerProfileById(task.volunteer_id);
      db.createTrackingEvent(
        {
          donation_id: donation.id,
          qr_code_id: qrRecord.qr_code_id,
          event_type: 'VOLUNTEER_ASSIGNED',
          event_label: EVENT_LABELS.VOLUNTEER_ASSIGNED,
          tracking_status: 'accepted',
          timestamp: task.updated_at,
          responsible_user_id: vol?.user_id || 'volunteer',
          responsible_user_name: vol?.full_name || task.volunteer_name || 'Volunteer',
          responsible_role: 'volunteer',
        },
        true
      );
    }

    const pickup = db.getState().pickup_records.find((p) => p.donation_id === donation.id);
    if (pickup) {
      const vol = db.getVolunteerProfileById(pickup.volunteer_id);
      db.createTrackingEvent(
        {
          donation_id: donation.id,
          qr_code_id: qrRecord.qr_code_id,
          event_type: 'FOOD_PICKED_UP',
          event_label: EVENT_LABELS.FOOD_PICKED_UP,
          tracking_status: 'in_transit',
          timestamp: pickup.pickup_time,
          responsible_user_id: vol?.user_id || 'volunteer',
          responsible_user_name: vol?.full_name || task?.volunteer_name || 'Volunteer',
          responsible_role: 'volunteer',
          location_label: donation.pickup_address,
          notes: pickup.notes,
        },
        true
      );
    }

    if (
      assessment &&
      (assessment.human_inspection_status === 'inspected_accepted' ||
        assessment.human_inspection_status === 'inspected_rejected')
    ) {
      db.createTrackingEvent(
        {
          donation_id: donation.id,
          qr_code_id: qrRecord.qr_code_id,
          event_type: 'FOOD_INSPECTION_COMPLETED',
          event_label: EVENT_LABELS.FOOD_INSPECTION_COMPLETED,
          tracking_status: 'inspected',
          timestamp: assessment.inspection_timestamp || assessment.updated_at,
          responsible_user_id: assessment.inspector_id || 'inspector',
          responsible_user_name: assessment.inspector_name || 'Authorized Inspector',
          responsible_role: 'ngo',
          inspection_reference_id: assessment.id,
          notes: `${assessment.human_inspection_status === 'inspected_accepted' ? 'Passed Human Inspection' : 'Rejected on Human Inspection'}: ${assessment.inspection_notes || ''}`.trim(),
        },
        true
      );
    }

    const delivery = db.getDeliveryRecords().find((d) => d.donation_id === donation.id);
    if (delivery) {
      const vol = delivery.volunteer_id ? db.getVolunteerProfileById(delivery.volunteer_id) : undefined;
      db.createTrackingEvent(
        {
          donation_id: donation.id,
          qr_code_id: qrRecord.qr_code_id,
          event_type: 'FOOD_DELIVERED',
          event_label: EVENT_LABELS.FOOD_DELIVERED,
          tracking_status: 'delivered',
          timestamp: delivery.delivery_time,
          responsible_user_id: vol?.user_id || task?.volunteer_id || 'volunteer',
          responsible_user_name: vol?.full_name || task?.volunteer_name || 'Delivery Team',
          responsible_role: 'volunteer',
          location_label: task?.delivery_address,
          notes: delivery.notes,
        },
        true
      );
    }

    if (donation.status === 'completed') {
      const ngo = donation.accepted_by_ngo_id
        ? db.getNGOProfileById(donation.accepted_by_ngo_id)
        : undefined;
      db.createTrackingEvent(
        {
          donation_id: donation.id,
          qr_code_id: qrRecord.qr_code_id,
          event_type: 'NGO_RECEIVED_FOOD',
          event_label: EVENT_LABELS.NGO_RECEIVED_FOOD,
          tracking_status: 'received',
          timestamp: donation.updated_at,
          responsible_user_id: ngo?.user_id || 'ngo',
          responsible_user_name: ngo?.ngo_name || donation.accepted_ngo_name || 'Verified NGO',
          responsible_role: 'ngo',
          location_label: ngo?.address,
        },
        true
      );
    }

    return db.getQRTrackingByDonationId(donation.id) || qrRecord;
  }

  public static recordLifecycleEvent(params: {
    donationId: string;
    eventType: TrackingEventType;
    trackingStatus: QRTrackingStatus;
    responsibleUserId: string;
    responsibleUserName: string;
    responsibleRole: UserRole | 'system';
    inspectionReferenceId?: string;
    notes?: string;
    locationLabel?: string;
    notifyTitle?: string;
    notifyMessage?: string;
    dedupeSameType?: boolean;
  }): DonationTrackingEvent | null {
    const donation = db.getDonationById(params.donationId);
    if (!donation) return null;

    const qrRecord = this.ensureQRForDonation(donation.id, {
      userId: params.responsibleUserId,
      userName: params.responsibleUserName,
      role: params.responsibleRole,
    });
    if (!qrRecord) return null;

    const event = db.createTrackingEvent(
      {
        donation_id: donation.id,
        qr_code_id: qrRecord.qr_code_id,
        event_type: params.eventType,
        event_label: EVENT_LABELS[params.eventType],
        tracking_status: params.trackingStatus,
        timestamp: new Date().toISOString(),
        responsible_user_id: params.responsibleUserId,
        responsible_user_name: params.responsibleUserName,
        responsible_role: params.responsibleRole,
        inspection_reference_id: params.inspectionReferenceId,
        notes: params.notes,
        location_label: params.locationLabel,
      },
      params.dedupeSameType ?? true
    );

    db.updateQRTracking(donation.id, {
      tracking_status: params.trackingStatus,
      ...(params.inspectionReferenceId && { quality_assessment_id: params.inspectionReferenceId }),
    });

    const authorizedUserIds = this.getAuthorizedUserIdsForDonation(donation);
    notificationHub.emitTrackingUpdate(authorizedUserIds, {
      donation_id: donation.id,
      qr_code_id: qrRecord.qr_code_id,
      tracking_status: params.trackingStatus,
      event,
    });

    if (params.notifyTitle && params.notifyMessage) {
      const donorProf = db.getDonorProfileById(donation.donor_id);
      const ngoProf = donation.accepted_by_ngo_id
        ? db.getNGOProfileById(donation.accepted_by_ngo_id)
        : undefined;
      const volProf = donation.assigned_volunteer_id
        ? db.getVolunteerProfileById(donation.assigned_volunteer_id)
        : undefined;

      if (donorProf?.user_id && donorProf.user_id !== params.responsibleUserId) {
        db.createNotification({
          user_id: donorProf.user_id,
          title: params.notifyTitle,
          message: params.notifyMessage,
          type: 'status_update',
          link_url: '/donor/dashboard',
          dedupe_key: `qr-evt:${donation.id}:${params.eventType}:donor`,
        });
      }
      if (ngoProf?.user_id && ngoProf.user_id !== params.responsibleUserId) {
        db.createNotification({
          user_id: ngoProf.user_id,
          title: params.notifyTitle,
          message: params.notifyMessage,
          type: 'status_update',
          link_url: '/ngo/dashboard',
          dedupe_key: `qr-evt:${donation.id}:${params.eventType}:ngo`,
        });
      }
      if (volProf?.user_id && volProf.user_id !== params.responsibleUserId) {
        db.createNotification({
          user_id: volProf.user_id,
          title: params.notifyTitle,
          message: params.notifyMessage,
          type: 'status_update',
          link_url: '/volunteer/dashboard',
          dedupe_key: `qr-evt:${donation.id}:${params.eventType}:vol`,
        });
      }
    }

    return event;
  }

  public static resolveInputIdentifier(rawInput: string): {
    donation?: Donation;
    qrRecord?: QRTrackingRecord;
    error?: string;
  } {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) {
      return { error: 'Please provide a QR payload, QR ID, or Donation ID.' };
    }

    // 1. JSON QR Payload
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (!parsed.qr_code_id || !parsed.donation_id || !parsed.sig) {
          return { error: 'Incomplete QR tracking payload.' };
        }
        const expectedSig = generateQrSignature(String(parsed.qr_code_id), String(parsed.donation_id));
        if (String(parsed.sig) !== expectedSig) {
          return { error: 'QR signature verification failed. Code may be invalid or tampered.' };
        }
        const donation = db.getDonationById(String(parsed.donation_id));
        const qrRecord = db.getQRTrackingByCodeId(String(parsed.qr_code_id));
        if (!donation) {
          return { error: 'Referenced food donation no longer exists.' };
        }
        return { donation, qrRecord };
      } catch {
        return { error: 'Invalid QR code payload format.' };
      }
    }

    // 2. Direct QR Code ID (ASQR-...)
    const byQrCode = db.getQRTrackingByCodeId(trimmed);
    if (byQrCode) {
      const donation = db.getDonationById(byQrCode.donation_id);
      if (!donation) return { error: 'Donation associated with QR code was not found.' };
      return { donation, qrRecord: byQrCode };
    }

    // 3. Direct Donation ID
    const byDonationId = db.getDonationById(trimmed);
    if (byDonationId) {
      const qrRecord = db.getQRTrackingByDonationId(byDonationId.id);
      return { donation: byDonationId, qrRecord };
    }

    return { error: 'No matching food donation or QR tracking record found.' };
  }

  public static async buildTrackingBundle(
    donationId: string,
    includeQrImages: boolean = true
  ) {
    const rawDonation = db.getDonationById(donationId);
    if (!rawDonation) return null;

    const qrRecord = this.ensureQRForDonation(rawDonation.id);
    if (!qrRecord) return null;

    const hydratedDonation = ExpiryService.hydrateDonation(rawDonation);
    const events = db.getTrackingEventsByDonationId(rawDonation.id);
    const assessment = this.getLinkedAssessment(rawDonation);
    const task = db.getVolunteerTasks().find((t) => t.donation_id === rawDonation.id);
    const donorProf = db.getDonorProfileById(rawDonation.donor_id);
    const ngoProf = rawDonation.accepted_by_ngo_id
      ? db.getNGOProfileById(rawDonation.accepted_by_ngo_id)
      : undefined;
    const volProf = rawDonation.assigned_volunteer_id
      ? db.getVolunteerProfileById(rawDonation.assigned_volunteer_id)
      : undefined;

    let qrImageDataUrl: string | undefined;
    let qrSvg: string | undefined;
    if (includeQrImages) {
      qrImageDataUrl = await QRCode.toDataURL(qrRecord.qr_payload, {
        width: 320,
        margin: 2,
        color: { dark: '#17243A', light: '#FFFFFF' },
      });
      qrSvg = await QRCode.toString(qrRecord.qr_payload, {
        type: 'svg',
        margin: 1,
        color: { dark: '#17243A', light: '#FFFFFF' },
      });
    }

    // Strict privacy: never expose phone numbers or personal emails
    const sanitizedDonation = {
      id: hydratedDonation.id,
      food_name: hydratedDonation.food_name,
      food_category: hydratedDonation.food_category,
      quantity_kg: hydratedDonation.quantity_kg,
      meals_count: hydratedDonation.meals_count,
      is_vegetarian: hydratedDonation.is_vegetarian,
      status: hydratedDonation.status,
      urgency_level: hydratedDonation.urgency_level,
      remaining_minutes: hydratedDonation.remaining_minutes,
      expiry_time: hydratedDonation.expiry_time,
      pickup_deadline: hydratedDonation.pickup_deadline,
      pickup_address: hydratedDonation.pickup_address,
      district: donorProf?.district || ngoProf?.district || 'Bagalkote',
      donor_organization: hydratedDonation.donor_name || donorProf?.organization_name || 'Verified Donor',
      ngo_organization: hydratedDonation.accepted_ngo_name || ngoProf?.ngo_name || null,
      volunteer_name: hydratedDonation.assigned_volunteer_name || volProf?.full_name || null,
      task_id: task?.id || null,
      task_status: task?.status || null,
      created_at: hydratedDonation.created_at,
      updated_at: hydratedDonation.updated_at,
    };

    const inspectionSummary = assessment
      ? {
          assessment_id: assessment.id,
          detected_food_category: assessment.detected_food_category,
          visual_assessment: assessment.visual_assessment,
          ai_recommendation: assessment.ai_recommendation,
          confidence_label: assessment.confidence_label,
          assessment_timestamp: assessment.assessment_timestamp,
          requires_human_inspection: true,
          human_inspection_status: assessment.human_inspection_status,
          inspector_name: assessment.inspector_name || null,
          inspection_notes: assessment.inspection_notes || null,
          inspection_timestamp: assessment.inspection_timestamp || null,
          disclaimer: assessment.disclaimer,
          approved_for_distribution: assessment.human_inspection_status === 'inspected_accepted',
        }
      : {
          assessment_id: null,
          detected_food_category: null,
          visual_assessment: null,
          ai_recommendation: null,
          confidence_label: null,
          assessment_timestamp: null,
          requires_human_inspection: true,
          human_inspection_status: 'pending' as const,
          inspector_name: null,
          inspection_notes: 'No FreshCheck AI image linked yet. Mandatory authorized human inspection is required before distribution.',
          inspection_timestamp: null,
          disclaimer:
            'Preliminary AI screening does not replace authorized physical human inspection prior to food distribution.',
          approved_for_distribution: false,
        };

    return {
      qr_tracking: qrRecord,
      qr_image_data_url: qrImageDataUrl,
      qr_svg: qrSvg,
      donation: sanitizedDonation,
      inspection: inspectionSummary,
      events,
    };
  }
}
