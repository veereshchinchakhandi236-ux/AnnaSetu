import { Response } from 'express';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { RoutingService } from '../services/routingService.js';
import { ExpiryService } from '../services/expiryService.js';
import { QRTrackingService } from '../services/qrTrackingService.js';
import { BackupDeliveryService } from '../services/backupDeliveryService.js';

const VEHICLE_CAPACITY_KG: Record<string, number> = {
  walking: 8,
  bike: 22,
  scooter: 32,
  car: 100,
  van: 400,
};

const VALID_TRANSITIONS: Record<string, string[]> = {
  accepted: ['heading_to_pickup'],
  heading_to_pickup: ['picked_up'],
  picked_up: ['heading_to_delivery'],
  heading_to_delivery: ['delivered'],
};

export const volunteerController = {
  // Volunteer Dashboard
  async getVolunteerDashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.volunteerProfile) {
        res.status(403).json({ error: 'Volunteer profile required.' });
        return;
      }

      const volId = req.volunteerProfile.id;
      const volLat = req.volunteerProfile.current_latitude;
      const volLon = req.volunteerProfile.current_longitude;

      // Currently active task
      const activeTask = db
        .getVolunteerTasks()
        .find(
          t =>
            t.volunteer_id === volId &&
            ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery'].includes(t.status)
        );

      let activeTaskRoute = null;
      if (activeTask) {
        activeTaskRoute = await RoutingService.calculateRoute(
          activeTask.pickup_latitude,
          activeTask.pickup_longitude,
          activeTask.delivery_latitude,
          activeTask.delivery_longitude
        );
      }

      // Available unassigned tasks (status: 'pending') with smart dispatch suitability
      const vehicleMaxKg = VEHICLE_CAPACITY_KG[req.volunteerProfile.vehicle_type] || 25;
      const volCity = (req.volunteerProfile.city || '').toLowerCase();

      const pendingTasks = db
        .getVolunteerTasks()
        .filter(t => t.status === 'pending')
        .map(t => {
          const distToPickup = db.calculateDistance(volLat, volLon, t.pickup_latitude, t.pickup_longitude);
          const donation = db.getDonationById(t.donation_id);
          const evalUrgency = donation ? ExpiryService.evaluateDonation(donation) : null;
          const batchKg = t.quantity_kg || 15;
          const vehicleFit = batchKg <= vehicleMaxKg;
          const areaMatch =
            Boolean(volCity) &&
            ((t.pickup_address || '').toLowerCase().includes(volCity) ||
              (t.delivery_address || '').toLowerCase().includes(volCity));

          // Smart recommendation score (0-100)
          let dispatchScore = 40;
          if (distToPickup <= 3) dispatchScore += 30;
          else if (distToPickup <= 8) dispatchScore += 22;
          else if (distToPickup <= 20) dispatchScore += 12;
          if (vehicleFit) dispatchScore += 15;
          else dispatchScore -= 15;
          if (areaMatch) dispatchScore += 10;
          if (evalUrgency?.urgency_level === 'urgent') dispatchScore += 5;
          if (req.volunteerProfile.availability_status !== 'available') dispatchScore -= 20;

          return {
            ...t,
            distance_from_volunteer_km: distToPickup,
            vehicle_fit: vehicleFit,
            area_match: areaMatch,
            urgency_level: evalUrgency?.urgency_level || 'normal',
            remaining_minutes: evalUrgency?.remaining_minutes,
            suitability_score: Math.min(100, Math.max(0, Math.round(dispatchScore))),
          };
        })
        .sort((a, b) => b.suitability_score - a.suitability_score || a.distance_from_volunteer_km - b.distance_from_volunteer_km);

      // Completed tasks for this volunteer
      const completedTasks = db
        .getVolunteerTasks()
        .filter(t => t.volunteer_id === volId && t.status === 'delivered');

      const deliveryCount = completedTasks.length;
      const totalKgMoved = completedTasks.reduce((s, t) => s + (t.quantity_kg || 0), 0);
      const achievements = [
        {
          id: 'first_rescue',
          title: 'First Rescue Completed',
          description: 'Completed your very first verified food delivery',
          unlocked: deliveryCount >= 1,
          progress: `${Math.min(deliveryCount, 1)}/1`,
        },
        {
          id: 'ten_deliveries',
          title: '10 Deliveries Milestone',
          description: 'Delivered 10 verified food rescue batches',
          unlocked: deliveryCount >= 10,
          progress: `${Math.min(deliveryCount, 10)}/10`,
        },
        {
          id: 'fifty_deliveries',
          title: '50 Deliveries Champion',
          description: 'Delivered 50 verified food rescue batches',
          unlocked: deliveryCount >= 50,
          progress: `${Math.min(deliveryCount, 50)}/50`,
        },
        {
          id: 'district_guardian',
          title: `${req.volunteerProfile.district || 'Bagalkote'} District Contributor`,
          description: `Moved ${Math.round(totalKgMoved)} kg across ${req.volunteerProfile.district || 'Bagalkote'}`,
          unlocked: totalKgMoved >= 25,
          progress: `${Math.round(totalKgMoved)} kg`,
        },
      ];

      res.json({
        profile: req.volunteerProfile,
        stats: {
          total_deliveries: req.volunteerProfile.total_deliveries_completed,
          verified_completed_tasks: deliveryCount,
          total_kg_transported: Math.round(totalKgMoved),
          rating: req.volunteerProfile.rating,
          availability_status: req.volunteerProfile.availability_status,
          vehicle_type: req.volunteerProfile.vehicle_type,
          available_tasks_count: pendingTasks.length,
        },
        active_task: activeTask ? { ...activeTask, route: activeTaskRoute } : null,
        available_tasks: pendingTasks.slice(0, 10),
        completed_tasks: completedTasks.slice(0, 10),
        achievements,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Accept a task
  async acceptTask(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.volunteerProfile) {
        res.status(403).json({ error: 'Volunteer profile required.' });
        return;
      }

      const { taskId } = req.body;
      const task = db.getVolunteerTaskById(taskId);

      if (!task) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      if (task.status !== 'pending' || task.volunteer_id) {
        res.status(400).json({ error: 'Task has already been claimed by another volunteer.' });
        return;
      }

      const targetDonation = db.getDonationById(task.donation_id);
      if (targetDonation && ExpiryService.isDonationExpired(targetDonation)) {
        if (targetDonation) {
          BackupDeliveryService.enforceNotExpiredOrCancel(targetDonation);
        }
        res.status(400).json({ error: 'Cannot accept a task whose donation deadline has expired.' });
        return;
      }

      if (db.getActiveBackupAssignmentForDonation(task.donation_id)) {
        res.status(409).json({ error: 'This donation has already been confirmed with a backup delivery vehicle or partner.' });
        return;
      }

      // Check if volunteer already has an ongoing active task
      const ongoing = db
        .getVolunteerTasks()
        .find(
          t =>
            t.volunteer_id === req.volunteerProfile.id &&
            ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery'].includes(t.status)
        );

      if (ongoing) {
        res.status(400).json({
          error: 'You already have an active rescue task in progress. Complete it first before accepting a new one.',
        });
        return;
      }

      // Calculate route
      const route = await RoutingService.calculateRoute(
        task.pickup_latitude,
        task.pickup_longitude,
        task.delivery_latitude,
        task.delivery_longitude
      );

      // Assign task
      const updatedTask = db.updateVolunteerTask(taskId, {
        volunteer_id: req.volunteerProfile.id,
        volunteer_name: req.volunteerProfile.full_name,
        status: 'accepted',
        route_distance_km: route.distance_km,
        estimated_duration_mins: route.duration_mins,
      });

      // Update volunteer availability to busy
      db.updateVolunteerProfile(req.volunteerProfile.id, {
        availability_status: 'busy',
      });

      // Update donation status
      db.updateDonation(task.donation_id, {
        status: 'in_transit',
        assigned_volunteer_id: req.volunteerProfile.id,
        assigned_volunteer_name: req.volunteerProfile.full_name,
      });

      BackupDeliveryService.recordDeliveryStatus({
        donationId: task.donation_id,
        status: 'Delivery Assigned',
        updatedByUserId: req.user!.id,
        updatedByName: req.volunteerProfile.full_name,
        updatedByRole: 'volunteer',
        assignmentMethod: 'nearby_volunteer',
        notes: `Volunteer ${req.volunteerProfile.full_name} (${req.volunteerProfile.vehicle_type}) accepted pickup task.`,
      });

      for (const reqItem of db.getBackupDeliveryRequests(task.donation_id).filter(r => r.status === 'pending')) {
        db.updateBackupDeliveryRequest(reqItem.id, {
          status: 'cancelled',
          response_reason: 'A volunteer accepted the pickup task.',
          responded_at: new Date().toISOString(),
        });
      }

      try {
        QRTrackingService.recordLifecycleEvent({
          donationId: task.donation_id,
          eventType: 'VOLUNTEER_ASSIGNED',
          trackingStatus: 'accepted',
          responsibleUserId: req.user!.id,
          responsibleUserName: req.volunteerProfile.full_name,
          responsibleRole: 'volunteer',
          notes: `Volunteer ${req.volunteerProfile.full_name} (${req.volunteerProfile.vehicle_type}) assigned to pickup task`,
        });
      } catch {
        // Non-blocking
      }

      // Notify Donor & NGO
      const donation = db.getDonationById(task.donation_id);
      if (donation) {
        const donorUser = db.getUsers().find(u => {
          const p = db.getDonorProfileByUserId(u.id);
          return p && p.id === donation.donor_id;
        });

        if (donorUser) {
          db.createNotification({
            user_id: donorUser.id,
            title: 'Volunteer Assigned to Pickup!',
            message: `${req.volunteerProfile.full_name} (${req.volunteerProfile.vehicle_type}) has accepted your food donation and is heading over.`,
            type: 'status_update',
            link_url: '/donor/dashboard',
          });
        }
      }

      res.json({
        message: 'Task accepted successfully! You can now start navigating to the pickup location.',
        task: updatedTask,
        route,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Update task status (Step-by-step pipeline)
  async updateTaskStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.volunteerProfile) {
        res.status(403).json({ error: 'Volunteer profile required.' });
        return;
      }

      const { taskId, status, notes, proof_image_url } = req.body;
      const task = db.getVolunteerTaskById(taskId);

      if (!task) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      if (task.volunteer_id !== req.volunteerProfile.id) {
        res.status(403).json({ error: 'Unauthorized. You are not assigned to this task.' });
        return;
      }

      const allowedNext = VALID_TRANSITIONS[task.status] || [];
      if (!allowedNext.includes(status)) {
        res.status(400).json({
          error: `Invalid transition from '${task.status}' to '${status}'. Allowed next step: ${allowedNext.join(', ') || 'none'}.`,
        });
        return;
      }

      const updatedTask = db.updateVolunteerTask(taskId, {
        status,
        notes: notes || task.notes,
      });

      const donation = db.getDonationById(task.donation_id);
      const donorProf = donation ? db.getDonorProfileById(donation.donor_id) : undefined;
      const ngo = db.getNGOProfileById(task.ngo_id);

      if (status === 'heading_to_pickup') {
        BackupDeliveryService.recordDeliveryStatus({
          donationId: task.donation_id,
          status: 'Pickup Started',
          updatedByUserId: req.user!.id,
          updatedByName: req.volunteerProfile.full_name,
          updatedByRole: 'volunteer',
          assignmentMethod: 'nearby_volunteer',
          notes: `${req.volunteerProfile.full_name} started heading to pickup.`,
        });
        if (donorProf?.user_id) {
          db.createNotification({
            user_id: donorProf.user_id,
            title: 'Volunteer Started Pickup Navigation',
            message: `${req.volunteerProfile.full_name} is on the way to collect "${task.food_name}".`,
            type: 'status_update',
            link_url: '/donor/dashboard',
            dedupe_key: `pickup-started:${task.id}`,
          });
        }
      }

      // If collected food (picked_up)
      if (status === 'picked_up') {
        db.createPickupRecord({
          task_id: task.id,
          donation_id: task.donation_id,
          volunteer_id: req.volunteerProfile.id,
          donor_id: donation?.donor_id || '',
          pickup_time: new Date().toISOString(),
          food_condition_verified: true,
          quantity_collected_kg: task.quantity_kg || 20,
          donor_signature_or_code: task.verification_code,
          notes: notes || 'Food collected in fresh condition from donor.',
        });

        db.updateDonation(task.donation_id, {
          status: 'in_transit',
        });

        BackupDeliveryService.recordDeliveryStatus({
          donationId: task.donation_id,
          status: 'Food Collected',
          updatedByUserId: req.user!.id,
          updatedByName: req.volunteerProfile.full_name,
          updatedByRole: 'volunteer',
          assignmentMethod: 'nearby_volunteer',
          notes: notes || 'Food collected in fresh condition from donor.',
        });

        try {
          QRTrackingService.recordLifecycleEvent({
            donationId: task.donation_id,
            eventType: 'FOOD_PICKED_UP',
            trackingStatus: 'in_transit',
            responsibleUserId: req.user!.id,
            responsibleUserName: req.volunteerProfile.full_name,
            responsibleRole: 'volunteer',
            locationLabel: task.pickup_address,
            notes: notes || 'Food collected in fresh condition from donor.',
          });
        } catch {
          // Non-blocking
        }

        if (donorProf?.user_id) {
          db.createNotification({
            user_id: donorProf.user_id,
            title: 'Food Picked Up by Volunteer',
            message: `${req.volunteerProfile.full_name} collected "${task.food_name}" and verified condition.`,
            type: 'status_update',
            link_url: '/donor/dashboard',
            dedupe_key: `picked-up-donor:${task.id}`,
          });
        }
        if (ngo?.user_id) {
          db.createNotification({
            user_id: ngo.user_id,
            title: 'Food Picked Up from Donor',
            message: `${req.volunteerProfile.full_name} picked up ${task.quantity_kg} kg of "${task.food_name}".`,
            type: 'status_update',
            link_url: '/ngo/dashboard',
            dedupe_key: `picked-up-ngo:${task.id}`,
          });
        }
      }

      if (status === 'heading_to_delivery') {
        BackupDeliveryService.recordDeliveryStatus({
          donationId: task.donation_id,
          status: 'In Transit',
          updatedByUserId: req.user!.id,
          updatedByName: req.volunteerProfile.full_name,
          updatedByRole: 'volunteer',
          assignmentMethod: 'nearby_volunteer',
          notes: notes || 'Volunteer is in transit to NGO destination.',
        });
      }

      if (status === 'heading_to_delivery' && ngo?.user_id) {
        db.createNotification({
          user_id: ngo.user_id,
          title: 'Delivery In Progress to Your NGO',
          message: `${req.volunteerProfile.full_name} is heading to your NGO center with ${task.quantity_kg} kg of "${task.food_name}".`,
          type: 'status_update',
          link_url: '/ngo/dashboard',
          dedupe_key: `delivery-started:${task.id}`,
        });
      }

      // If arrived and completed delivery
      if (status === 'delivered') {
        const alreadyRecorded = Boolean(db.getDeliveryRecordByTaskId(task.id));

        db.createDeliveryRecord({
          task_id: task.id,
          donation_id: task.donation_id,
          volunteer_id: req.volunteerProfile.id,
          ngo_id: task.ngo_id,
          delivery_time: new Date().toISOString(),
          recipient_signature_or_code: task.verification_code,
          proof_image_url: proof_image_url || undefined,
          meals_distributed_count: task.meals_count || 50,
          notes: notes || 'Delivered to NGO center. Ready for redistribution.',
          rating: 5.0,
        });

        db.updateDonation(task.donation_id, {
          status: 'delivered',
        });

        BackupDeliveryService.recordDeliveryStatus({
          donationId: task.donation_id,
          status: 'Delivered',
          updatedByUserId: req.user!.id,
          updatedByName: req.volunteerProfile.full_name,
          updatedByRole: 'volunteer',
          assignmentMethod: 'nearby_volunteer',
          notes: notes || 'Food delivered to NGO center.',
        });

        try {
          QRTrackingService.recordLifecycleEvent({
            donationId: task.donation_id,
            eventType: 'FOOD_DELIVERED',
            trackingStatus: 'delivered',
            responsibleUserId: req.user!.id,
            responsibleUserName: req.volunteerProfile.full_name,
            responsibleRole: 'volunteer',
            locationLabel: task.delivery_address,
            notes: notes || 'Delivered to NGO center. Ready for human inspection.',
          });
        } catch {
          // Non-blocking
        }

        // Set volunteer back to available & increment delivery count only once
        db.updateVolunteerProfile(req.volunteerProfile.id, {
          availability_status: 'available',
          ...(!alreadyRecorded && {
            total_deliveries_completed: (req.volunteerProfile.total_deliveries_completed || 0) + 1,
          }),
        });

        // Notify NGO coordinator
        if (ngo) {
          db.createNotification({
            user_id: ngo.user_id,
            title: 'Volunteer Arrived with Food Delivery!',
            message: `${req.volunteerProfile.full_name} has arrived with ${task.quantity_kg} kg of ${task.food_name}. Please confirm receipt.`,
            type: 'status_update',
            link_url: '/ngo/dashboard',
            dedupe_key: `arrived-ngo:${task.id}`,
          });
        }
      }

      res.json({
        message: `Task status updated to ${status}.`,
        task: updatedTask,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Update volunteer coordinates & availability
  async updateLocation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.volunteerProfile) {
        res.status(403).json({ error: 'Volunteer profile required.' });
        return;
      }

      const { latitude, longitude, availability_status, city } = req.body;

      const updated = db.updateVolunteerProfile(req.volunteerProfile.id, {
        ...(latitude !== undefined && { current_latitude: parseFloat(latitude) }),
        ...(longitude !== undefined && { current_longitude: parseFloat(longitude) }),
        ...(availability_status && { availability_status }),
        ...(city && { city }),
      });

      res.json({
        message: 'Location and availability updated successfully.',
        profile: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
