import { db } from '../db/database.js';
import {
  BackupAssignmentMethod,
  BackupDeliveryAssignment,
  BackupDeliveryRequest,
  BackupOptionType,
  DeliveryPartnerProfile,
  DeliveryStatusHistoryEntry,
  DeliveryTrackingStatus,
  Donation,
  NGOProfile,
  NGOVehicle,
  PartnerVehicle,
  UserRole,
} from '../types/index.js';
import { ExpiryService } from './expiryService.js';
import { notificationHub } from './notificationHub.js';
import { QRTrackingService } from './qrTrackingService.js';
import { RoutingService } from './routingService.js';

export const BAGALKOTE_FOCUS_TOWNS = [
  'Bagalkote',
  'Jamkhandi',
  'Mudhol',
  'Rabkavi-Banhatti',
  'Mahalingpur',
  'Badami',
  'Bilagi',
  'Hungund',
  'Ilkal',
];

const ASSIGNMENT_TRANSITIONS: Record<BackupDeliveryAssignment['status'], BackupDeliveryAssignment['status'][]> = {
  assigned: ['pickup_started', 'failed', 'cancelled'],
  pickup_started: ['food_collected', 'failed', 'cancelled'],
  food_collected: ['in_transit', 'failed'],
  in_transit: ['delivered', 'failed'],
  delivered: ['confirmed', 'failed'],
  confirmed: [],
  failed: ['cancelled'],
  cancelled: [],
};

const STATUS_LABEL_MAP: Record<BackupDeliveryAssignment['status'], DeliveryTrackingStatus> = {
  assigned: 'Delivery Assigned',
  pickup_started: 'Pickup Started',
  food_collected: 'Food Collected',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  confirmed: 'NGO Receipt Confirmed',
  failed: 'Delivery Failed',
  cancelled: 'Assignment Cancelled',
};

// In-process donation assignment mutex to prevent concurrent duplicate acceptances
const activeDonationLocks = new Set<string>();

function isFocusTown(cityOrAddress: string): boolean {
  const hay = (cityOrAddress || '').toLowerCase();
  return BAGALKOTE_FOCUS_TOWNS.some(t => hay.includes(t.toLowerCase()));
}

function resolveAuthorizedUserIdsForDonation(donation: Donation, assignment?: BackupDeliveryAssignment): string[] {
  const userIds = new Set<string>();
  const donor = db.getDonorProfileById(donation.donor_id);
  if (donor?.user_id) userIds.add(donor.user_id);

  if (donation.accepted_by_ngo_id) {
    const ngo = db.getNGOProfileById(donation.accepted_by_ngo_id);
    if (ngo?.user_id) userIds.add(ngo.user_id);
  }

  if (donation.assigned_volunteer_id) {
    const vol = db.getVolunteerProfileById(donation.assigned_volunteer_id);
    if (vol?.user_id) userIds.add(vol.user_id);
  }

  if (assignment) {
    if (assignment.provider_user_id) userIds.add(assignment.provider_user_id);
    if (assignment.assisting_ngo_id) {
      const assistNgo = db.getNGOProfileById(assignment.assisting_ngo_id);
      if (assistNgo?.user_id) userIds.add(assistNgo.user_id);
    }
  }

  const reqs = db.getBackupDeliveryRequests(donation.id);
  for (const r of reqs) {
    if (r.target_user_id) userIds.add(r.target_user_id);
  }

  return Array.from(userIds);
}

function releaseAssignedVehicle(assignment?: BackupDeliveryAssignment): void {
  if (!assignment || !assignment.vehicle_id) return;
  if (assignment.assignment_method === 'ngo_vehicle' || assignment.assignment_method === 'partner_ngo') {
    const vehicle = db.getNGOVehicleById(assignment.vehicle_id);
    if (vehicle && vehicle.assigned_donation_id === assignment.donation_id) {
      db.updateNGOVehicle(vehicle.id, {
        availability_status: 'available',
        assigned_donation_id: undefined,
      });
    }
  } else if (assignment.assignment_method === 'delivery_partner') {
    const vehicle = db.getPartnerVehicleById(assignment.vehicle_id);
    if (vehicle && vehicle.assigned_donation_id === assignment.donation_id) {
      db.updatePartnerVehicle(vehicle.id, {
        availability_status: 'available',
        assigned_donation_id: undefined,
      });
    }
    if (assignment.provider_id) {
      const partner = db.getDeliveryPartnerById(assignment.provider_id);
      if (partner && partner.availability_status === 'busy') {
        const otherActive = db
          .getBackupDeliveryAssignments()
          .some(
            a =>
              a.id !== assignment.id &&
              a.provider_id === partner.id &&
              ['assigned', 'pickup_started', 'food_collected', 'in_transit'].includes(a.status)
          );
        if (!otherActive) {
          db.updateDeliveryPartner(partner.id, { availability_status: 'available' });
        }
      }
    }
  }
}

export const BackupDeliveryService = {
  recordDeliveryStatus(params: {
    donationId: string;
    status: DeliveryTrackingStatus;
    updatedByUserId: string;
    updatedByName: string;
    updatedByRole: UserRole | 'system';
    assignmentMethod?: BackupAssignmentMethod;
    assignmentId?: string;
    backupMode?: boolean;
    notes?: string;
  }): DeliveryStatusHistoryEntry {
    const donation = db.getDonationById(params.donationId);
    const entry = db.createDeliveryStatusHistoryEntry({
      donation_id: params.donationId,
      assignment_id: params.assignmentId,
      status: params.status,
      timestamp: new Date().toISOString(),
      updated_by_user_id: params.updatedByUserId,
      updated_by_name: params.updatedByName,
      updated_by_role: params.updatedByRole,
      assignment_method: params.assignmentMethod,
      notes: params.notes,
    });

    if (donation) {
      db.updateDonation(donation.id, {
        delivery_status: params.status,
        ...(params.assignmentId !== undefined && { backup_assignment_id: params.assignmentId }),
        ...(params.backupMode !== undefined && { backup_mode: params.backupMode }),
      });

      const assignment = params.assignmentId
        ? db.getBackupDeliveryAssignmentById(params.assignmentId)
        : db.getActiveBackupAssignmentForDonation(donation.id);

      const targets = resolveAuthorizedUserIdsForDonation(donation, assignment);
      notificationHub.emitBackupUpdate(targets, {
        event: 'delivery_status_changed',
        donation_id: donation.id,
        delivery_status: params.status,
        assignment_id: params.assignmentId,
        assignment_method: params.assignmentMethod,
        timestamp: entry.timestamp,
      });
    }

    return entry;
  },

  notifyAdmins(title: string, message: string, dedupeKey?: string, linkUrl: string = '/admin/dashboard'): void {
    const admins = db.getUsers().filter(u => u.role === 'admin');
    for (const admin of admins) {
      db.createNotification({
        user_id: admin.id,
        title,
        message,
        type: 'alert',
        link_url: linkUrl,
        ...(dedupeKey ? { dedupe_key: `${dedupeKey}:${admin.id}` } : {}),
      });
    }
  },

  enforceNotExpiredOrCancel(donation: Donation): boolean {
    if (['completed', 'delivered', 'cancelled'].includes(donation.status)) {
      return false;
    }

    // Once food is already collected / in transit from donor, treat physical batch as handed off
    const activeAssign = db.getActiveBackupAssignmentForDonation(donation.id);
    if (activeAssign && ['food_collected', 'in_transit', 'delivered', 'confirmed'].includes(activeAssign.status)) {
      return false;
    }

    const activeTask = db.getVolunteerTasks().find(t => t.donation_id === donation.id && ['picked_up', 'heading_to_delivery', 'delivered'].includes(t.status));
    if (activeTask) {
      return false;
    }

    const isExpired = donation.status === 'expired' || ExpiryService.isDonationExpired(donation);
    if (!isExpired) return false;

    // Close donation and release any pending backup resources before pickup
    if (donation.status !== 'expired') {
      db.updateDonation(donation.id, {
        status: 'expired',
        urgency_level: 'expired',
        remaining_minutes: 0,
      });
    }

    // Cancel pending backup requests
    const pendingReqs = db
      .getBackupDeliveryRequests(donation.id)
      .filter(r => r.status === 'pending');
    for (const r of pendingReqs) {
      db.updateBackupDeliveryRequest(r.id, {
        status: 'expired',
        response_reason: 'Donation safety deadline expired before pickup.',
        responded_at: new Date().toISOString(),
      });
    }

    // Cancel uncollected assignment & free vehicle
    if (activeAssign && ['assigned', 'pickup_started'].includes(activeAssign.status)) {
      db.updateBackupDeliveryAssignment(activeAssign.id, {
        status: 'cancelled',
        failure_reason: 'Donation safety deadline expired prior to pickup.',
      });
      releaseAssignedVehicle(activeAssign);
    }

    // Cancel pending volunteer tasks
    const openTasks = db
      .getVolunteerTasks()
      .filter(t => t.donation_id === donation.id && ['pending', 'accepted', 'heading_to_pickup'].includes(t.status));
    for (const t of openTasks) {
      db.updateVolunteerTask(t.id, { status: 'cancelled' });
      if (t.volunteer_id) {
        const vol = db.getVolunteerProfileById(t.volunteer_id);
        if (vol && vol.availability_status === 'busy') {
          db.updateVolunteerProfile(vol.id, { availability_status: 'available' });
        }
      }
    }

    if (donation.delivery_status !== 'Donation Expired') {
      this.recordDeliveryStatus({
        donationId: donation.id,
        status: 'Donation Expired',
        updatedByUserId: 'system',
        updatedByName: 'AnnaSetu Expiry Guard',
        updatedByRole: 'system',
        notes: 'Donation safety deadline expired before food collection; pending dispatch cancelled automatically.',
      });

      if (donation.accepted_by_ngo_id) {
        const ngo = db.getNGOProfileById(donation.accepted_by_ngo_id);
        if (ngo?.user_id) {
          db.createNotification({
            user_id: ngo.user_id,
            title: 'Donation Expired Before Pickup',
            message: `Donation "${donation.food_name}" (${donation.quantity_kg} kg) passed its safety deadline before pickup and was closed.`,
            type: 'donation_expired',
            link_url: '/ngo/dashboard',
            dedupe_key: `backup-expired-ngo:${donation.id}`,
          });
        }
      }
      this.notifyAdmins(
        'Donation Expired Before Pickup',
        `Donation "${donation.food_name}" expired prior to collection and dispatch was halted.`,
        `backup-expired-admin:${donation.id}`
      );
    }

    return true;
  },

  async getBackupOptionsForDonation(donationId: string) {
    const donation = db.getDonationById(donationId);
    if (!donation) {
      throw new Error('Donation not found');
    }

    this.enforceNotExpiredOrCancel(donation);
    const refreshedDonation = db.getDonationById(donationId)!;
    const expiry = ExpiryService.evaluateDonation(refreshedDonation);
    const config = db.getBackupConfig();
    const acceptingNgo = refreshedDonation.accepted_by_ngo_id
      ? db.getNGOProfileById(refreshedDonation.accepted_by_ngo_id)
      : undefined;

    const allTasks = db.getVolunteerTasks().filter(t => t.donation_id === donationId);
    const activeTask = allTasks.find(t => t.status !== 'cancelled') || allTasks[0] || null;
    const allAssignments = db.getBackupDeliveryAssignments(donationId);
    const activeAssignment =
      allAssignments.find(a => !['cancelled', 'failed'].includes(a.status)) || null;
    const requests = db.getBackupDeliveryRequests(donationId);
    const history = db.getDeliveryStatusHistory(donationId);

    const busyVolunteerIds = new Set(
      db
        .getVolunteerTasks()
        .filter(t => ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery'].includes(t.status))
        .map(t => t.volunteer_id)
        .filter(Boolean)
    );

    const allAvailableVols = db
      .getVolunteerProfiles()
      .filter(v => v.availability_status === 'available' && !busyVolunteerIds.has(v.id));

    const nearbyVolunteers: any[] = [];
    const expandedVolunteers: any[] = [];

    for (const v of allAvailableVols) {
      const distKm = db.calculateDistance(
        refreshedDonation.pickup_latitude,
        refreshedDonation.pickup_longitude,
        v.current_latitude,
        v.current_longitude
      );
      const focus = isFocusTown(v.city) || isFocusTown(v.district);

      if (distKm <= config.primary_volunteer_radius_km) {
        const route = await RoutingService.calculateRoute(
          v.current_latitude,
          v.current_longitude,
          refreshedDonation.pickup_latitude,
          refreshedDonation.pickup_longitude
        );
        nearbyVolunteers.push({
          volunteer: v,
          distance_km: route.distance_km,
          estimated_arrival_mins: route.duration_mins,
          estimated_arrival_time: new Date(Date.now() + route.duration_mins * 60000).toISOString(),
          is_estimated_eta: true,
          is_focus_town: focus,
        });
      } else if (distKm <= config.expanded_volunteer_radius_km || focus) {
        const route = await RoutingService.calculateRoute(
          v.current_latitude,
          v.current_longitude,
          refreshedDonation.pickup_latitude,
          refreshedDonation.pickup_longitude
        );
        expandedVolunteers.push({
          volunteer: v,
          distance_km: route.distance_km,
          estimated_arrival_mins: route.duration_mins,
          estimated_arrival_time: new Date(Date.now() + route.duration_mins * 60000).toISOString(),
          is_estimated_eta: true,
          is_focus_town: focus,
        });
      }
    }

    nearbyVolunteers.sort((a, b) => a.distance_km - b.distance_km);
    expandedVolunteers.sort((a, b) => a.distance_km - b.distance_km);

    // Option 2: Accepting NGO's own vehicles
    const ngoVehiclesRaw = acceptingNgo ? db.getNGOVehicles(acceptingNgo.id) : [];
    const ngoVehicles: any[] = [];
    for (const veh of ngoVehiclesRaw) {
      const isAvailable = veh.availability_status === 'available' && !veh.assigned_donation_id;
      const hasCapacity = veh.capacity_kg >= refreshedDonation.quantity_kg;
      const startLat = veh.latitude || acceptingNgo?.latitude || refreshedDonation.pickup_latitude;
      const startLon = veh.longitude || acceptingNgo?.longitude || refreshedDonation.pickup_longitude;
      const route = await RoutingService.calculateRoute(
        startLat,
        startLon,
        refreshedDonation.pickup_latitude,
        refreshedDonation.pickup_longitude
      );
      ngoVehicles.push({
        vehicle: veh,
        is_available: isAvailable,
        has_capacity: hasCapacity,
        is_eligible: isAvailable && hasCapacity,
        ineligible_reason: !isAvailable
          ? `Vehicle status is ${veh.availability_status}`
          : !hasCapacity
          ? `Capacity ${veh.capacity_kg} kg is below donation ${refreshedDonation.quantity_kg} kg`
          : null,
        distance_km: route.distance_km,
        estimated_arrival_mins: route.duration_mins,
        estimated_arrival_time: new Date(Date.now() + route.duration_mins * 60000).toISOString(),
        is_estimated_eta: true,
      });
    }

    // Option 3: Verified Partner NGO Transportation (never transfers donation ownership)
    const partnerNGOs: any[] = [];
    const otherVerifiedNgos = db
      .getNGOProfiles()
      .filter(
        n =>
          n.verification_status === 'verified' &&
          (!acceptingNgo || n.id !== acceptingNgo.id)
      );

    for (const pNgo of otherVerifiedNgos) {
      const availableVehicles = db
        .getNGOVehicles(pNgo.id)
        .filter(
          v =>
            v.availability_status === 'available' &&
            !v.assigned_donation_id &&
            v.capacity_kg >= refreshedDonation.quantity_kg
        );
      if (availableVehicles.length === 0) continue;

      const route = await RoutingService.calculateRoute(
        pNgo.latitude,
        pNgo.longitude,
        refreshedDonation.pickup_latitude,
        refreshedDonation.pickup_longitude
      );
      partnerNGOs.push({
        ngo: pNgo,
        available_vehicles: availableVehicles,
        distance_km: route.distance_km,
        estimated_arrival_mins: route.duration_mins,
        estimated_arrival_time: new Date(Date.now() + route.duration_mins * 60000).toISOString(),
        is_estimated_eta: true,
        ownership_preserved: true,
      });
    }
    partnerNGOs.sort((a, b) => a.distance_km - b.distance_km);

    // Option 4: Verified Delivery Partners ONLY (never unverified or suspended)
    const deliveryPartners: any[] = [];
    const eligiblePartners = db
      .getDeliveryPartners()
      .filter(p => p.verification_status === 'verified' && p.availability_status === 'available');

    for (const partner of eligiblePartners) {
      const availableVehicles = db
        .getPartnerVehicles(partner.id)
        .filter(
          v =>
            v.availability_status === 'available' &&
            !v.assigned_donation_id &&
            v.capacity_kg >= refreshedDonation.quantity_kg
        );
      if (availableVehicles.length === 0) continue;

      const route = await RoutingService.calculateRoute(
        partner.latitude,
        partner.longitude,
        refreshedDonation.pickup_latitude,
        refreshedDonation.pickup_longitude
      );
      deliveryPartners.push({
        partner,
        available_vehicles: availableVehicles,
        distance_km: route.distance_km,
        estimated_arrival_mins: route.duration_mins,
        estimated_arrival_time: new Date(Date.now() + route.duration_mins * 60000).toISOString(),
        is_estimated_eta: true,
      });
    }
    deliveryPartners.sort((a, b) => a.distance_km - b.distance_km);

    // Check if backup delivery should escalate alerts for no nearby volunteer or stale requests
    const isTaskWaitingWithoutVolunteer =
      Boolean(activeTask && activeTask.status === 'pending' && !activeTask.volunteer_id) &&
      nearbyVolunteers.length === 0;

    if (isTaskWaitingWithoutVolunteer && acceptingNgo) {
      if (
        refreshedDonation.delivery_status === 'Searching for Volunteer' ||
        refreshedDonation.delivery_status === 'Donation Accepted' ||
        !refreshedDonation.delivery_status
      ) {
        this.recordDeliveryStatus({
          donationId: refreshedDonation.id,
          status: 'Backup Delivery Activated',
          updatedByUserId: 'system',
          updatedByName: 'AnnaSetu Smart Dispatch',
          updatedByRole: 'system',
          backupMode: true,
          notes: `No available volunteers found within ${config.primary_volunteer_radius_km} km. Smart Backup Delivery activated.`,
        });
      }

      db.createNotification({
        user_id: acceptingNgo.user_id,
        title: 'No Nearby Volunteers — Backup Delivery Activated',
        message: `No volunteer within ${config.primary_volunteer_radius_km} km for "${refreshedDonation.food_name}". Choose an expanded volunteer, NGO vehicle, partner NGO, or verified delivery partner.`,
        type: 'alert',
        link_url: '/ngo/dashboard',
        dedupe_key: `backup-activated-ngo:${refreshedDonation.id}`,
      });

      this.notifyAdmins(
        'Backup Delivery Needed (No Nearby Volunteer)',
        `Donation "${refreshedDonation.food_name}" accepted by ${acceptingNgo.ngo_name} has 0 available volunteers nearby.`,
        `backup-activated-admin:${refreshedDonation.id}`
      );
    }

    const eligibleNgoVehicleCount = ngoVehicles.filter(x => x.is_eligible).length;
    const priorityOrder = [
      {
        priority: 1,
        tier: 'nearby_volunteer',
        label: 'Nearby Available Volunteers',
        count: nearbyVolunteers.length,
        available: nearbyVolunteers.length > 0,
      },
      {
        priority: 2,
        tier: 'expanded_volunteer',
        label: 'Surrounding Town Volunteers (Bagalkote Cluster)',
        count: expandedVolunteers.length,
        available: expandedVolunteers.length > 0,
      },
      {
        priority: 3,
        tier: 'ngo_vehicle',
        label: "Accepting NGO's Own Vehicle",
        count: eligibleNgoVehicleCount,
        available: eligibleNgoVehicleCount > 0,
      },
      {
        priority: 4,
        tier: 'partner_ngo',
        label: 'Verified Partner NGO Transportation',
        count: partnerNGOs.length,
        available: partnerNGOs.length > 0,
      },
      {
        priority: 5,
        tier: 'delivery_partner',
        label: 'Verified Delivery Partner',
        count: deliveryPartners.length,
        available: deliveryPartners.length > 0,
      },
    ];

    const firstAvailableTier = priorityOrder.find(p => p.available)?.tier || 'admin_intervention';

    return {
      donation: ExpiryService.hydrateDonation(db.getDonationById(donationId)!),
      expiry,
      config,
      accepting_ngo: acceptingNgo || null,
      active_task: activeTask,
      active_assignment: activeAssignment,
      all_assignments: allAssignments,
      requests,
      history,
      recommended_priority: firstAvailableTier,
      priority_ladder: priorityOrder,
      options: {
        nearby_volunteers: nearbyVolunteers,
        expanded_volunteers: expandedVolunteers,
        ngo_vehicles: ngoVehicles,
        partner_ngos: partnerNGOs,
        delivery_partners: deliveryPartners,
      },
    };
  },

  async sendBackupRequest(params: {
    donationId: string;
    optionType: BackupOptionType;
    targetProviderId: string;
    targetVehicleId?: string;
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
    actorNgoProfile?: NGOProfile;
    notes?: string;
  }) {
    const donation = db.getDonationById(params.donationId);
    if (!donation) {
      throw new Error('NOT_FOUND:Donation not found');
    }

    if (this.enforceNotExpiredOrCancel(donation)) {
      throw new Error('BAD_REQUEST:Cannot request backup delivery for an expired donation.');
    }

    if (!['accepted'].includes(donation.status)) {
      throw new Error(`BAD_REQUEST:Backup delivery requires an accepted donation (current status: ${donation.status}).`);
    }

    if (params.actorRole === 'ngo') {
      if (!params.actorNgoProfile || donation.accepted_by_ngo_id !== params.actorNgoProfile.id) {
        throw new Error('FORBIDDEN:Only the accepting NGO can initiate backup delivery requests for this donation.');
      }
    }

    const existingAssignment = db.getActiveBackupAssignmentForDonation(donation.id);
    if (existingAssignment) {
      throw new Error('CONFLICT:A confirmed backup delivery assignment already exists for this donation.');
    }

    const acceptedTask = db
      .getVolunteerTasks()
      .find(t => t.donation_id === donation.id && ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery', 'delivered'].includes(t.status));
    if (acceptedTask) {
      throw new Error('CONFLICT:A volunteer has already accepted this delivery task.');
    }

    const pendingDuplicate = db
      .getBackupDeliveryRequests(donation.id)
      .find(
        r =>
          r.status === 'pending' &&
          r.option_type === params.optionType &&
          r.target_provider_id === params.targetProviderId &&
          (params.targetVehicleId ? r.target_vehicle_id === params.targetVehicleId : true)
      );
    if (pendingDuplicate) {
      throw new Error('CONFLICT:A pending backup request has already been sent to this provider.');
    }

    const acceptingNgoId = donation.accepted_by_ngo_id!;
    const acceptingNgo = db.getNGOProfileById(acceptingNgoId);
    const activeTask = db.getVolunteerTasks().find(t => t.donation_id === donation.id && t.status === 'pending');

    let targetUserId: string | undefined;
    let targetName = '';
    let fromLat = donation.pickup_latitude;
    let fromLon = donation.pickup_longitude;

    if (params.optionType === 'expanded_volunteer') {
      const vol = db.getVolunteerProfileById(params.targetProviderId);
      if (!vol) throw new Error('NOT_FOUND:Volunteer not found');
      if (vol.availability_status !== 'available') {
        throw new Error('CONFLICT:Selected volunteer is currently unavailable or busy.');
      }
      const volActiveTask = db
        .getVolunteerTasks()
        .find(t => t.volunteer_id === vol.id && ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery'].includes(t.status));
      if (volActiveTask) {
        throw new Error('CONFLICT:Selected volunteer already has an active pickup task.');
      }
      targetUserId = vol.user_id;
      targetName = `${vol.full_name} (${vol.city})`;
      fromLat = vol.current_latitude;
      fromLon = vol.current_longitude;
    } else if (params.optionType === 'partner_ngo') {
      const partnerNgo = db.getNGOProfileById(params.targetProviderId);
      if (!partnerNgo) throw new Error('NOT_FOUND:Partner NGO not found');
      if (partnerNgo.verification_status !== 'verified') {
        throw new Error('FORBIDDEN:Only verified partner NGOs can provide transportation assistance.');
      }
      if (partnerNgo.id === acceptingNgoId) {
        throw new Error('BAD_REQUEST:Accepting NGO cannot send a partner assistance request to itself.');
      }
      let vehicle: NGOVehicle | undefined;
      if (params.targetVehicleId) {
        vehicle = db.getNGOVehicleById(params.targetVehicleId);
        if (!vehicle || vehicle.ngo_id !== partnerNgo.id) {
          throw new Error('BAD_REQUEST:Selected vehicle does not belong to this partner NGO.');
        }
      } else {
        vehicle = db
          .getNGOVehicles(partnerNgo.id)
          .find(v => v.availability_status === 'available' && !v.assigned_donation_id && v.capacity_kg >= donation.quantity_kg);
      }
      if (!vehicle || vehicle.availability_status !== 'available' || vehicle.assigned_donation_id) {
        throw new Error('CONFLICT:Partner NGO does not have an available vehicle right now.');
      }
      if (vehicle.capacity_kg < donation.quantity_kg) {
        throw new Error(`BAD_REQUEST:Selected partner vehicle capacity (${vehicle.capacity_kg} kg) is less than ${donation.quantity_kg} kg.`);
      }
      targetUserId = partnerNgo.user_id;
      targetName = `${partnerNgo.ngo_name} (${vehicle.vehicle_type} ${vehicle.registration_number})`;
      params.targetVehicleId = vehicle.id;
      fromLat = vehicle.latitude || partnerNgo.latitude;
      fromLon = vehicle.longitude || partnerNgo.longitude;
    } else if (params.optionType === 'delivery_partner') {
      const partner = db.getDeliveryPartnerById(params.targetProviderId);
      if (!partner) throw new Error('NOT_FOUND:Delivery partner not found');
      if (partner.verification_status !== 'verified') {
        throw new Error('FORBIDDEN:Unverified or suspended delivery partners cannot receive delivery requests.');
      }
      if (partner.availability_status !== 'available') {
        throw new Error('CONFLICT:Delivery partner is currently unavailable.');
      }
      let vehicle: PartnerVehicle | undefined;
      if (params.targetVehicleId) {
        vehicle = db.getPartnerVehicleById(params.targetVehicleId);
        if (!vehicle || vehicle.partner_id !== partner.id) {
          throw new Error('BAD_REQUEST:Selected vehicle does not belong to this delivery partner.');
        }
      } else {
        vehicle = db
          .getPartnerVehicles(partner.id)
          .find(v => v.availability_status === 'available' && !v.assigned_donation_id && v.capacity_kg >= donation.quantity_kg);
      }
      if (!vehicle || vehicle.availability_status !== 'available' || vehicle.assigned_donation_id) {
        throw new Error('CONFLICT:Delivery partner has no available vehicle right now.');
      }
      if (vehicle.capacity_kg < donation.quantity_kg) {
        throw new Error(`BAD_REQUEST:Vehicle capacity (${vehicle.capacity_kg} kg) is less than donation (${donation.quantity_kg} kg).`);
      }
      targetUserId = partner.user_id;
      targetName = `${partner.organization_name} (${vehicle.vehicle_type} ${vehicle.registration_number})`;
      params.targetVehicleId = vehicle.id;
      fromLat = vehicle.latitude || partner.latitude;
      fromLon = vehicle.longitude || partner.longitude;
    } else {
      throw new Error('BAD_REQUEST:Unsupported option type for request dispatch.');
    }

    const route = await RoutingService.calculateRoute(
      fromLat,
      fromLon,
      donation.pickup_latitude,
      donation.pickup_longitude
    );

    const request = db.createBackupDeliveryRequest({
      donation_id: donation.id,
      task_id: activeTask?.id,
      accepting_ngo_id: acceptingNgoId,
      option_type: params.optionType,
      target_provider_id: params.targetProviderId,
      target_vehicle_id: params.targetVehicleId,
      target_user_id: targetUserId,
      target_name: targetName,
      distance_km: route.distance_km,
      estimated_travel_mins: route.duration_mins,
      status: 'pending',
      requested_by_user_id: params.actorUserId,
      notes: params.notes,
      expires_at: donation.expiry_time,
    });

    this.recordDeliveryStatus({
      donationId: donation.id,
      status: 'Backup Request Sent',
      updatedByUserId: params.actorUserId,
      updatedByName: params.actorName,
      updatedByRole: params.actorRole,
      assignmentMethod: params.optionType,
      backupMode: true,
      notes: `Backup request sent to ${targetName}`,
    });

    this.recordDeliveryStatus({
      donationId: donation.id,
      status: 'Awaiting Confirmation',
      updatedByUserId: params.actorUserId,
      updatedByName: params.actorName,
      updatedByRole: params.actorRole,
      assignmentMethod: params.optionType,
      backupMode: true,
      notes: `Waiting for ${targetName} to accept or decline the pickup request.`,
    });

    if (targetUserId) {
      const linkUrl =
        params.optionType === 'delivery_partner'
          ? '/delivery-partner/dashboard'
          : params.optionType === 'partner_ngo'
          ? '/ngo/dashboard'
          : '/volunteer/dashboard';

      db.createNotification({
        user_id: targetUserId,
        title:
          params.optionType === 'partner_ngo'
            ? 'Partner NGO Transportation Assistance Request'
            : params.optionType === 'delivery_partner'
            ? 'New Delivery Partner Request'
            : 'Surrounding Town Rescue Request',
        message: `${acceptingNgo?.ngo_name || 'An NGO'} requested pickup of ${donation.quantity_kg} kg "${donation.food_name}" (${route.distance_km} km away, ETA ~${route.duration_mins} mins).`,
        type: 'request_received',
        link_url: linkUrl,
      });
    }

    return request;
  },

  async respondToBackupRequest(params: {
    requestId: string;
    action: 'accept' | 'reject';
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
    actorNgoProfile?: NGOProfile;
    actorVolunteerProfile?: any;
    actorPartnerProfile?: DeliveryPartnerProfile;
    reason?: string;
  }) {
    const reqRecord = db.getBackupDeliveryRequestById(params.requestId);
    if (!reqRecord) {
      throw new Error('NOT_FOUND:Backup delivery request not found');
    }

    // Authorize exact provider or admin
    let authorized = params.actorRole === 'admin';
    if (reqRecord.option_type === 'expanded_volunteer' && params.actorVolunteerProfile?.id === reqRecord.target_provider_id) {
      authorized = true;
    } else if (reqRecord.option_type === 'partner_ngo' && params.actorNgoProfile?.id === reqRecord.target_provider_id) {
      authorized = true;
    } else if (reqRecord.option_type === 'delivery_partner' && params.actorPartnerProfile?.id === reqRecord.target_provider_id) {
      authorized = true;
    } else if (reqRecord.target_user_id && reqRecord.target_user_id === params.actorUserId) {
      authorized = true;
    }

    if (!authorized) {
      throw new Error('FORBIDDEN:You are not authorized to respond to this backup request.');
    }

    if (reqRecord.option_type === 'delivery_partner' && params.action === 'accept') {
      const partner = db.getDeliveryPartnerById(reqRecord.target_provider_id);
      if (!partner || partner.verification_status !== 'verified') {
        throw new Error('FORBIDDEN:Only admin-verified delivery partners can accept delivery assignments.');
      }
    }

    if (reqRecord.status !== 'pending') {
      throw new Error(`CONFLICT:Backup request is already ${reqRecord.status}.`);
    }

    const donation = db.getDonationById(reqRecord.donation_id);
    if (!donation) {
      throw new Error('NOT_FOUND:Donation not found');
    }

    if (this.enforceNotExpiredOrCancel(donation)) {
      throw new Error('BAD_REQUEST:Donation deadline expired before pickup.');
    }

    const acceptingNgo = db.getNGOProfileById(reqRecord.accepting_ngo_id);

    if (params.action === 'reject') {
      const rejected = db.updateBackupDeliveryRequest(reqRecord.id, {
        status: 'rejected',
        response_reason: params.reason || 'Declined by provider',
        responded_at: new Date().toISOString(),
      });

      this.recordDeliveryStatus({
        donationId: donation.id,
        status: 'Request Rejected',
        updatedByUserId: params.actorUserId,
        updatedByName: params.actorName,
        updatedByRole: params.actorRole,
        assignmentMethod: reqRecord.option_type,
        backupMode: true,
        notes: `${reqRecord.target_name} declined request${params.reason ? `: ${params.reason}` : ''}`,
      });

      if (acceptingNgo?.user_id) {
        db.createNotification({
          user_id: acceptingNgo.user_id,
          title: 'Backup Delivery Request Declined',
          message: `${reqRecord.target_name} declined backup pickup for "${donation.food_name}". Please select another backup option.`,
          type: 'alert',
          link_url: '/ngo/dashboard',
        });
      }

      const remainingPending = db
        .getBackupDeliveryRequests(donation.id)
        .filter(r => r.status === 'pending' && r.id !== reqRecord.id);

      const allReqs = db.getBackupDeliveryRequests(donation.id);
      const anyAccepted = allReqs.some(r => r.status === 'accepted');

      if (remainingPending.length === 0 && !anyAccepted) {
        this.notifyAdmins(
          'All Backup Delivery Options Rejected',
          `All sent backup requests for "${donation.food_name}" (${acceptingNgo?.ngo_name || 'NGO'}) were rejected. Manual reassignment may be required.`,
          `all-backup-rejected:${donation.id}`
        );
      }

      return { request: rejected, assignment: null };
    }

    // ACCEPT BRANCH: Atomic duplicate-acceptance prevention lock
    if (activeDonationLocks.has(donation.id)) {
      throw new Error('CONFLICT:Another provider is currently confirming this donation. Please refresh.');
    }
    activeDonationLocks.add(donation.id);

    try {
      const alreadyAssigned = db.getActiveBackupAssignmentForDonation(donation.id);
      if (alreadyAssigned) {
        db.updateBackupDeliveryRequest(reqRecord.id, {
          status: 'cancelled',
          response_reason: 'Already assigned to another provider',
          responded_at: new Date().toISOString(),
        });
        throw new Error('CONFLICT:This donation has already been assigned to another delivery provider.');
      }

      const alreadyAcceptedTask = db
        .getVolunteerTasks()
        .find(
          t =>
            t.donation_id === donation.id &&
            ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery', 'delivered'].includes(t.status)
        );
      if (alreadyAcceptedTask) {
        db.updateBackupDeliveryRequest(reqRecord.id, {
          status: 'cancelled',
          response_reason: 'Volunteer already accepted task',
          responded_at: new Date().toISOString(),
        });
        throw new Error('CONFLICT:A volunteer has already accepted this pickup task.');
      }

      let providerLat = donation.pickup_latitude;
      let providerLon = donation.pickup_longitude;
      let providerUserId = reqRecord.target_user_id;
      let vehicleReg: string | undefined;
      let vehicleType: string | undefined;
      let driverName: string | undefined;
      let driverContact: string | undefined;
      let assistingNgoId: string | undefined;
      let assistingNgoName: string | undefined;

      if (reqRecord.option_type === 'expanded_volunteer') {
        const vol = db.getVolunteerProfileById(reqRecord.target_provider_id);
        if (!vol || vol.availability_status !== 'available') {
          throw new Error('CONFLICT:Volunteer became unavailable before confirmation.');
        }
        providerLat = vol.current_latitude;
        providerLon = vol.current_longitude;
        providerUserId = vol.user_id;
        vehicleType = vol.vehicle_type;
        driverName = vol.full_name;
        driverContact = vol.phone;

        db.updateVolunteerProfile(vol.id, { availability_status: 'busy' });
        const pendingTask = db.getVolunteerTasks().find(t => t.donation_id === donation.id && t.status === 'pending');
        if (pendingTask) {
          db.updateVolunteerTask(pendingTask.id, {
            volunteer_id: vol.id,
            volunteer_name: vol.full_name,
            status: 'accepted',
          });
        }
        db.updateDonation(donation.id, {
          assigned_volunteer_id: vol.id,
          assigned_volunteer_name: vol.full_name,
        });
      } else if (reqRecord.option_type === 'partner_ngo') {
        const pNgo = db.getNGOProfileById(reqRecord.target_provider_id);
        if (!pNgo || pNgo.verification_status !== 'verified') {
          throw new Error('FORBIDDEN:Partner NGO is not verified.');
        }
        const vehicle = reqRecord.target_vehicle_id ? db.getNGOVehicleById(reqRecord.target_vehicle_id) : undefined;
        if (!vehicle || vehicle.availability_status !== 'available' || vehicle.assigned_donation_id) {
          throw new Error('CONFLICT:Partner NGO vehicle became unavailable before confirmation.');
        }
        db.updateNGOVehicle(vehicle.id, {
          availability_status: 'assigned',
          assigned_donation_id: donation.id,
        });
        assistingNgoId = pNgo.id;
        assistingNgoName = pNgo.ngo_name;
        providerLat = vehicle.latitude || pNgo.latitude;
        providerLon = vehicle.longitude || pNgo.longitude;
        providerUserId = pNgo.user_id;
        vehicleReg = vehicle.registration_number;
        vehicleType = vehicle.vehicle_type;
        driverName = vehicle.driver_name;
        driverContact = vehicle.driver_contact;
      } else if (reqRecord.option_type === 'delivery_partner') {
        const partner = db.getDeliveryPartnerById(reqRecord.target_provider_id);
        if (!partner || partner.verification_status !== 'verified') {
          throw new Error('FORBIDDEN:Delivery partner is not verified.');
        }
        if (partner.availability_status !== 'available') {
          throw new Error('CONFLICT:Delivery partner became unavailable before confirmation.');
        }
        const vehicle = reqRecord.target_vehicle_id ? db.getPartnerVehicleById(reqRecord.target_vehicle_id) : undefined;
        if (!vehicle || vehicle.availability_status !== 'available' || vehicle.assigned_donation_id) {
          throw new Error('CONFLICT:Selected delivery partner vehicle is no longer available.');
        }
        db.updatePartnerVehicle(vehicle.id, {
          availability_status: 'assigned',
          assigned_donation_id: donation.id,
        });
        db.updateDeliveryPartner(partner.id, { availability_status: 'busy' });
        providerLat = vehicle.latitude || partner.latitude;
        providerLon = vehicle.longitude || partner.longitude;
        providerUserId = partner.user_id;
        vehicleReg = vehicle.registration_number;
        vehicleType = vehicle.vehicle_type;
        driverName = vehicle.driver_name;
        driverContact = vehicle.driver_contact;
      }

      const routeToPickup = await RoutingService.calculateRoute(
        providerLat,
        providerLon,
        donation.pickup_latitude,
        donation.pickup_longitude
      );
      const routePickupToNgo = acceptingNgo
        ? await RoutingService.calculateRoute(
            donation.pickup_latitude,
            donation.pickup_longitude,
            acceptingNgo.latitude,
            acceptingNgo.longitude
          )
        : { distance_km: 0, duration_mins: 0 };

      const totalDistanceKm = Number((routeToPickup.distance_km + routePickupToNgo.distance_km).toFixed(2));
      const totalMins = routeToPickup.duration_mins + routePickupToNgo.duration_mins;
      const estimatedArrivalTime = new Date(Date.now() + totalMins * 60000).toISOString();

      const acceptedReq = db.updateBackupDeliveryRequest(reqRecord.id, {
        status: 'accepted',
        responded_at: new Date().toISOString(),
      });

      // Cancel all other competing pending requests for the same donation
      const otherPending = db
        .getBackupDeliveryRequests(donation.id)
        .filter(r => r.id !== reqRecord.id && r.status === 'pending');
      for (const other of otherPending) {
        db.updateBackupDeliveryRequest(other.id, {
          status: 'cancelled',
          response_reason: 'Another backup provider accepted the request first.',
          responded_at: new Date().toISOString(),
        });
        if (other.target_user_id) {
          db.createNotification({
            user_id: other.target_user_id,
            title: 'Backup Request Closed',
            message: `Pickup request for "${donation.food_name}" was confirmed with another provider.`,
            type: 'status_update',
          });
        }
      }

      // If non-volunteer method won, cancel open volunteer pickup task to prevent dual pickup
      if (reqRecord.option_type !== 'expanded_volunteer') {
        const openTask = db.getVolunteerTasks().find(t => t.donation_id === donation.id && t.status === 'pending');
        if (openTask) {
          db.updateVolunteerTask(openTask.id, { status: 'cancelled' });
        }
      }

      const assignment = db.createBackupDeliveryAssignment({
        donation_id: donation.id,
        request_id: reqRecord.id,
        accepting_ngo_id: reqRecord.accepting_ngo_id,
        assignment_method: reqRecord.option_type,
        provider_id: reqRecord.target_provider_id,
        provider_name: reqRecord.target_name,
        provider_user_id: providerUserId,
        vehicle_id: reqRecord.target_vehicle_id,
        vehicle_registration: vehicleReg,
        vehicle_type: vehicleType,
        driver_name: driverName,
        driver_contact: driverContact,
        assisting_ngo_id: assistingNgoId,
        assisting_ngo_name: assistingNgoName,
        provider_latitude: providerLat,
        provider_longitude: providerLon,
        status: 'assigned',
        estimated_distance_km: totalDistanceKm,
        estimated_duration_mins: totalMins,
        estimated_arrival_time: estimatedArrivalTime,
        assigned_by_user_id: params.actorUserId,
        notes: reqRecord.notes,
      });

      db.updateDonation(donation.id, {
        status: 'in_transit',
        backup_assignment_id: assignment.id,
        backup_mode: true,
      });

      this.recordDeliveryStatus({
        donationId: donation.id,
        status: 'Delivery Assigned',
        updatedByUserId: params.actorUserId,
        updatedByName: params.actorName,
        updatedByRole: params.actorRole,
        assignmentMethod: reqRecord.option_type,
        assignmentId: assignment.id,
        backupMode: true,
        notes: `Confirmed backup delivery with ${reqRecord.target_name}${assistingNgoName ? ` (Assisting NGO: ${assistingNgoName}; Ownership stays with ${acceptingNgo?.ngo_name})` : ''}. Estimated arrival: ~${totalMins} mins.`,
      });

      try {
        QRTrackingService.recordLifecycleEvent({
          donationId: donation.id,
          eventType: 'VOLUNTEER_ASSIGNED',
          trackingStatus: 'accepted',
          responsibleUserId: params.actorUserId,
          responsibleUserName: reqRecord.target_name,
          responsibleRole: params.actorRole,
          notes: `Backup delivery assigned (${reqRecord.option_type}): ${reqRecord.target_name}`,
        });
      } catch {
        // Non-blocking
      }

      // Notify Accepting NGO & Donor
      if (acceptingNgo?.user_id) {
        db.createNotification({
          user_id: acceptingNgo.user_id,
          title: 'Backup Delivery Confirmed!',
          message: `${reqRecord.target_name} accepted backup pickup for "${donation.food_name}".`,
          type: 'task_assigned',
          link_url: '/ngo/dashboard',
        });
      }

      const donorProf = db.getDonorProfileById(donation.donor_id);
      if (donorProf?.user_id) {
        db.createNotification({
          user_id: donorProf.user_id,
          title: 'Delivery Assignment Confirmed',
          message: `${reqRecord.target_name} is assigned to collect your donation "${donation.food_name}".`,
          type: 'status_update',
          link_url: '/donor/dashboard',
        });
      }

      return { request: acceptedReq, assignment };
    } finally {
      activeDonationLocks.delete(donation.id);
    }
  },

  async assignNGOVehicle(params: {
    donationId: string;
    vehicleId: string;
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
    actorNgoProfile?: NGOProfile;
    confirmed: boolean;
    notes?: string;
  }) {
    if (!params.confirmed) {
      throw new Error('BAD_REQUEST:Explicit confirmation is required before assigning an NGO vehicle.');
    }

    const donation = db.getDonationById(params.donationId);
    if (!donation) throw new Error('NOT_FOUND:Donation not found');

    if (this.enforceNotExpiredOrCancel(donation)) {
      throw new Error('BAD_REQUEST:Cannot assign a vehicle to an expired donation.');
    }

    if (!donation.accepted_by_ngo_id) {
      throw new Error('BAD_REQUEST:Donation must be accepted by an NGO first.');
    }

    if (params.actorRole === 'ngo') {
      if (!params.actorNgoProfile || params.actorNgoProfile.id !== donation.accepted_by_ngo_id) {
        throw new Error('FORBIDDEN:Only the accepting NGO can assign its own vehicles.');
      }
    }

    const vehicle = db.getNGOVehicleById(params.vehicleId);
    if (!vehicle) throw new Error('NOT_FOUND:NGO vehicle not found');

    if (vehicle.ngo_id !== donation.accepted_by_ngo_id) {
      throw new Error('FORBIDDEN:This vehicle belongs to another NGO.');
    }

    if (activeDonationLocks.has(donation.id)) {
      throw new Error('CONFLICT:Another assignment operation is in progress for this donation.');
    }
    activeDonationLocks.add(donation.id);

    try {
      if (db.getActiveBackupAssignmentForDonation(donation.id)) {
        throw new Error('CONFLICT:This donation already has an active delivery assignment.');
      }
      if (vehicle.availability_status !== 'available' || vehicle.assigned_donation_id) {
        throw new Error('CONFLICT:This vehicle is already assigned or unavailable.');
      }
      if (vehicle.capacity_kg < donation.quantity_kg) {
        throw new Error(`BAD_REQUEST:Vehicle capacity (${vehicle.capacity_kg} kg) is insufficient for ${donation.quantity_kg} kg.`);
      }

      const acceptingNgo = db.getNGOProfileById(donation.accepted_by_ngo_id)!;
      const startLat = vehicle.latitude || acceptingNgo.latitude;
      const startLon = vehicle.longitude || acceptingNgo.longitude;

      const routeToPickup = await RoutingService.calculateRoute(
        startLat,
        startLon,
        donation.pickup_latitude,
        donation.pickup_longitude
      );
      const routeToNgo = await RoutingService.calculateRoute(
        donation.pickup_latitude,
        donation.pickup_longitude,
        acceptingNgo.latitude,
        acceptingNgo.longitude
      );

      const totalDistanceKm = Number((routeToPickup.distance_km + routeToNgo.distance_km).toFixed(2));
      const totalMins = routeToPickup.duration_mins + routeToNgo.duration_mins;
      const estimatedArrivalTime = new Date(Date.now() + totalMins * 60000).toISOString();

      db.updateNGOVehicle(vehicle.id, {
        availability_status: 'assigned',
        assigned_donation_id: donation.id,
      });

      // Cancel open volunteer task & pending requests
      const openTask = db.getVolunteerTasks().find(t => t.donation_id === donation.id && t.status === 'pending');
      if (openTask) {
        db.updateVolunteerTask(openTask.id, { status: 'cancelled' });
      }
      for (const reqItem of db.getBackupDeliveryRequests(donation.id).filter(r => r.status === 'pending')) {
        db.updateBackupDeliveryRequest(reqItem.id, {
          status: 'cancelled',
          response_reason: 'Accepting NGO assigned its own vehicle.',
          responded_at: new Date().toISOString(),
        });
      }

      const assignment = db.createBackupDeliveryAssignment({
        donation_id: donation.id,
        accepting_ngo_id: acceptingNgo.id,
        assignment_method: 'ngo_vehicle',
        provider_id: acceptingNgo.id,
        provider_name: `${acceptingNgo.ngo_name} Vehicle (${vehicle.registration_number})`,
        provider_user_id: acceptingNgo.user_id,
        vehicle_id: vehicle.id,
        vehicle_registration: vehicle.registration_number,
        vehicle_type: vehicle.vehicle_type,
        driver_name: vehicle.driver_name,
        driver_contact: vehicle.driver_contact,
        provider_latitude: startLat,
        provider_longitude: startLon,
        status: 'assigned',
        estimated_distance_km: totalDistanceKm,
        estimated_duration_mins: totalMins,
        estimated_arrival_time: estimatedArrivalTime,
        assigned_by_user_id: params.actorUserId,
        notes: params.notes,
      });

      db.updateDonation(donation.id, {
        status: 'in_transit',
        backup_assignment_id: assignment.id,
        backup_mode: true,
      });

      this.recordDeliveryStatus({
        donationId: donation.id,
        status: 'Delivery Assigned',
        updatedByUserId: params.actorUserId,
        updatedByName: params.actorName,
        updatedByRole: params.actorRole,
        assignmentMethod: 'ngo_vehicle',
        assignmentId: assignment.id,
        backupMode: true,
        notes: `NGO vehicle ${vehicle.vehicle_type} (${vehicle.registration_number}), Driver: ${vehicle.driver_name} (${vehicle.driver_contact}) assigned.`,
      });

      try {
        QRTrackingService.recordLifecycleEvent({
          donationId: donation.id,
          eventType: 'VOLUNTEER_ASSIGNED',
          trackingStatus: 'accepted',
          responsibleUserId: params.actorUserId,
          responsibleUserName: `${vehicle.driver_name} (${vehicle.registration_number})`,
          responsibleRole: params.actorRole,
          notes: `NGO-owned vehicle ${vehicle.registration_number} assigned for pickup.`,
        });
      } catch {
        // Non-blocking
      }

      const donorProf = db.getDonorProfileById(donation.donor_id);
      if (donorProf?.user_id) {
        db.createNotification({
          user_id: donorProf.user_id,
          title: 'NGO Vehicle Dispatched for Pickup',
          message: `${acceptingNgo.ngo_name} assigned vehicle ${vehicle.registration_number} (Driver: ${vehicle.driver_name}) to collect "${donation.food_name}".`,
          type: 'status_update',
          link_url: '/donor/dashboard',
        });
      }

      return assignment;
    } finally {
      activeDonationLocks.delete(donation.id);
    }
  },

  async updateAssignmentStatus(params: {
    assignmentId: string;
    nextStatus: BackupDeliveryAssignment['status'];
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
    actorNgoProfile?: NGOProfile;
    actorVolunteerProfile?: any;
    actorPartnerProfile?: DeliveryPartnerProfile;
    notes?: string;
    failureReason?: string;
  }) {
    const assignment = db.getBackupDeliveryAssignmentById(params.assignmentId);
    if (!assignment) throw new Error('NOT_FOUND:Backup assignment not found');

    const donation = db.getDonationById(assignment.donation_id);
    if (!donation) throw new Error('NOT_FOUND:Donation not found');

    // Authorization check
    let authorized = params.actorRole === 'admin';
    if (params.nextStatus === 'confirmed' && params.actorNgoProfile?.id === assignment.accepting_ngo_id) {
      authorized = true;
    } else if (assignment.assignment_method === 'ngo_vehicle' && params.actorNgoProfile?.id === assignment.accepting_ngo_id) {
      authorized = true;
    } else if (
      assignment.assignment_method === 'partner_ngo' &&
      params.actorNgoProfile?.id === assignment.assisting_ngo_id
    ) {
      authorized = true;
    } else if (
      assignment.assignment_method === 'delivery_partner' &&
      params.actorPartnerProfile?.id === assignment.provider_id
    ) {
      authorized = true;
    } else if (
      assignment.assignment_method === 'expanded_volunteer' &&
      params.actorVolunteerProfile?.id === assignment.provider_id
    ) {
      authorized = true;
    }

    if (!authorized) {
      throw new Error('FORBIDDEN:You are not authorized to update this delivery assignment status.');
    }

    const allowedNext = ASSIGNMENT_TRANSITIONS[assignment.status] || [];
    if (!allowedNext.includes(params.nextStatus)) {
      throw new Error(
        `BAD_REQUEST:Invalid status transition from '${assignment.status}' to '${params.nextStatus}'. Allowed: ${allowedNext.join(', ') || 'none'}`
      );
    }

    if (params.nextStatus === 'pickup_started' && this.enforceNotExpiredOrCancel(donation)) {
      throw new Error('BAD_REQUEST:Donation deadline has expired before pickup could start.');
    }

    const updated = db.updateBackupDeliveryAssignment(assignment.id, {
      status: params.nextStatus,
      ...(params.notes && { notes: params.notes }),
      ...(params.failureReason && { failure_reason: params.failureReason }),
      ...(params.nextStatus === 'delivered' && { confirmed_arrival_time: new Date().toISOString() }),
    })!;

    const acceptingNgo = db.getNGOProfileById(assignment.accepting_ngo_id);
    const donorProf = db.getDonorProfileById(donation.donor_id);
    const trackingStatus = STATUS_LABEL_MAP[params.nextStatus];

    this.recordDeliveryStatus({
      donationId: donation.id,
      status: trackingStatus,
      updatedByUserId: params.actorUserId,
      updatedByName: params.actorName,
      updatedByRole: params.actorRole,
      assignmentMethod: assignment.assignment_method,
      assignmentId: assignment.id,
      backupMode: true,
      notes: params.failureReason || params.notes || `Backup assignment moved to ${trackingStatus}`,
    });

    if (params.nextStatus === 'food_collected') {
      db.createPickupRecord({
        task_id: assignment.id,
        donation_id: donation.id,
        volunteer_id: assignment.provider_id,
        donor_id: donation.donor_id,
        pickup_time: new Date().toISOString(),
        food_condition_verified: true,
        quantity_collected_kg: donation.quantity_kg,
        notes: params.notes || `Food collected via ${assignment.provider_name}`,
      });
      try {
        QRTrackingService.recordLifecycleEvent({
          donationId: donation.id,
          eventType: 'FOOD_PICKED_UP',
          trackingStatus: 'in_transit',
          responsibleUserId: params.actorUserId,
          responsibleUserName: params.actorName,
          responsibleRole: params.actorRole,
          locationLabel: donation.pickup_address,
          notes: params.notes || `Collected by ${assignment.provider_name}`,
        });
      } catch {
        // Non-blocking
      }
      if (donorProf?.user_id) {
        db.createNotification({
          user_id: donorProf.user_id,
          title: 'Food Collected by Backup Delivery',
          message: `${assignment.provider_name} collected "${donation.food_name}" (${donation.quantity_kg} kg).`,
          type: 'status_update',
          link_url: '/donor/dashboard',
        });
      }
      if (acceptingNgo?.user_id && assignment.assignment_method !== 'ngo_vehicle') {
        db.createNotification({
          user_id: acceptingNgo.user_id,
          title: 'Food Collected From Donor',
          message: `${assignment.provider_name} picked up "${donation.food_name}".`,
          type: 'status_update',
          link_url: '/ngo/dashboard',
        });
      }
    }

    if (params.nextStatus === 'delivered') {
      db.updateDonation(donation.id, { status: 'delivered' });
      releaseAssignedVehicle(updated);
      if (assignment.assignment_method === 'delivery_partner') {
        const partner = db.getDeliveryPartnerById(assignment.provider_id);
        if (partner) {
          db.updateDeliveryPartner(partner.id, {
            total_deliveries_completed: (partner.total_deliveries_completed || 0) + 1,
          });
        }
      }

      try {
        QRTrackingService.recordLifecycleEvent({
          donationId: donation.id,
          eventType: 'FOOD_DELIVERED',
          trackingStatus: 'delivered',
          responsibleUserId: params.actorUserId,
          responsibleUserName: params.actorName,
          responsibleRole: params.actorRole,
          locationLabel: acceptingNgo?.address || 'NGO Center',
          notes: params.notes || `Delivered by ${assignment.provider_name}`,
        });
      } catch {
        // Non-blocking
      }

      if (acceptingNgo?.user_id) {
        db.createNotification({
          user_id: acceptingNgo.user_id,
          title: 'Backup Delivery Arrived — Confirm Receipt',
          message: `${assignment.provider_name} delivered ${donation.quantity_kg} kg "${donation.food_name}". Please confirm food receipt.`,
          type: 'status_update',
          link_url: '/ngo/dashboard',
        });
      }
      if (donorProf?.user_id) {
        db.createNotification({
          user_id: donorProf.user_id,
          title: 'Food Delivered to NGO!',
          message: `Your donation "${donation.food_name}" arrived at ${acceptingNgo?.ngo_name || 'the NGO'}.`,
          type: 'status_update',
          link_url: '/donor/dashboard',
        });
      }
    }

    if (params.nextStatus === 'failed') {
      releaseAssignedVehicle(updated);
      // Re-open donation status to 'accepted' so admin or NGO can immediately reassign!
      db.updateDonation(donation.id, {
        status: 'accepted',
        backup_assignment_id: undefined,
      });

      if (acceptingNgo?.user_id) {
        db.createNotification({
          user_id: acceptingNgo.user_id,
          title: 'Backup Delivery Failed — Reassignment Required',
          message: `Delivery of "${donation.food_name}" by ${assignment.provider_name} failed (${params.failureReason || 'unspecified issue'}).`,
          type: 'alert',
          link_url: '/ngo/dashboard',
        });
      }

      this.notifyAdmins(
        'Delivery Failure Alert — Intervention Required',
        `Backup delivery for "${donation.food_name}" by ${assignment.provider_name} failed: ${params.failureReason || 'No reason provided'}.`,
        `delivery-failed:${assignment.id}`
      );
    }

    return updated;
  },

  async adminReassignDelivery(params: {
    donationId: string;
    method: 'ngo_vehicle' | 'partner_ngo' | 'delivery_partner' | 'reopen_volunteer_search';
    providerId?: string;
    vehicleId?: string;
    adminUserId: string;
    adminName: string;
    notes?: string;
  }) {
    const donation = db.getDonationById(params.donationId);
    if (!donation) throw new Error('NOT_FOUND:Donation not found');
    if (this.enforceNotExpiredOrCancel(donation)) {
      throw new Error('BAD_REQUEST:Cannot reassign an expired donation.');
    }
    if (!donation.accepted_by_ngo_id) {
      throw new Error('BAD_REQUEST:Donation has not been accepted by an NGO.');
    }

    const acceptingNgo = db.getNGOProfileById(donation.accepted_by_ngo_id)!;

    // Release any existing assignment
    const prevAssign = db.getActiveBackupAssignmentForDonation(donation.id);
    if (prevAssign) {
      db.updateBackupDeliveryAssignment(prevAssign.id, {
        status: 'cancelled',
        failure_reason: 'Reassigned manually by Admin',
      });
      releaseAssignedVehicle(prevAssign);
    }

    if (params.method === 'reopen_volunteer_search') {
      db.updateDonation(donation.id, {
        status: 'accepted',
        assigned_volunteer_id: undefined,
        assigned_volunteer_name: undefined,
        backup_assignment_id: undefined,
      });
      this.recordDeliveryStatus({
        donationId: donation.id,
        status: 'Searching for Volunteer',
        updatedByUserId: params.adminUserId,
        updatedByName: params.adminName,
        updatedByRole: 'admin',
        notes: params.notes || 'Admin reopened volunteer dispatch search.',
      });
      db.addAdminLog({
        admin_id: params.adminUserId,
        admin_name: params.adminName,
        action: 'REASSIGN_BACKUP_DELIVERY',
        entity_type: 'donation',
        entity_id: donation.id,
        details: `Reopened volunteer search for donation "${donation.food_name}".`,
      });
      return { reassigned: 'volunteer_search', donation: db.getDonationById(donation.id) };
    }

    if (params.method === 'ngo_vehicle') {
      if (!params.vehicleId) throw new Error('BAD_REQUEST:vehicleId required');
      const assignment = await this.assignNGOVehicle({
        donationId: donation.id,
        vehicleId: params.vehicleId,
        actorUserId: params.adminUserId,
        actorName: params.adminName,
        actorRole: 'admin',
        confirmed: true,
        notes: params.notes || 'Assigned manually by Admin',
      });
      db.addAdminLog({
        admin_id: params.adminUserId,
        admin_name: params.adminName,
        action: 'ADMIN_ASSIGN_NGO_VEHICLE',
        entity_type: 'backup_assignment',
        entity_id: assignment.id,
        details: `Admin manually assigned NGO vehicle ${assignment.vehicle_registration} for "${donation.food_name}".`,
      });
      return { reassigned: 'ngo_vehicle', assignment };
    }

    // For partner_ngo / delivery_partner manual intervention: send priority request or verify direct assignment
    if (!params.providerId) throw new Error('BAD_REQUEST:providerId required');

    if (params.method === 'partner_ngo') {
      const pNgo = db.getNGOProfileById(params.providerId);
      if (!pNgo || pNgo.verification_status !== 'verified') {
        throw new Error('FORBIDDEN:Partner NGO must be verified.');
      }
      const veh = params.vehicleId
        ? db.getNGOVehicleById(params.vehicleId)
        : db.getNGOVehicles(pNgo.id).find(v => v.availability_status === 'available' && !v.assigned_donation_id && v.capacity_kg >= donation.quantity_kg);
      if (!veh || veh.availability_status !== 'available' || veh.assigned_donation_id) {
        throw new Error('CONFLICT:No available vehicle found on this partner NGO.');
      }
      const reqItem = await this.sendBackupRequest({
        donationId: donation.id,
        optionType: 'partner_ngo',
        targetProviderId: pNgo.id,
        targetVehicleId: veh.id,
        actorUserId: params.adminUserId,
        actorName: params.adminName,
        actorRole: 'admin',
        notes: params.notes || 'Admin intervention transportation request',
      });
      db.addAdminLog({
        admin_id: params.adminUserId,
        admin_name: params.adminName,
        action: 'ADMIN_REQUEST_PARTNER_NGO',
        entity_type: 'backup_request',
        entity_id: reqItem.id,
        details: `Admin dispatched partner NGO request to ${pNgo.ngo_name} for "${donation.food_name}".`,
      });
      return { reassigned: 'partner_ngo_request', request: reqItem };
    }

    // delivery_partner manual request
    const partner = db.getDeliveryPartnerById(params.providerId);
    if (!partner || partner.verification_status !== 'verified') {
      throw new Error('FORBIDDEN:Cannot assign or request unverified or suspended delivery partner.');
    }
    const pVeh = params.vehicleId
      ? db.getPartnerVehicleById(params.vehicleId)
      : db.getPartnerVehicles(partner.id).find(v => v.availability_status === 'available' && !v.assigned_donation_id && v.capacity_kg >= donation.quantity_kg);
    if (!pVeh || pVeh.availability_status !== 'available' || pVeh.assigned_donation_id) {
      throw new Error('CONFLICT:No available vehicle found on this delivery partner.');
    }

    const dpReq = await this.sendBackupRequest({
      donationId: donation.id,
      optionType: 'delivery_partner',
      targetProviderId: partner.id,
      targetVehicleId: pVeh.id,
      actorUserId: params.adminUserId,
      actorName: params.adminName,
      actorRole: 'admin',
      notes: params.notes || 'Admin intervention delivery partner request',
    });

    db.addAdminLog({
      admin_id: params.adminUserId,
      admin_name: params.adminName,
      action: 'ADMIN_REQUEST_DELIVERY_PARTNER',
      entity_type: 'backup_request',
      entity_id: dpReq.id,
      details: `Admin dispatched delivery partner request to ${partner.organization_name} for "${donation.food_name}".`,
    });

    return { reassigned: 'delivery_partner_request', request: dpReq };
  },

  getAdminMonitoringOverview() {
    const config = db.getBackupConfig();
    const donations = db.getDonations();
    for (const d of donations) {
      this.enforceNotExpiredOrCancel(d);
    }

    const refreshedDonations = db.getDonations();
    const requests = db.getBackupDeliveryRequests();
    const assignments = db.getBackupDeliveryAssignments();
    const ngoVehicles = db.getNGOVehicles();
    const partners = db.getDeliveryPartners();
    const partnerVehicles = db.getPartnerVehicles();
    const tasks = db.getVolunteerTasks();

    const unassignedDonations = refreshedDonations.filter(d => {
      if (d.status !== 'accepted') return false;
      const hasAssignedTask = tasks.some(
        t => t.donation_id === d.id && ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery', 'delivered'].includes(t.status)
      );
      const hasActiveBackup = assignments.some(
        a => a.donation_id === d.id && !['cancelled', 'failed'].includes(a.status)
      );
      return !hasAssignedTask && !hasActiveBackup;
    });

    // Build dynamic alerts
    const alerts: any[] = [];
    const nowMs = Date.now();
    for (const d of unassignedDonations) {
      const ev = ExpiryService.evaluateDonation(d, nowMs);
      const nearby = RoutingService.findNearbyVolunteers(d.pickup_latitude, d.pickup_longitude, config.primary_volunteer_radius_km);
      const dReqs = requests.filter(r => r.donation_id === d.id);
      const pendingOld = dReqs.some(
        r => r.status === 'pending' && nowMs - Date.parse(r.created_at) >= config.volunteer_wait_timeout_mins * 60000
      );
      const allRejected = dReqs.length > 0 && dReqs.every(r => r.status === 'rejected');

      if (nearby.length === 0) {
        alerts.push({
          type: 'no_volunteer',
          severity: 'warning',
          donation_id: d.id,
          food_name: d.food_name,
          ngo_name: d.accepted_ngo_name,
          message: `No nearby volunteer available for "${d.food_name}" (${d.pickup_address}).`,
        });
      }
      if (allRejected) {
        alerts.push({
          type: 'all_rejected',
          severity: 'critical',
          donation_id: d.id,
          food_name: d.food_name,
          ngo_name: d.accepted_ngo_name,
          message: `All backup delivery options declined "${d.food_name}".`,
        });
      }
      if (pendingOld) {
        alerts.push({
          type: 'pending_timeout',
          severity: 'warning',
          donation_id: d.id,
          food_name: d.food_name,
          ngo_name: d.accepted_ngo_name,
          message: `Pending backup request exceeded ${config.volunteer_wait_timeout_mins} min threshold.`,
        });
      }
      if (ev.urgency_level === 'urgent') {
        alerts.push({
          type: 'approaching_expiry',
          severity: 'critical',
          donation_id: d.id,
          food_name: d.food_name,
          ngo_name: d.accepted_ngo_name,
          message: `Approaching expiry in ~${ev.remaining_minutes} mins without confirmed transport.`,
        });
      }
    }

    for (const failedAssign of assignments.filter(a => a.status === 'failed')) {
      const don = refreshedDonations.find(d => d.id === failedAssign.donation_id);
      if (don && don.status === 'accepted') {
        alerts.push({
          type: 'delivery_failed',
          severity: 'critical',
          donation_id: failedAssign.donation_id,
          assignment_id: failedAssign.id,
          food_name: don.food_name,
          ngo_name: don.accepted_ngo_name,
          message: `Delivery failed (${failedAssign.provider_name}): ${failedAssign.failure_reason || 'Needs reassignment'}.`,
        });
      }
    }

    return {
      stats: {
        total_backup_requests: requests.length,
        pending_requests: requests.filter(r => r.status === 'pending').length,
        accepted_requests: requests.filter(r => r.status === 'accepted').length,
        completed_deliveries: assignments.filter(a => ['delivered', 'confirmed'].includes(a.status)).length,
        failed_deliveries: assignments.filter(a => a.status === 'failed').length,
        unassigned_donations: unassignedDonations.length,
      },
      config,
      alerts,
      unassigned_donations: unassignedDonations.map(d => ExpiryService.hydrateDonation(d)),
      ngo_vehicles: ngoVehicles.map(v => ({
        ...v,
        ngo_name: db.getNGOProfileById(v.ngo_id)?.ngo_name || 'NGO',
      })),
      delivery_partners: partners.map(p => ({
        ...p,
        vehicles: partnerVehicles.filter(pv => pv.partner_id === p.id),
      })),
      recent_requests: requests.slice(0, 50),
      assignments: assignments.map(a => {
        const don = refreshedDonations.find(d => d.id === a.donation_id);
        const ngo = db.getNGOProfileById(a.accepting_ngo_id);
        return {
          ...a,
          food_name: don?.food_name,
          quantity_kg: don?.quantity_kg,
          pickup_address: don?.pickup_address,
          pickup_latitude: don?.pickup_latitude,
          pickup_longitude: don?.pickup_longitude,
          delivery_address: ngo?.address,
          delivery_latitude: ngo?.latitude,
          delivery_longitude: ngo?.longitude,
          accepting_ngo_name: ngo?.ngo_name,
        };
      }),
    };
  },
};
