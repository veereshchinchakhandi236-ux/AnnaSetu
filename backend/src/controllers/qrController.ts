import { Response } from 'express';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { ExpiryService } from '../services/expiryService.js';
import { QRTrackingService } from '../services/qrTrackingService.js';

export const qrController = {
  // POST /api/qr/generate/:donationId
  async generateQR(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const { donationId } = req.params;
      const donation = db.getDonationById(donationId);
      if (!donation) {
        res.status(404).json({ error: 'Food donation not found.' });
        return;
      }

      const access = QRTrackingService.verifyActorAccess(
        req.user,
        donation,
        {
          donorProfile: req.donorProfile,
          ngoProfile: req.ngoProfile,
          volunteerProfile: req.volunteerProfile,
        },
        'generate'
      );

      if (!access.allowed || (req.user.role !== 'donor' && req.user.role !== 'admin')) {
        res.status(403).json({
          error: access.reason || 'Only the owning donor or administrator can generate donation QR codes.',
        });
        return;
      }

      const existing = db.getQRTrackingByDonationId(donation.id);
      QRTrackingService.ensureQRForDonation(donation.id, {
        userId: req.user.id,
        userName: req.donorProfile?.organization_name || req.user.name,
        role: req.user.role,
      });

      const bundle = await QRTrackingService.buildTrackingBundle(donation.id, true);
      res.status(existing ? 200 : 201).json({
        message: existing
          ? 'Existing unique QR tracking code retrieved.'
          : 'Unique QR tracking code generated successfully.',
        already_existed: Boolean(existing),
        ...bundle,
      });
    } catch {
      res.status(500).json({ error: 'Failed to generate donation QR code.' });
    }
  },

  // GET /api/qr/:donationId
  async getQR(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const { donationId } = req.params;
      const resolved = QRTrackingService.resolveInputIdentifier(donationId);
      if (!resolved.donation) {
        res.status(404).json({ error: 'Food donation QR record not found.' });
        return;
      }

      const access = QRTrackingService.verifyActorAccess(
        req.user,
        resolved.donation,
        {
          donorProfile: req.donorProfile,
          ngoProfile: req.ngoProfile,
          volunteerProfile: req.volunteerProfile,
        },
        'view'
      );

      if (!access.allowed) {
        res.status(403).json({ error: access.reason || 'Access denied.' });
        return;
      }

      const bundle = await QRTrackingService.buildTrackingBundle(resolved.donation.id, true);
      res.json(bundle);
    } catch {
      res.status(500).json({ error: 'Failed to load donation QR code.' });
    }
  },

  // GET /api/qr/track/:donationId
  async trackDonation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const { donationId } = req.params;
      const resolved = QRTrackingService.resolveInputIdentifier(donationId);
      if (!resolved.donation) {
        res.status(404).json({ error: 'Matching food donation tracking record not found.' });
        return;
      }

      const access = QRTrackingService.verifyActorAccess(
        req.user,
        resolved.donation,
        {
          donorProfile: req.donorProfile,
          ngoProfile: req.ngoProfile,
          volunteerProfile: req.volunteerProfile,
        },
        'view'
      );

      if (!access.allowed) {
        res.status(403).json({ error: access.reason || 'Not authorized to track this donation.' });
        return;
      }

      ExpiryService.evaluateAndSweepDonations();
      const bundle = await QRTrackingService.buildTrackingBundle(resolved.donation.id, true);
      res.json(bundle);
    } catch {
      res.status(500).json({ error: 'Failed to retrieve donation tracking details.' });
    }
  },

  // GET /api/qr/history/:donationId
  async getHistory(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const { donationId } = req.params;
      const resolved = QRTrackingService.resolveInputIdentifier(donationId);
      if (!resolved.donation) {
        res.status(404).json({ error: 'Donation history not found.' });
        return;
      }

      const access = QRTrackingService.verifyActorAccess(
        req.user,
        resolved.donation,
        {
          donorProfile: req.donorProfile,
          ngoProfile: req.ngoProfile,
          volunteerProfile: req.volunteerProfile,
        },
        'view'
      );

      if (!access.allowed) {
        res.status(403).json({ error: access.reason || 'Not authorized to view this history.' });
        return;
      }

      const qr = QRTrackingService.ensureQRForDonation(resolved.donation.id);
      const events = db.getTrackingEventsByDonationId(resolved.donation.id);

      res.json({
        donation_id: resolved.donation.id,
        qr_code_id: qr?.qr_code_id,
        tracking_status: qr?.tracking_status,
        scan_count: qr?.scan_count || 0,
        last_scanned_at: qr?.last_scanned_at || null,
        events,
      });
    } catch {
      res.status(500).json({ error: 'Failed to load tracking history.' });
    }
  },

  // POST /api/qr/scan
  async scanQR(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const { qr_input, donation_id, qr_code_id, action = 'view', notes } = req.body;
      const rawLookup = qr_input || qr_code_id || donation_id;

      if (!rawLookup || typeof rawLookup !== 'string') {
        res.status(400).json({ error: 'Please provide a valid QR code payload or Donation ID.' });
        return;
      }

      const resolved = QRTrackingService.resolveInputIdentifier(rawLookup);
      if (resolved.error || !resolved.donation) {
        res.status(404).json({ error: resolved.error || 'Tracking record not found.' });
        return;
      }

      const donation = resolved.donation;
      const access = QRTrackingService.verifyActorAccess(
        req.user,
        donation,
        {
          donorProfile: req.donorProfile,
          ngoProfile: req.ngoProfile,
          volunteerProfile: req.volunteerProfile,
        },
        'scan'
      );

      if (!access.allowed) {
        res.status(403).json({ error: access.reason || 'You are not authorized to scan this donation QR code.' });
        return;
      }

      const qrRecord = QRTrackingService.ensureQRForDonation(donation.id);
      if (!qrRecord) {
        res.status(500).json({ error: 'Unable to initialize QR tracking record.' });
        return;
      }

      // Record scan audit metadata
      db.updateQRTracking(donation.id, {
        scan_count: (qrRecord.scan_count || 0) + 1,
        last_scanned_at: new Date().toISOString(),
        last_scanned_by_user_id: req.user.id,
        last_scanned_by_role: req.user.role,
      });

      const task = db.getVolunteerTasks().find((t) => t.donation_id === donation.id);
      const assessment =
        (donation.quality_assessment_id
          ? db.getFoodAssessmentById(donation.quality_assessment_id)
          : undefined) || db.getFoodAssessmentByDonationId(donation.id);

      let actionMessage = 'QR code verified successfully.';

      // Optional step advancement triggered via verified QR scan
      if (action === 'pickup') {
        if (
          req.user.role !== 'volunteer' ||
          !req.volunteerProfile ||
          !task ||
          task.volunteer_id !== req.volunteerProfile.id
        ) {
          res.status(403).json({ error: 'Only the assigned volunteer can confirm food pickup via QR scan.' });
          return;
        }
        if (ExpiryService.isDonationExpired(donation)) {
          res.status(400).json({ error: 'Cannot pick up expired food batch. Contact NGO/admin.' });
          return;
        }
        if (!['accepted', 'heading_to_pickup'].includes(task.status)) {
          res.status(400).json({ error: `Cannot confirm pickup while task status is '${task.status}'.` });
          return;
        }

        db.updateVolunteerTask(task.id, { status: 'picked_up', notes: notes || task.notes });
        db.createPickupRecord({
          task_id: task.id,
          donation_id: donation.id,
          volunteer_id: req.volunteerProfile.id,
          donor_id: donation.donor_id,
          pickup_time: new Date().toISOString(),
          food_condition_verified: true,
          quantity_collected_kg: task.quantity_kg || donation.quantity_kg,
          donor_signature_or_code: task.verification_code,
          notes: notes || 'Pickup confirmed via QR verification scan.',
        });
        db.updateDonation(donation.id, { status: 'in_transit' });

        QRTrackingService.recordLifecycleEvent({
          donationId: donation.id,
          eventType: 'FOOD_PICKED_UP',
          trackingStatus: 'in_transit',
          responsibleUserId: req.user.id,
          responsibleUserName: req.volunteerProfile.full_name,
          responsibleRole: 'volunteer',
          locationLabel: donation.pickup_address,
          notes: notes || 'Verified pickup via QR scan.',
          notifyTitle: 'Food Picked Up (QR Verified)',
          notifyMessage: `${req.volunteerProfile.full_name} scanned QR and collected "${donation.food_name}".`,
        });

        actionMessage = 'Food pickup confirmed via QR verification.';
      } else if (action === 'deliver') {
        if (
          req.user.role !== 'volunteer' ||
          !req.volunteerProfile ||
          !task ||
          task.volunteer_id !== req.volunteerProfile.id
        ) {
          res.status(403).json({ error: 'Only the assigned volunteer can confirm delivery via QR scan.' });
          return;
        }
        if (!['picked_up', 'heading_to_delivery'].includes(task.status)) {
          res.status(400).json({ error: `Cannot confirm delivery while task status is '${task.status}'.` });
          return;
        }

        const alreadyDelivered = Boolean(db.getDeliveryRecordByTaskId(task.id));
        db.updateVolunteerTask(task.id, { status: 'delivered', notes: notes || task.notes });
        db.updateDonation(donation.id, { status: 'delivered' });
        db.updateVolunteerProfile(req.volunteerProfile.id, { availability_status: 'available' });

        if (!alreadyDelivered) {
          db.createDeliveryRecord({
            task_id: task.id,
            donation_id: donation.id,
            volunteer_id: req.volunteerProfile.id,
            ngo_id: task.ngo_id,
            delivery_time: new Date().toISOString(),
            recipient_signature_or_code: task.verification_code,
            meals_distributed_count: task.meals_count || donation.meals_count,
            notes: notes || 'Delivered to NGO and confirmed via QR scan.',
            rating: 5.0,
          });
          db.updateVolunteerProfile(req.volunteerProfile.id, {
            total_deliveries_completed: (req.volunteerProfile.total_deliveries_completed || 0) + 1,
          });
        }

        QRTrackingService.recordLifecycleEvent({
          donationId: donation.id,
          eventType: 'FOOD_DELIVERED',
          trackingStatus: 'delivered',
          responsibleUserId: req.user.id,
          responsibleUserName: req.volunteerProfile.full_name,
          responsibleRole: 'volunteer',
          locationLabel: task.delivery_address,
          notes: notes || 'Verified delivery arrival via QR scan.',
          notifyTitle: 'Food Arrived at NGO (QR Verified)',
          notifyMessage: `${req.volunteerProfile.full_name} delivered "${donation.food_name}" and scanned QR at handover.`,
        });

        actionMessage = 'Delivery logged via QR scan. NGO human inspection required before distribution.';
      } else if (action === 'receive') {
        // Guardrail: QR scan never auto-approves food safety! Human inspection is mandatory.
        if (req.user.role !== 'ngo' || !req.ngoProfile || donation.accepted_by_ngo_id !== req.ngoProfile.id) {
          res.status(403).json({ error: 'Only the assigned NGO can confirm receipt.' });
          return;
        }
        if (assessment?.human_inspection_status === 'inspected_rejected') {
          res.status(400).json({
            error: 'This food batch was rejected during human food safety inspection and cannot be distributed.',
          });
          return;
        }
        if (!assessment || assessment.human_inspection_status !== 'inspected_accepted') {
          res.status(400).json({
            error:
              'Authorized human food inspection must be recorded as Accepted in FreshCheck before confirming receipt/distribution.',
            requires_human_inspection: true,
          });
          return;
        }
        if (donation.status === 'completed') {
          res.status(400).json({ error: 'Receipt for this donation has already been confirmed.' });
          return;
        }
        res.status(400).json({
          error: 'Please complete the verified handover confirmation flow with the NGO verification code.',
        });
        return;
      }

      const bundle = await QRTrackingService.buildTrackingBundle(donation.id, true);
      res.json({
        message: actionMessage,
        scanned_by: {
          id: req.user.id,
          name: req.user.name,
          role: req.user.role,
        },
        ...bundle,
      });
    } catch {
      res.status(500).json({ error: 'Failed to process QR code scan.' });
    }
  },

  // GET /api/qr/admin/overview
  async getAdminOverview(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }

      ExpiryService.evaluateAndSweepDonations();
      const { search, status, district, startDate, endDate, delayed_only } = req.query;

      const allDonations = db.getDonations();
      const nowMs = Date.now();
      const startMs = typeof startDate === 'string' && startDate ? Date.parse(startDate) : null;
      const endMs = typeof endDate === 'string' && endDate ? Date.parse(endDate) + 86399999 : null;

      let records = allDonations.map((raw) => {
        const d = ExpiryService.hydrateDonation(raw);
        const qr = db.getQRTrackingByDonationId(d.id);
        const events = db.getTrackingEventsByDonationId(d.id);
        const donorProf = db.getDonorProfileById(d.donor_id);
        const ngoProf = d.accepted_by_ngo_id ? db.getNGOProfileById(d.accepted_by_ngo_id) : undefined;
        const assessment =
          (d.quality_assessment_id ? db.getFoodAssessmentById(d.quality_assessment_id) : undefined) ||
          db.getFoodAssessmentByDonationId(d.id);

        const resolvedStatus = qr?.tracking_status || QRTrackingService.resolveTrackingStatus(d, assessment);
        const ageMinutes = Math.round((nowMs - Date.parse(d.created_at)) / 60000);
        const isUnclosed = !['completed', 'delivered', 'cancelled'].includes(d.status);

        let delayReason: string | null = null;
        if (d.status === 'expired' || resolvedStatus === 'expired') {
          delayReason = 'Expired before delivery completion';
        } else if (isUnclosed && d.urgency_level === 'urgent') {
          delayReason = `Urgent expiry window (${d.remaining_minutes ?? 0} mins left)`;
        } else if (isUnclosed && ageMinutes > 180 && ['available', 'matched', 'accepted'].includes(d.status)) {
          delayReason = `Pending pickup for ${Math.round(ageMinutes / 60)}+ hrs`;
        }

        const resolvedDistrict = donorProf?.district || ngoProf?.district || 'Bagalkote';

        return {
          donation_id: d.id,
          qr_code_id: qr?.qr_code_id || null,
          qr_generated: Boolean(qr),
          food_name: d.food_name,
          food_category: d.food_category,
          quantity_kg: d.quantity_kg,
          meals_count: d.meals_count,
          donation_status: d.status,
          tracking_status: resolvedStatus,
          urgency_level: d.urgency_level || 'normal',
          remaining_minutes: d.remaining_minutes ?? 0,
          donor_organization: d.donor_name || donorProf?.organization_name || 'Donor',
          ngo_organization: d.accepted_ngo_name || ngoProf?.ngo_name || null,
          volunteer_name: d.assigned_volunteer_name || null,
          district: resolvedDistrict,
          pickup_address: d.pickup_address,
          human_inspection_status: assessment?.human_inspection_status || 'pending',
          visual_assessment: assessment?.visual_assessment || null,
          scan_count: qr?.scan_count || 0,
          last_scanned_at: qr?.last_scanned_at || null,
          events_count: events.length,
          is_delayed: Boolean(delayReason),
          delay_reason: delayReason,
          created_at: d.created_at,
          updated_at: d.updated_at,
        };
      });

      const stats = {
        total_qr_codes: records.filter((r) => r.qr_generated).length,
        total_donations: records.length,
        active_tracking_records: records.filter((r) =>
          ['generated', 'matched', 'accepted', 'in_transit', 'inspected'].includes(r.tracking_status)
        ).length,
        completed_deliveries: records.filter((r) =>
          ['delivered', 'received'].includes(r.tracking_status)
        ).length,
        pending_inspections: records.filter(
          (r) =>
            !['cancelled', 'expired'].includes(r.donation_status) &&
            r.human_inspection_status === 'pending'
        ).length,
        delayed_tracking_count: records.filter((r) => r.is_delayed).length,
      };

      // Apply filters
      if (typeof search === 'string' && search.trim()) {
        const q = search.trim().toLowerCase();
        records = records.filter(
          (r) =>
            r.donation_id.toLowerCase().includes(q) ||
            (r.qr_code_id || '').toLowerCase().includes(q) ||
            r.food_name.toLowerCase().includes(q) ||
            r.donor_organization.toLowerCase().includes(q) ||
            (r.ngo_organization || '').toLowerCase().includes(q)
        );
      }

      if (typeof status === 'string' && status && status !== 'all') {
        records = records.filter((r) => r.tracking_status === status || r.donation_status === status);
      }

      if (typeof district === 'string' && district && district !== 'all') {
        const dq = district.toLowerCase();
        records = records.filter(
          (r) =>
            r.district.toLowerCase().includes(dq) ||
            r.pickup_address.toLowerCase().includes(dq)
        );
      }

      if (startMs) {
        records = records.filter((r) => Date.parse(r.created_at) >= startMs);
      }
      if (endMs) {
        records = records.filter((r) => Date.parse(r.created_at) <= endMs);
      }
      if (delayed_only === 'true') {
        records = records.filter((r) => r.is_delayed);
      }

      records.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));

      res.json({ stats, records });
    } catch {
      res.status(500).json({ error: 'Failed to load admin QR tracking overview.' });
    }
  },
};
