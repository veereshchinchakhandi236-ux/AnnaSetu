import { Response } from 'express';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { RoutingService } from '../services/routingService.js';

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

      // Available unassigned tasks (status: 'pending')
      const pendingTasks = db
        .getVolunteerTasks()
        .filter(t => t.status === 'pending')
        .map(t => {
          const distToPickup = db.calculateDistance(volLat, volLon, t.pickup_latitude, t.pickup_longitude);
          return {
            ...t,
            distance_from_volunteer_km: distToPickup,
          };
        })
        .sort((a, b) => a.distance_from_volunteer_km - b.distance_from_volunteer_km);

      // Completed tasks for this volunteer
      const completedTasks = db
        .getVolunteerTasks()
        .filter(t => t.volunteer_id === volId && t.status === 'delivered');

      res.json({
        profile: req.volunteerProfile,
        stats: {
          total_deliveries: req.volunteerProfile.total_deliveries_completed,
          rating: req.volunteerProfile.rating,
          availability_status: req.volunteerProfile.availability_status,
          vehicle_type: req.volunteerProfile.vehicle_type,
          available_tasks_count: pendingTasks.length,
        },
        active_task: activeTask ? { ...activeTask, route: activeTaskRoute } : null,
        available_tasks: pendingTasks.slice(0, 10),
        completed_tasks: completedTasks.slice(0, 10),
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

      if (task.status !== 'pending') {
        res.status(400).json({ error: 'Task has already been claimed by another volunteer.' });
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

      const updatedTask = db.updateVolunteerTask(taskId, {
        status,
        notes: notes || task.notes,
      });

      // If collected food (picked_up)
      if (status === 'picked_up') {
        const donation = db.getDonationById(task.donation_id);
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
      }

      // If arrived and completed delivery
      if (status === 'delivered') {
        const donation = db.getDonationById(task.donation_id);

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

        // Set volunteer back to available & increment delivery count
        db.updateVolunteerProfile(req.volunteerProfile.id, {
          availability_status: 'available',
          total_deliveries_completed: (req.volunteerProfile.total_deliveries_completed || 0) + 1,
        });

        // Notify NGO coordinator
        const ngo = db.getNGOProfileById(task.ngo_id);
        if (ngo) {
          db.createNotification({
            user_id: ngo.user_id,
            title: 'Volunteer Arrived with Food Delivery!',
            message: `${req.volunteerProfile.full_name} has arrived with ${task.quantity_kg} kg of ${task.food_name}. Please confirm receipt.`,
            type: 'status_update',
            link_url: '/ngo/dashboard',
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
