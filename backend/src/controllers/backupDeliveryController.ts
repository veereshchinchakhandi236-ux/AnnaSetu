import { Response } from 'express';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { BackupDeliveryService } from '../services/backupDeliveryService.js';
import { RoutingService } from '../services/routingService.js';
import { BackupDeliveryAssignment, BackupOptionType } from '../types/index.js';

function sendServiceError(res: Response, err: any): void {
  const msg = String(err?.message || 'Internal server error');
  if (msg.startsWith('NOT_FOUND:')) {
    res.status(404).json({ error: msg.slice('NOT_FOUND:'.length) });
  } else if (msg.startsWith('FORBIDDEN:')) {
    res.status(403).json({ error: msg.slice('FORBIDDEN:'.length) });
  } else if (msg.startsWith('CONFLICT:')) {
    res.status(409).json({ error: msg.slice('CONFLICT:'.length) });
  } else if (msg.startsWith('BAD_REQUEST:')) {
    res.status(400).json({ error: msg.slice('BAD_REQUEST:'.length) });
  } else {
    res.status(500).json({ error: msg });
  }
}

export const backupDeliveryController = {
  async getBackupOptions(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { donationId } = req.params;
      const donation = db.getDonationById(donationId);
      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      if (req.user?.role === 'ngo') {
        if (!req.ngoProfile || donation.accepted_by_ngo_id !== req.ngoProfile.id) {
          res.status(403).json({ error: 'Only the accepting NGO can view backup delivery options for this donation.' });
          return;
        }
      }

      const data = await BackupDeliveryService.getBackupOptionsForDonation(donationId);
      res.json(data);
    } catch (err: any) {
      sendServiceError(res, err);
    }
  },

  async getDeliveryTimeline(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { donationId } = req.params;
      const donation = db.getDonationById(donationId);
      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      BackupDeliveryService.enforceNotExpiredOrCancel(donation);
      const latestDonation = db.getDonationById(donationId)!;

      const assignments = db.getBackupDeliveryAssignments(donationId);
      const activeAssignment = assignments.find(a => !['cancelled', 'failed'].includes(a.status)) || assignments[0] || null;
      const requests = db.getBackupDeliveryRequests(donationId);
      const history = db.getDeliveryStatusHistory(donationId);

      // Authorize access to donation delivery tracking details
      const role = req.user?.role;
      let authorized = role === 'admin';
      if (role === 'donor' && req.donorProfile?.id === latestDonation.donor_id) authorized = true;
      if (role === 'ngo' && req.ngoProfile) {
        if (
          latestDonation.accepted_by_ngo_id === req.ngoProfile.id ||
          assignments.some(a => a.assisting_ngo_id === req.ngoProfile.id) ||
          requests.some(r => r.target_provider_id === req.ngoProfile.id)
        ) {
          authorized = true;
        }
      }
      if (role === 'volunteer' && req.volunteerProfile) {
        const hasTask = db.getVolunteerTasks().some(t => t.donation_id === donationId && (t.volunteer_id === req.volunteerProfile.id || t.status === 'pending'));
        if (hasTask || requests.some(r => r.target_provider_id === req.volunteerProfile.id)) {
          authorized = true;
        }
      }
      if (role === 'delivery_partner' && req.deliveryPartnerProfile) {
        if (
          assignments.some(a => a.provider_id === req.deliveryPartnerProfile!.id) ||
          requests.some(r => r.target_provider_id === req.deliveryPartnerProfile!.id)
        ) {
          authorized = true;
        }
      }

      if (!authorized) {
        res.status(403).json({ error: 'Not authorized to view delivery timeline for this donation.' });
        return;
      }

      res.json({
        donation: latestDonation,
        active_assignment: activeAssignment,
        assignments,
        requests,
        history,
      });
    } catch (err: any) {
      sendServiceError(res, err);
    }
  },

  // --- Option 2: NGO-Owned Vehicle Management ---

  async listNGOVehicles(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'NGO profile required.' });
        return;
      }
      const vehicles = db.getNGOVehicles(req.ngoProfile.id);
      const assignments = db
        .getBackupDeliveryAssignments()
        .filter(a => a.assignment_method === 'ngo_vehicle' && a.accepting_ngo_id === req.ngoProfile.id);

      res.json({ vehicles, assignments });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async createNGOVehicle(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'NGO profile required.' });
        return;
      }

      const {
        vehicle_type,
        registration_number,
        driver_name,
        driver_contact,
        capacity_kg,
        availability_status,
        current_location,
        latitude,
        longitude,
      } = req.body;

      if (!vehicle_type || !registration_number || !driver_name || !driver_contact || !capacity_kg) {
        res.status(400).json({
          error: 'vehicle_type, registration_number, driver_name, driver_contact, and capacity_kg are required.',
        });
        return;
      }

      const parsedCap = Number(capacity_kg);
      if (!Number.isFinite(parsedCap) || parsedCap <= 0) {
        res.status(400).json({ error: 'Vehicle capacity_kg must be a positive number.' });
        return;
      }

      const regClean = String(registration_number).trim().toUpperCase();
      const duplicateReg = db.getNGOVehicles().some(v => v.registration_number.toUpperCase() === regClean);
      if (duplicateReg) {
        res.status(409).json({ error: `A vehicle with registration ${regClean} is already registered.` });
        return;
      }

      const created = db.createNGOVehicle({
        ngo_id: req.ngoProfile.id,
        vehicle_type: String(vehicle_type).trim(),
        registration_number: regClean,
        driver_name: String(driver_name).trim(),
        driver_contact: String(driver_contact).trim(),
        capacity_kg: parsedCap,
        availability_status: availability_status === 'offline' ? 'offline' : 'available',
        current_location: String(current_location || req.ngoProfile.address || req.ngoProfile.city),
        latitude: Number.isFinite(Number(latitude)) ? Number(latitude) : req.ngoProfile.latitude,
        longitude: Number.isFinite(Number(longitude)) ? Number(longitude) : req.ngoProfile.longitude,
      });

      res.status(201).json({
        message: 'NGO vehicle registered successfully.',
        vehicle: created,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async updateNGOVehicle(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'NGO profile required.' });
        return;
      }

      const { vehicleId } = req.params;
      const existing = db.getNGOVehicleById(vehicleId);
      if (!existing) {
        res.status(404).json({ error: 'NGO vehicle not found.' });
        return;
      }
      if (existing.ngo_id !== req.ngoProfile.id) {
        res.status(403).json({ error: 'Unauthorized. This vehicle belongs to another NGO.' });
        return;
      }

      const {
        availability_status,
        driver_name,
        driver_contact,
        capacity_kg,
        current_location,
        latitude,
        longitude,
      } = req.body;

      if (existing.assigned_donation_id && availability_status === 'available') {
        res.status(409).json({ error: 'Vehicle is currently assigned to an active delivery and cannot be marked available prematurely.' });
        return;
      }

      if (availability_status && !['available', 'assigned', 'offline'].includes(availability_status)) {
        res.status(400).json({ error: "Invalid availability_status. Must be 'available', 'assigned', or 'offline'." });
        return;
      }

      const updated = db.updateNGOVehicle(vehicleId, {
        ...(availability_status && { availability_status }),
        ...(driver_name && { driver_name: String(driver_name).trim() }),
        ...(driver_contact && { driver_contact: String(driver_contact).trim() }),
        ...(capacity_kg !== undefined && Number(capacity_kg) > 0 && { capacity_kg: Number(capacity_kg) }),
        ...(current_location && { current_location: String(current_location).trim() }),
        ...(Number.isFinite(Number(latitude)) && { latitude: Number(latitude) }),
        ...(Number.isFinite(Number(longitude)) && { longitude: Number(longitude) }),
      });

      res.json({
        message: 'NGO vehicle updated successfully.',
        vehicle: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async assignNGOVehicle(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { donationId, vehicleId, confirmed, notes } = req.body;
      if (!donationId || !vehicleId) {
        res.status(400).json({ error: 'donationId and vehicleId are required.' });
        return;
      }

      const assignment = await BackupDeliveryService.assignNGOVehicle({
        donationId,
        vehicleId,
        actorUserId: req.user!.id,
        actorName: req.ngoProfile?.ngo_name || req.user!.name,
        actorRole: req.user!.role,
        actorNgoProfile: req.ngoProfile,
        confirmed: confirmed !== false && Boolean(confirmed),
        notes,
      });

      res.json({
        message: 'NGO vehicle confirmed and assigned for pickup.',
        assignment,
      });
    } catch (err: any) {
      sendServiceError(res, err);
    }
  },

  // --- Backup Requests Dispatch & Provider Acceptance ---

  async sendBackupRequest(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { donationId, optionType, targetProviderId, targetVehicleId, notes } = req.body;
      if (!donationId || !optionType || !targetProviderId) {
        res.status(400).json({ error: 'donationId, optionType, and targetProviderId are required.' });
        return;
      }

      const request = await BackupDeliveryService.sendBackupRequest({
        donationId,
        optionType: optionType as BackupOptionType,
        targetProviderId,
        targetVehicleId,
        actorUserId: req.user!.id,
        actorName: req.ngoProfile?.ngo_name || req.user!.name,
        actorRole: req.user!.role,
        actorNgoProfile: req.ngoProfile,
        notes,
      });

      res.status(201).json({
        message: 'Backup delivery request sent. Awaiting provider confirmation.',
        request,
      });
    } catch (err: any) {
      sendServiceError(res, err);
    }
  },

  async getIncomingRequests(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const role = req.user?.role;
      let list = db.getBackupDeliveryRequests();

      if (role === 'volunteer' && req.volunteerProfile) {
        list = list.filter(r => r.option_type === 'expanded_volunteer' && r.target_provider_id === req.volunteerProfile.id);
      } else if (role === 'ngo' && req.ngoProfile) {
        list = list.filter(r => r.option_type === 'partner_ngo' && r.target_provider_id === req.ngoProfile.id);
      } else if (role === 'delivery_partner' && req.deliveryPartnerProfile) {
        if (req.deliveryPartnerProfile.verification_status !== 'verified') {
          res.json([]);
          return;
        }
        list = list.filter(
          r => r.option_type === 'delivery_partner' && r.target_provider_id === req.deliveryPartnerProfile!.id
        );
      } else if (role !== 'admin') {
        res.status(403).json({ error: 'Access denied' });
        return;
      }

      const hydrated = list.map(r => {
        const donation = db.getDonationById(r.donation_id);
        if (donation) {
          BackupDeliveryService.enforceNotExpiredOrCancel(donation);
        }
        const latestDonation = db.getDonationById(r.donation_id);
        const acceptingNgo = db.getNGOProfileById(r.accepting_ngo_id);
        return {
          ...db.getBackupDeliveryRequestById(r.id)!,
          donation: latestDonation
            ? {
                id: latestDonation.id,
                food_name: latestDonation.food_name,
                food_category: latestDonation.food_category,
                quantity_kg: latestDonation.quantity_kg,
                meals_count: latestDonation.meals_count,
                pickup_address: latestDonation.pickup_address,
                pickup_latitude: latestDonation.pickup_latitude,
                pickup_longitude: latestDonation.pickup_longitude,
                expiry_time: latestDonation.expiry_time,
                status: latestDonation.status,
              }
            : null,
          accepting_ngo: acceptingNgo
            ? {
                id: acceptingNgo.id,
                ngo_name: acceptingNgo.ngo_name,
                address: acceptingNgo.address,
                city: acceptingNgo.city,
                latitude: acceptingNgo.latitude,
                longitude: acceptingNgo.longitude,
                contact_phone: acceptingNgo.contact_phone,
              }
            : null,
        };
      });

      res.json(hydrated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async getOutgoingRequests(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'NGO profile required.' });
        return;
      }
      const requests = db
        .getBackupDeliveryRequests()
        .filter(r => r.accepting_ngo_id === req.ngoProfile.id);

      const assignments = db
        .getBackupDeliveryAssignments()
        .filter(
          a => a.accepting_ngo_id === req.ngoProfile.id || a.assisting_ngo_id === req.ngoProfile.id
        );

      res.json({ requests, assignments });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async respondToBackupRequest(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { requestId } = req.params;
      const { action, reason } = req.body;
      if (action !== 'accept' && action !== 'reject') {
        res.status(400).json({ error: "Action must be 'accept' or 'reject'." });
        return;
      }

      const actorName =
        req.ngoProfile?.ngo_name ||
        req.deliveryPartnerProfile?.organization_name ||
        req.volunteerProfile?.full_name ||
        req.user!.name;

      const result = await BackupDeliveryService.respondToBackupRequest({
        requestId,
        action,
        actorUserId: req.user!.id,
        actorName,
        actorRole: req.user!.role,
        actorNgoProfile: req.ngoProfile,
        actorVolunteerProfile: req.volunteerProfile,
        actorPartnerProfile: req.deliveryPartnerProfile,
        reason,
      });

      res.json({
        message:
          action === 'accept'
            ? 'Backup delivery request accepted and confirmed.'
            : 'Backup delivery request declined.',
        ...result,
      });
    } catch (err: any) {
      sendServiceError(res, err);
    }
  },

  // --- Option 4: Delivery Partner Portal ---

  async getDeliveryPartnerDashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const partner = req.deliveryPartnerProfile;
      if (!partner) {
        res.status(403).json({ error: 'Delivery Partner profile required.' });
        return;
      }

      const vehicles = db.getPartnerVehicles(partner.id);
      const isVerified = partner.verification_status === 'verified';

      const incomingRaw = isVerified
        ? db
            .getBackupDeliveryRequests()
            .filter(r => r.option_type === 'delivery_partner' && r.target_provider_id === partner.id)
        : [];

      const incomingRequests = await Promise.all(
        incomingRaw.map(async r => {
          const don = db.getDonationById(r.donation_id);
          if (don) BackupDeliveryService.enforceNotExpiredOrCancel(don);
          const refreshedDon = db.getDonationById(r.donation_id);
          const ngo = db.getNGOProfileById(r.accepting_ngo_id);
          let route = null;
          if (refreshedDon && ngo) {
            route = await RoutingService.calculateRoute(
              refreshedDon.pickup_latitude,
              refreshedDon.pickup_longitude,
              ngo.latitude,
              ngo.longitude
            );
          }
          return {
            ...db.getBackupDeliveryRequestById(r.id)!,
            donation: refreshedDon,
            accepting_ngo: ngo,
            pickup_to_delivery_route: route,
          };
        })
      );

      const assignments = db
        .getBackupDeliveryAssignments()
        .filter(a => a.assignment_method === 'delivery_partner' && a.provider_id === partner.id)
        .map(a => {
          const don = db.getDonationById(a.donation_id);
          const ngo = db.getNGOProfileById(a.accepting_ngo_id);
          return {
            ...a,
            donation: don,
            accepting_ngo: ngo,
          };
        });

      res.json({
        partner,
        is_verified: isVerified,
        vehicles,
        incoming_requests: incomingRequests,
        assignments,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async updateDeliveryPartnerAvailability(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const partner = req.deliveryPartnerProfile;
      if (!partner) {
        res.status(403).json({ error: 'Delivery Partner profile required.' });
        return;
      }
      const { availability_status, current_location, latitude, longitude, service_locations } = req.body;
      if (availability_status && !['available', 'busy', 'offline'].includes(availability_status)) {
        res.status(400).json({ error: "Invalid availability_status ('available' | 'busy' | 'offline')." });
        return;
      }

      const updated = db.updateDeliveryPartner(partner.id, {
        ...(availability_status && { availability_status }),
        ...(current_location && { current_location: String(current_location).trim() }),
        ...(Number.isFinite(Number(latitude)) && { latitude: Number(latitude) }),
        ...(Number.isFinite(Number(longitude)) && { longitude: Number(longitude) }),
        ...(Array.isArray(service_locations) && { service_locations: service_locations.map(String) }),
      });

      res.json({
        message: 'Delivery partner status updated.',
        partner: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async createPartnerVehicle(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const partner = req.deliveryPartnerProfile;
      if (!partner) {
        res.status(403).json({ error: 'Delivery Partner profile required.' });
        return;
      }

      const {
        vehicle_type,
        registration_number,
        driver_name,
        driver_contact,
        capacity_kg,
        current_location,
        latitude,
        longitude,
      } = req.body;

      if (!vehicle_type || !registration_number || !driver_name || !driver_contact || !capacity_kg) {
        res.status(400).json({
          error: 'vehicle_type, registration_number, driver_name, driver_contact, and capacity_kg are required.',
        });
        return;
      }

      const cap = Number(capacity_kg);
      if (!Number.isFinite(cap) || cap <= 0) {
        res.status(400).json({ error: 'capacity_kg must be positive.' });
        return;
      }

      const created = db.createPartnerVehicle({
        partner_id: partner.id,
        vehicle_type: String(vehicle_type).trim(),
        registration_number: String(registration_number).trim().toUpperCase(),
        driver_name: String(driver_name).trim(),
        driver_contact: String(driver_contact).trim(),
        capacity_kg: cap,
        availability_status: 'available',
        current_location: String(current_location || partner.current_location),
        latitude: Number.isFinite(Number(latitude)) ? Number(latitude) : partner.latitude,
        longitude: Number.isFinite(Number(longitude)) ? Number(longitude) : partner.longitude,
      });

      res.status(201).json({
        message: 'Partner vehicle registered successfully.',
        vehicle: created,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async updatePartnerVehicle(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const partner = req.deliveryPartnerProfile;
      if (!partner) {
        res.status(403).json({ error: 'Delivery Partner profile required.' });
        return;
      }

      const { vehicleId } = req.params;
      const existing = db.getPartnerVehicleById(vehicleId);
      if (!existing) {
        res.status(404).json({ error: 'Partner vehicle not found.' });
        return;
      }
      if (existing.partner_id !== partner.id) {
        res.status(403).json({ error: 'Unauthorized. Vehicle belongs to another partner.' });
        return;
      }

      const { availability_status, driver_name, driver_contact, capacity_kg, current_location, latitude, longitude } =
        req.body;

      if (existing.assigned_donation_id && availability_status === 'available') {
        res.status(409).json({ error: 'Cannot set vehicle available while it is assigned to an active delivery.' });
        return;
      }

      const updated = db.updatePartnerVehicle(vehicleId, {
        ...(availability_status && { availability_status }),
        ...(driver_name && { driver_name: String(driver_name).trim() }),
        ...(driver_contact && { driver_contact: String(driver_contact).trim() }),
        ...(capacity_kg !== undefined && Number(capacity_kg) > 0 && { capacity_kg: Number(capacity_kg) }),
        ...(current_location && { current_location: String(current_location).trim() }),
        ...(Number.isFinite(Number(latitude)) && { latitude: Number(latitude) }),
        ...(Number.isFinite(Number(longitude)) && { longitude: Number(longitude) }),
      });

      res.json({
        message: 'Partner vehicle updated.',
        vehicle: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // --- Assignment Status Updates ---

  async updateAssignmentStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { assignmentId } = req.params;
      const { status, notes, failureReason } = req.body;

      const allowed = ['pickup_started', 'food_collected', 'in_transit', 'delivered', 'confirmed', 'failed', 'cancelled'];
      if (!allowed.includes(status)) {
        res.status(400).json({ error: `Invalid assignment status '${status}'.` });
        return;
      }

      const actorName =
        req.ngoProfile?.ngo_name ||
        req.deliveryPartnerProfile?.organization_name ||
        req.volunteerProfile?.full_name ||
        req.user!.name;

      const updated = await BackupDeliveryService.updateAssignmentStatus({
        assignmentId,
        nextStatus: status as BackupDeliveryAssignment['status'],
        actorUserId: req.user!.id,
        actorName,
        actorRole: req.user!.role,
        actorNgoProfile: req.ngoProfile,
        actorVolunteerProfile: req.volunteerProfile,
        actorPartnerProfile: req.deliveryPartnerProfile,
        notes,
        failureReason,
      });

      res.json({
        message: `Delivery assignment status updated to ${status}.`,
        assignment: updated,
      });
    } catch (err: any) {
      sendServiceError(res, err);
    }
  },

  // --- Admin Backup Monitoring & Verification ---

  async getAdminOverview(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const overview = BackupDeliveryService.getAdminMonitoringOverview();
      res.json(overview);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async updateBackupConfig(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { primary_volunteer_radius_km, expanded_volunteer_radius_km, volunteer_wait_timeout_mins } = req.body;
      const patch: any = {};
      if (Number.isFinite(Number(primary_volunteer_radius_km)) && Number(primary_volunteer_radius_km) > 0) {
        patch.primary_volunteer_radius_km = Number(primary_volunteer_radius_km);
      }
      if (Number.isFinite(Number(expanded_volunteer_radius_km)) && Number(expanded_volunteer_radius_km) > 0) {
        patch.expanded_volunteer_radius_km = Number(expanded_volunteer_radius_km);
      }
      if (Number.isFinite(Number(volunteer_wait_timeout_mins)) && Number(volunteer_wait_timeout_mins) >= 1) {
        patch.volunteer_wait_timeout_mins = Number(volunteer_wait_timeout_mins);
      }

      const updated = db.updateBackupConfig(patch);
      db.addAdminLog({
        admin_id: req.user!.id,
        admin_name: req.user!.name,
        action: 'UPDATE_BACKUP_CONFIG',
        entity_type: 'backup_config',
        entity_id: 'default',
        details: `Updated backup thresholds: ${JSON.stringify(updated)}`,
      });

      res.json({
        message: 'Backup delivery configuration updated.',
        config: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async verifyDeliveryPartner(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { partnerId } = req.params;
      const { status, verification_notes } = req.body;
      if (!['verified', 'rejected', 'suspended'].includes(status)) {
        res.status(400).json({ error: "Invalid verification status. Must be 'verified', 'rejected', or 'suspended'." });
        return;
      }

      const partner = db.getDeliveryPartnerById(partnerId);
      if (!partner) {
        res.status(404).json({ error: 'Delivery partner not found.' });
        return;
      }

      const updated = db.updateDeliveryPartner(partnerId, {
        verification_status: status,
        ...(verification_notes && { verification_notes: String(verification_notes).trim() }),
      })!;

      db.createNotification({
        user_id: updated.user_id,
        title: `Delivery Partner Verification: ${status.toUpperCase()}`,
        message:
          status === 'verified'
            ? `Your delivery partner account (${updated.organization_name}) has been verified! You can now receive pickup requests.`
            : `Your delivery partner verification status was updated to ${status}.${verification_notes ? ` Note: ${verification_notes}` : ''}`,
        type: 'verification_update',
        link_url: '/delivery-partner/dashboard',
      });

      db.addAdminLog({
        admin_id: req.user!.id,
        admin_name: req.user!.name,
        action: status === 'verified' ? 'VERIFY_DELIVERY_PARTNER' : 'REJECT_OR_SUSPEND_DELIVERY_PARTNER',
        entity_type: 'delivery_partner',
        entity_id: updated.id,
        details: `Set ${updated.organization_name} verification status to ${status}.`,
      });

      res.json({
        message: `Delivery partner ${updated.organization_name} status updated to ${status}.`,
        partner: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async adminReassign(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { donationId, method, providerId, vehicleId, notes } = req.body;
      if (!donationId || !method) {
        res.status(400).json({ error: 'donationId and method are required.' });
        return;
      }

      const result = await BackupDeliveryService.adminReassignDelivery({
        donationId,
        method,
        providerId,
        vehicleId,
        adminUserId: req.user!.id,
        adminName: req.user!.name,
        notes,
      });

      res.json({
        message: 'Manual backup delivery reassignment completed.',
        ...result,
      });
    } catch (err: any) {
      sendServiceError(res, err);
    }
  },
};
