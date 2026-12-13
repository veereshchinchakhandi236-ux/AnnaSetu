import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { RoutingService } from '../services/routingService.js';
import { ExpiryService } from '../services/expiryService.js';
import { QRTrackingService } from '../services/qrTrackingService.js';
import { BackupDeliveryService } from '../services/backupDeliveryService.js';

export const ngoController = {
  // NGO Dashboard Overview
  async getNGODashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'NGO profile required.' });
        return;
      }

      ExpiryService.evaluateAndSweepDonations();
      const ngoId = req.ngoProfile.id;

      // Incoming pending requests
      const incomingRequests = db
        .getDonationRequests()
        .filter(r => r.ngo_id === ngoId && r.status === 'pending');

      // Hydrate incoming requests with donation info & urgency
      const hydratedRequests = incomingRequests.map(reqItem => {
        const rawDonation = db.getDonationById(reqItem.donation_id);
        const donation = rawDonation ? ExpiryService.hydrateDonation(rawDonation) : undefined;
        const donor = rawDonation ? db.getDonorProfileById(rawDonation.donor_id) : null;
        return {
          ...reqItem,
          donation,
          donor,
        };
      });

      // Active incoming deliveries/tasks for this NGO
      const activeTasks = db
        .getVolunteerTasks()
        .filter(
          t =>
            t.ngo_id === ngoId &&
            ['pending', 'accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery', 'delivered'].includes(t.status)
        );

      // Pending FreshCheck inspections for this NGO's incoming donations
      const pendingInspectionsCount = hydratedRequests.filter(
        r => r.donation?.quality_assessment?.human_inspection_status === 'pending'
      ).length;

      // Received history
      const deliveryRecords = db.getDeliveryRecords().filter(r => r.ngo_id === ngoId);

      // Nearby available non-expired donations in Karnataka / Bagalkote
      const availableDonations = db
        .getDonations()
        .filter(d => d.status === 'available' && !ExpiryService.isDonationExpired(d))
        .map(d => ({
          ...ExpiryService.hydrateDonation(d),
          distance_km: db.calculateDistance(
            req.ngoProfile.latitude,
            req.ngoProfile.longitude,
            d.pickup_latitude,
            d.pickup_longitude
          ),
        }))
        .sort((a, b) => a.distance_km - b.distance_km);

      // Donations accepted by this NGO (for Smart Backup Delivery tracking & dispatch)
      const acceptedDonations = db
        .getDonations()
        .filter(
          d =>
            d.accepted_by_ngo_id === ngoId &&
            ['accepted', 'in_transit', 'delivered'].includes(d.status)
        )
        .map(d => ExpiryService.hydrateDonation(d));

      res.json({
        profile: req.ngoProfile,
        stats: {
          total_food_received_kg: req.ngoProfile.total_food_received_kg,
          total_meals_distributed: req.ngoProfile.total_meals_distributed,
          storage_capacity_kg: req.ngoProfile.storage_capacity_kg,
          available_capacity_kg: req.ngoProfile.available_capacity_kg,
          used_capacity_kg: Math.max(0, (req.ngoProfile.storage_capacity_kg || 0) - (req.ngoProfile.available_capacity_kg || 0)),
          pending_requests_count: incomingRequests.length,
          active_deliveries_count: activeTasks.length,
          completed_deliveries_count: deliveryRecords.length,
          pending_inspections_count: pendingInspectionsCount,
        },
        incoming_requests: hydratedRequests,
        active_tasks: activeTasks,
        accepted_donations: acceptedDonations,
        delivery_history: deliveryRecords,
        nearby_available_donations: availableDonations.slice(0, 8),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Update NGO Capacity, Operating Hours & Availability (never verification_status)
  async updateAvailability(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'NGO profile required.' });
        return;
      }

      const {
        is_available,
        operating_hours,
        service_area,
        storage_capacity_kg,
        available_capacity_kg,
        max_meals_capacity,
        serving_capacity_people,
        has_cold_storage,
        accepted_categories,
        dietary_preferences,
      } = req.body;

      const nextStorage =
        storage_capacity_kg !== undefined
          ? Math.max(10, parseFloat(storage_capacity_kg))
          : req.ngoProfile.storage_capacity_kg;
      const nextAvailable =
        available_capacity_kg !== undefined
          ? Math.min(nextStorage, Math.max(0, parseFloat(available_capacity_kg)))
          : Math.min(nextStorage, req.ngoProfile.available_capacity_kg);

      const updated = db.updateNGOProfile(req.ngoProfile.id, {
        ...(is_available !== undefined && { is_available: Boolean(is_available) }),
        ...(operating_hours !== undefined && { operating_hours: String(operating_hours).trim() }),
        ...(service_area !== undefined && { service_area: String(service_area).trim() }),
        storage_capacity_kg: nextStorage,
        available_capacity_kg: nextAvailable,
        ...(max_meals_capacity !== undefined && {
          max_meals_capacity: Math.max(10, parseInt(max_meals_capacity, 10)),
        }),
        ...(serving_capacity_people !== undefined && {
          serving_capacity_people: Math.max(1, parseInt(serving_capacity_people, 10)),
        }),
        ...(has_cold_storage !== undefined && { has_cold_storage: Boolean(has_cold_storage) }),
        ...(Array.isArray(accepted_categories) && { accepted_categories }),
        ...(dietary_preferences && ['all', 'veg_only'].includes(dietary_preferences) && { dietary_preferences }),
      });

      res.json({
        message: 'NGO capacity and availability updated successfully.',
        profile: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Accept a donation request
  async acceptDonation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'Only registered NGOs can accept donations.' });
        return;
      }

      if (req.ngoProfile.verification_status !== 'verified') {
        res.status(403).json({
          error: 'Your NGO verification status must be verified by administration before accepting donations.',
        });
        return;
      }

      ExpiryService.evaluateAndSweepDonations();
      const { requestId, donationId } = req.body;

      let donation = db.getDonationById(donationId);
      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      if (ExpiryService.isDonationExpired(donation) || donation.status === 'expired') {
        res.status(400).json({
          error: 'This donation has passed its food safety deadline / pickup expiry and cannot be accepted.',
        });
        return;
      }

      if (donation.status !== 'available' && donation.status !== 'matched') {
        res.status(400).json({ error: `Donation is already ${donation.status}.` });
        return;
      }

      if (req.ngoProfile.available_capacity_kg < donation.quantity_kg) {
        res.status(400).json({
          error: `Insufficient storage capacity. You have ${req.ngoProfile.available_capacity_kg} kg available, but donation is ${donation.quantity_kg} kg.`,
        });
        return;
      }

      if (requestId) {
        const reqRecord = db.getDonationRequests().find(r => r.id === requestId);
        if (!reqRecord || reqRecord.ngo_id !== req.ngoProfile.id) {
          res.status(403).json({ error: 'Not authorized to respond to this donation request.' });
          return;
        }
        db.updateDonationRequest(requestId, {
          status: 'accepted',
          responded_at: new Date().toISOString(),
        });
      }

      // Update donation status
      donation = db.updateDonation(donation.id, {
        status: 'accepted',
        accepted_by_ngo_id: req.ngoProfile.id,
        accepted_ngo_name: req.ngoProfile.ngo_name,
      });

      try {
        QRTrackingService.recordLifecycleEvent({
          donationId: donation!.id,
          eventType: 'NGO_ACCEPTED',
          trackingStatus: 'accepted',
          responsibleUserId: req.user!.id,
          responsibleUserName: req.ngoProfile.ngo_name,
          responsibleRole: 'ngo',
          locationLabel: req.ngoProfile.address,
          notes: `${req.ngoProfile.ngo_name} accepted donation`,
        });
      } catch {
        // Non-blocking
      }

      // Deduct available storage capacity from NGO
      const newCapacity = Math.max(0, req.ngoProfile.available_capacity_kg - donation!.quantity_kg);
      db.updateNGOProfile(req.ngoProfile.id, {
        available_capacity_kg: newCapacity,
      });

      // Calculate route distance and duration from Donor to NGO
      const route = await RoutingService.calculateRoute(
        donation!.pickup_latitude,
        donation!.pickup_longitude,
        req.ngoProfile.latitude,
        req.ngoProfile.longitude
      );

      // Create VolunteerTask for automatic volunteer dispatch
      const verificationCode = `FR-${Math.floor(1000 + Math.random() * 9000)}`;
      const volunteerTask = db.createVolunteerTask({
        donation_id: donation!.id,
        ngo_id: req.ngoProfile.id,
        donor_name: donation!.donor_name || 'Donor',
        donor_phone: donation!.donor_phone || '',
        ngo_name: req.ngoProfile.ngo_name,
        ngo_phone: req.ngoProfile.contact_phone,
        food_name: donation!.food_name,
        quantity_kg: donation!.quantity_kg,
        meals_count: donation!.meals_count,
        status: 'pending',
        pickup_latitude: donation!.pickup_latitude,
        pickup_longitude: donation!.pickup_longitude,
        pickup_address: donation!.pickup_address,
        delivery_latitude: req.ngoProfile.latitude,
        delivery_longitude: req.ngoProfile.longitude,
        delivery_address: req.ngoProfile.address,
        route_distance_km: route.distance_km,
        estimated_duration_mins: route.duration_mins,
        verification_code: verificationCode,
        notes: `Pickup from ${donation!.donor_name} to ${req.ngoProfile.ngo_name}. Verification code: ${verificationCode}`,
      });

      // Notify nearby available volunteers (using configurable primary radius)
      const backupConfig = db.getBackupConfig();
      const nearbyVolunteers = RoutingService.findNearbyVolunteers(
        donation!.pickup_latitude,
        donation!.pickup_longitude,
        backupConfig.primary_volunteer_radius_km || 25
      );

      BackupDeliveryService.recordDeliveryStatus({
        donationId: donation!.id,
        status: 'Donation Accepted',
        updatedByUserId: req.user!.id,
        updatedByName: req.ngoProfile.ngo_name,
        updatedByRole: 'ngo',
        notes: `${req.ngoProfile.ngo_name} accepted the donation.`,
      });

      BackupDeliveryService.recordDeliveryStatus({
        donationId: donation!.id,
        status: 'Searching for Volunteer',
        updatedByUserId: 'system',
        updatedByName: 'AnnaSetu Smart Dispatch',
        updatedByRole: 'system',
        notes: `Searching available volunteers within ${backupConfig.primary_volunteer_radius_km || 25} km of pickup.`,
      });

      for (const item of nearbyVolunteers.slice(0, 5)) {
        db.createNotification({
          user_id: item.volunteer.user_id,
          title: 'New Food Pickup Opportunity!',
          message: `${donation!.quantity_kg} kg of ${donation!.food_name} ready for pickup in ${donation!.pickup_address}. Distance: ${item.distance_km} km.`,
          type: 'task_assigned',
          link_url: '/volunteer/dashboard',
        });
      }

      if (nearbyVolunteers.length === 0) {
        BackupDeliveryService.recordDeliveryStatus({
          donationId: donation!.id,
          status: 'Backup Delivery Activated',
          updatedByUserId: 'system',
          updatedByName: 'AnnaSetu Smart Dispatch',
          updatedByRole: 'system',
          backupMode: true,
          notes: `No volunteers available within ${backupConfig.primary_volunteer_radius_km || 25} km. Smart Backup Delivery activated automatically.`,
        });

        db.createNotification({
          user_id: req.user!.id,
          title: 'No Nearby Volunteers — Smart Backup Activated',
          message: `No nearby volunteers are available for "${donation!.food_name}". Open Smart Backup Delivery to choose surrounding volunteers, your NGO vehicle, a partner NGO, or a verified delivery partner.`,
          type: 'alert',
          link_url: '/ngo/dashboard',
          dedupe_key: `backup-activated-ngo:${donation!.id}`,
        });

        BackupDeliveryService.notifyAdmins(
          'No Volunteer Available — Backup Activated',
          `${req.ngoProfile.ngo_name} accepted "${donation!.food_name}", but 0 nearby volunteers are available.`,
          `backup-activated-admin:${donation!.id}`
        );
      }

      // Notify Donor
      const donorUser = db.getUsers().find(u => {
        const p = db.getDonorProfileByUserId(u.id);
        return p && p.id === donation!.donor_id;
      });

      if (donorUser) {
        db.createNotification({
          user_id: donorUser.id,
          title: 'Donation Accepted by NGO!',
          message: `${req.ngoProfile.ngo_name} has accepted your donation of ${donation!.food_name}. A volunteer is being dispatched.`,
          type: 'status_update',
          link_url: '/donor/dashboard',
        });
      }

      res.json({
        message: 'Donation accepted successfully! Volunteer pickup task created and nearby volunteers notified.',
        donation,
        task: volunteerTask,
        route,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Reject a donation request
  async rejectDonation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'NGO profile required.' });
        return;
      }
      const { requestId, reason } = req.body;
      const request = db.getDonationRequests().find(r => r.id === requestId);
      if (!request) {
        res.status(404).json({ error: 'Donation request not found' });
        return;
      }

      if (request.ngo_id !== req.ngoProfile.id) {
        res.status(403).json({ error: 'Not authorized to decline another NGO’s request.' });
        return;
      }

      db.updateDonationRequest(requestId, {
        status: 'rejected',
        responded_at: new Date().toISOString(),
      });

      const donation = db.getDonationById(request.donation_id);
      if (donation) {
        const donorProf = db.getDonorProfileById(donation.donor_id);
        if (donorProf?.user_id) {
          db.createNotification({
            user_id: donorProf.user_id,
            title: 'Donation Request Declined by NGO',
            message: `${req.ngoProfile.ngo_name} declined "${donation.food_name}"${reason ? ` (${reason})` : ''}. You can dispatch to another nearby NGO.`,
            type: 'status_update',
            link_url: '/donor/dashboard',
          });
        }
      }

      res.json({ message: 'Donation request rejected', requestId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Confirm receipt of food by NGO
  async confirmReceived(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'NGO profile required.' });
        return;
      }

      const { taskId, donationId, verificationCode, notes } = req.body;

      let task = taskId ? db.getVolunteerTaskById(taskId) : undefined;
      if (!task && donationId) {
        task = db.getVolunteerTasks().find(t => t.donation_id === donationId);
      }

      const targetDonationId = donationId || task?.donation_id;
      const donation = targetDonationId ? db.getDonationById(targetDonationId) : undefined;
      if (!donation) {
        res.status(404).json({ error: 'Donation or delivery task not found' });
        return;
      }

      if (donation.accepted_by_ngo_id !== req.ngoProfile.id) {
        res.status(403).json({ error: 'Unauthorized. Only the accepting NGO retains receipt confirmation authority.' });
        return;
      }

      if (
        task &&
        verificationCode &&
        String(verificationCode).trim().toUpperCase() !== task.verification_code.toUpperCase()
      ) {
        res.status(400).json({ error: 'Invalid delivery verification code.' });
        return;
      }

      const activeBackupAssignment = db.getActiveBackupAssignmentForDonation(donation.id);

      if (donation.status === 'completed') {
        const existingCert = db.getCertificateByDonationId(donation.id);
        res.json({
          message: 'Donation receipt was already confirmed earlier.',
          task,
          donation,
          certificate: existingCert,
        });
        return;
      }

      const alreadyRecordedDelivery = task ? Boolean(db.getDeliveryRecordByTaskId(task.id)) : false;

      // Update task status to delivered only if task was executed by a volunteer (not cancelled for backup)
      if (task && task.status !== 'cancelled') {
        db.updateVolunteerTask(task.id, {
          status: 'delivered',
          notes: notes || task.notes,
        });
      }

      // If delivered via a BackupDeliveryAssignment, advance it cleanly to confirmed & release any vehicle
      if (activeBackupAssignment) {
        if (activeBackupAssignment.status !== 'confirmed' && activeBackupAssignment.status !== 'delivered') {
          await BackupDeliveryService.updateAssignmentStatus({
            assignmentId: activeBackupAssignment.id,
            nextStatus: 'delivered',
            actorUserId: req.user!.id,
            actorName: req.ngoProfile.ngo_name,
            actorRole: 'ngo',
            actorNgoProfile: req.ngoProfile,
            notes: notes || 'Delivered and received directly at NGO.',
          });
        }
        const latestAssign = db.getBackupDeliveryAssignmentById(activeBackupAssignment.id);
        if (latestAssign && latestAssign.status === 'delivered') {
          await BackupDeliveryService.updateAssignmentStatus({
            assignmentId: latestAssign.id,
            nextStatus: 'confirmed',
            actorUserId: req.user!.id,
            actorName: req.ngoProfile.ngo_name,
            actorRole: 'ngo',
            actorNgoProfile: req.ngoProfile,
            notes: notes || 'NGO confirmed final receipt of backup delivery.',
          });
        }
      } else {
        BackupDeliveryService.recordDeliveryStatus({
          donationId: donation.id,
          status: 'NGO Receipt Confirmed',
          updatedByUserId: req.user!.id,
          updatedByName: req.ngoProfile.ngo_name,
          updatedByRole: 'ngo',
          notes: notes || 'NGO confirmed food receipt.',
        });
      }

      // Update donation status to completed
      db.updateDonation(donation.id, {
        status: 'completed',
      });

      BackupDeliveryService.recordDeliveryStatus({
        donationId: donation.id,
        status: 'Completed',
        updatedByUserId: req.user!.id,
        updatedByName: req.ngoProfile.ngo_name,
        updatedByRole: 'ngo',
        assignmentId: activeBackupAssignment?.id,
        assignmentMethod: activeBackupAssignment?.assignment_method || 'nearby_volunteer',
        notes: notes || 'Food delivery workflow completed and ready for community redistribution.',
      });

      try {
        QRTrackingService.recordLifecycleEvent({
          donationId: donation.id,
          eventType: 'NGO_RECEIVED_FOOD',
          trackingStatus: 'received',
          responsibleUserId: req.user!.id,
          responsibleUserName: req.ngoProfile.ngo_name,
          responsibleRole: 'ngo',
          locationLabel: req.ngoProfile.address,
          notes: notes || 'NGO confirmed food receipt and readiness for redistribution.',
        });
      } catch {
        // Non-blocking
      }

      // Update NGO stats
      const receivedKg = donation.quantity_kg;
      const meals = donation.meals_count;
      db.updateNGOProfile(req.ngoProfile.id, {
        total_food_received_kg: (req.ngoProfile.total_food_received_kg || 0) + receivedKg,
        total_meals_distributed: (req.ngoProfile.total_meals_distributed || 0) + meals,
      });

      // Create delivery record idempotently (no duplicate if volunteer already submitted delivery)
      db.createDeliveryRecord({
        task_id: task?.id || activeBackupAssignment?.id || donation.id,
        donation_id: donation.id,
        volunteer_id: task?.volunteer_id || activeBackupAssignment?.provider_id || '',
        ngo_id: req.ngoProfile.id,
        delivery_time: new Date().toISOString(),
        recipient_signature_or_code: verificationCode || task?.verification_code,
        meals_distributed_count: meals,
        notes: notes || 'Food delivered and distributed successfully in good condition.',
        rating: 5.0,
      });

      // Update volunteer deliveries count only if volunteer handler has not already counted it
      if (task?.volunteer_id) {
        const vol = db.getVolunteerProfileById(task.volunteer_id);
        if (vol) {
          db.updateVolunteerProfile(vol.id, {
            ...(!alreadyRecordedDelivery && {
              total_deliveries_completed: (vol.total_deliveries_completed || 0) + 1,
            }),
            availability_status: 'available',
          });

          db.createNotification({
            user_id: vol.user_id,
            title: 'Delivery Confirmed! Excellent Work!',
            message: `NGO confirmed delivery of ${donation.food_name}. ${meals} meals delivered!`,
            type: 'status_update',
            link_url: '/volunteer/dashboard',
            dedupe_key: `ngo-confirmed-vol:${task.id}`,
          });
        }
      }

      // Automatically generate Digital Food Donation Certificate for donor
      let certificate = db.getCertificateByDonationId(donation.id);
      if (!certificate) {
        const donorProf = db.getDonorProfileById(donation.donor_id);
        const donorUser = donorProf ? db.getUserById(donorProf.user_id) : undefined;
        const certNumber = db.generateNextCertificateNumber();
        const verificationToken = uuidv4();

        certificate = db.createCertificate({
          certificate_number: certNumber,
          donation_id: donation.id,
          donor_id: donation.donor_id,
          donor_user_id: donorProf ? donorProf.user_id : donation.donor_id,
          ngo_id: req.ngoProfile.id,
          donor_display_name: donorProf?.organization_name || donorUser?.name || 'Valued Food Donor',
          donor_organization_name: donorProf?.organization_name,
          food_items: donation.food_name,
          food_quantity_kg: donation.quantity_kg,
          estimated_meals: donation.meals_count || Math.round(donation.quantity_kg * 2.5),
          ngo_name: req.ngoProfile.ngo_name,
          district: req.ngoProfile.district || donorProf?.district || 'Bagalkote',
          state: 'Karnataka, India',
          completion_date: new Date().toISOString(),
          issue_date: new Date().toISOString(),
          verification_token: verificationToken,
          status: 'valid',
        });

        if (donorProf?.user_id) {
          db.createNotification({
            user_id: donorProf.user_id,
            title: 'Congratulations! Your AnnaSetu Digital Impact Certificate is ready.',
            message: `Certificate ${certNumber} has been issued for your donation of ${donation.food_name} (${donation.quantity_kg} kg).`,
            type: 'certificate_generated',
            link_url: '/donor/dashboard?tab=certificates',
            dedupe_key: `cert:${certificate.id}`,
          });
        }
      }

      res.json({
        message: 'Food delivery confirmed and completed successfully!',
        task: task ? db.getVolunteerTaskById(task.id) || task : undefined,
        donation: db.getDonationById(donation.id) || donation,
        certificate,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
