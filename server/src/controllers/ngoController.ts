import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { RoutingService } from '../services/routingService.js';

export const ngoController = {
  // NGO Dashboard Overview
  async getNGODashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'NGO profile required.' });
        return;
      }

      const ngoId = req.ngoProfile.id;

      // Incoming pending requests
      const incomingRequests = db
        .getDonationRequests()
        .filter(r => r.ngo_id === ngoId && r.status === 'pending');

      // Hydrate incoming requests with donation info
      const hydratedRequests = incomingRequests.map(reqItem => {
        const donation = db.getDonationById(reqItem.donation_id);
        const donor = donation ? db.getDonorProfileById(donation.donor_id) : null;
        return {
          ...reqItem,
          donation,
          donor,
        };
      });

      // Active incoming deliveries/tasks for this NGO
      const activeTasks = db
        .getVolunteerTasks()
        .filter(t => t.ngo_id === ngoId && ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery', 'delivered'].includes(t.status));

      // Received history
      const deliveryRecords = db.getDeliveryRecords().filter(r => r.ngo_id === ngoId);

      // Nearby available donations in Karnataka / Bagalkote
      const availableDonations = db
        .getDonations()
        .filter(d => d.status === 'available')
        .map(d => ({
          ...d,
          distance_km: db.calculateDistance(
            req.ngoProfile.latitude,
            req.ngoProfile.longitude,
            d.pickup_latitude,
            d.pickup_longitude
          ),
        }))
        .sort((a, b) => a.distance_km - b.distance_km);

      res.json({
        profile: req.ngoProfile,
        stats: {
          total_food_received_kg: req.ngoProfile.total_food_received_kg,
          total_meals_distributed: req.ngoProfile.total_meals_distributed,
          storage_capacity_kg: req.ngoProfile.storage_capacity_kg,
          available_capacity_kg: req.ngoProfile.available_capacity_kg,
          pending_requests_count: incomingRequests.length,
          active_deliveries_count: activeTasks.length,
        },
        incoming_requests: hydratedRequests,
        active_tasks: activeTasks,
        delivery_history: deliveryRecords,
        nearby_available_donations: availableDonations.slice(0, 8),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Accept a donation request
  async acceptDonation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.ngoProfile) {
        res.status(403).json({ error: 'Only verified NGOs can accept donations.' });
        return;
      }

      const { requestId, donationId } = req.body;

      let donation = db.getDonationById(donationId);
      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      if (donation.status !== 'available' && donation.status !== 'matched') {
        res.status(400).json({ error: `Donation is already ${donation.status}.` });
        return;
      }

      // Check capacity
      if (req.ngoProfile.available_capacity_kg < donation.quantity_kg) {
        res.status(400).json({
          error: `Insufficient storage capacity. You have ${req.ngoProfile.available_capacity_kg} kg available, but donation is ${donation.quantity_kg} kg.`,
        });
        return;
      }

      // Update donation status
      donation = db.updateDonation(donation.id, {
        status: 'accepted',
        accepted_by_ngo_id: req.ngoProfile.id,
        accepted_ngo_name: req.ngoProfile.ngo_name,
      });

      // Update request status if id provided
      if (requestId) {
        db.updateDonationRequest(requestId, {
          status: 'accepted',
          responded_at: new Date().toISOString(),
        });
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

      // Notify nearby available volunteers
      const nearbyVolunteers = RoutingService.findNearbyVolunteers(
        donation!.pickup_latitude,
        donation!.pickup_longitude,
        30
      );

      for (const item of nearbyVolunteers.slice(0, 5)) {
        db.createNotification({
          user_id: item.volunteer.user_id,
          title: 'New Food Pickup Opportunity!',
          message: `${donation!.quantity_kg} kg of ${donation!.food_name} ready for pickup in ${donation!.pickup_address}. Distance: ${item.distance_km} km.`,
          type: 'task_assigned',
          link_url: '/volunteer/dashboard',
        });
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
      const { requestId, reason } = req.body;
      const request = db.getDonationRequests().find(r => r.id === requestId);
      if (!request) {
        res.status(404).json({ error: 'Donation request not found' });
        return;
      }

      db.updateDonationRequest(requestId, {
        status: 'rejected',
        responded_at: new Date().toISOString(),
      });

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

      const task = db.getVolunteerTaskById(taskId);
      if (!task) {
        res.status(404).json({ error: 'Volunteer task not found' });
        return;
      }

      const donation = db.getDonationById(donationId || task.donation_id);
      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      // Update task status to delivered/completed
      db.updateVolunteerTask(task.id, {
        status: 'delivered',
        notes: notes || task.notes,
      });

      // Update donation status to completed
      db.updateDonation(donation.id, {
        status: 'completed',
      });

      // Update NGO stats
      const receivedKg = donation.quantity_kg;
      const meals = donation.meals_count;
      db.updateNGOProfile(req.ngoProfile.id, {
        total_food_received_kg: (req.ngoProfile.total_food_received_kg || 0) + receivedKg,
        total_meals_distributed: (req.ngoProfile.total_meals_distributed || 0) + meals,
      });

      // Create delivery record
      db.createDeliveryRecord({
        task_id: task.id,
        donation_id: donation.id,
        volunteer_id: task.volunteer_id || '',
        ngo_id: req.ngoProfile.id,
        delivery_time: new Date().toISOString(),
        recipient_signature_or_code: verificationCode || task.verification_code,
        meals_distributed_count: meals,
        notes: notes || 'Food delivered and distributed successfully in good condition.',
        rating: 5.0,
      });

      // Update volunteer deliveries count
      if (task.volunteer_id) {
        const vol = db.getVolunteerProfileById(task.volunteer_id);
        if (vol) {
          db.updateVolunteerProfile(vol.id, {
            total_deliveries_completed: (vol.total_deliveries_completed || 0) + 1,
            availability_status: 'available',
          });

          db.createNotification({
            user_id: vol.user_id,
            title: 'Delivery Confirmed! Excellent Work!',
            message: `NGO confirmed delivery of ${donation.food_name}. ${meals} meals delivered!`,
            type: 'status_update',
            link_url: '/volunteer/dashboard',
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

        // Send donor in-app notification
        if (donorProf?.user_id) {
          db.createNotification({
            user_id: donorProf.user_id,
            title: 'Congratulations! Your FoodRescue Digital Impact Certificate is ready.',
            message: `Certificate ${certNumber} has been issued for your donation of ${donation.food_name} (${donation.quantity_kg} kg).`,
            type: 'status_update',
            link_url: '/donor/dashboard?tab=certificates',
          });
        }
      }

      res.json({
        message: 'Food delivery confirmed and completed successfully!',
        task,
        donation,
        certificate,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
