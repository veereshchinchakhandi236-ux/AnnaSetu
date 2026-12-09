import { Response } from 'express';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { MatchingEngine } from '../services/matchingEngine.js';
import { ExpiryService } from '../services/expiryService.js';
import { QRTrackingService } from '../services/qrTrackingService.js';

export const donationController = {
  // Create donation
  async createDonation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.donorProfile) {
        res.status(403).json({ error: 'Only registered donors can post surplus food donations.' });
        return;
      }

      const {
        food_name,
        food_category,
        quantity_kg,
        meals_count,
        is_vegetarian,
        preparation_time,
        expiry_time,
        pickup_deadline,
        pickup_address,
        pickup_latitude,
        pickup_longitude,
        special_instructions,
        image_url,
        quality_assessment_id,
      } = req.body;

      if (!food_name || !food_category || !quantity_kg || !meals_count || !pickup_deadline) {
        res.status(400).json({
          error: 'Please provide food name, category, quantity (kg), meals count, and pickup deadline.',
        });
        return;
      }

      const qty = parseFloat(quantity_kg);
      const meals = parseInt(meals_count, 10);
      if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(meals) || meals <= 0) {
        res.status(400).json({ error: 'Quantity (kg) and meals count must be positive numbers.' });
        return;
      }

      const resolvedExpiry = expiry_time || new Date(Date.now() + 6 * 3600000).toISOString();
      if (Date.parse(resolvedExpiry) <= Date.now() || Date.parse(pickup_deadline) <= Date.now()) {
        res.status(400).json({
          error: 'Pickup deadline and expiry time must be in the future.',
        });
        return;
      }

      const parsedVeg =
        is_vegetarian === undefined
          ? true
          : typeof is_vegetarian === 'string'
          ? is_vegetarian.toLowerCase() !== 'false'
          : Boolean(is_vegetarian);

      const lat = pickup_latitude ? parseFloat(pickup_latitude) : req.donorProfile.latitude;
      const lon = pickup_longitude ? parseFloat(pickup_longitude) : req.donorProfile.longitude;
      const address = pickup_address || req.donorProfile.address;

      const newDonation = db.createDonation({
        donor_id: req.donorProfile.id,
        donor_name: req.donorProfile.organization_name,
        donor_phone: req.donorProfile.contact_phone,
        food_name: String(food_name).trim(),
        food_category,
        quantity_kg: qty,
        meals_count: meals,
        is_vegetarian: parsedVeg,
        preparation_time: preparation_time || new Date().toISOString(),
        expiry_time: resolvedExpiry,
        pickup_deadline: pickup_deadline,
        pickup_address: address,
        pickup_latitude: lat,
        pickup_longitude: lon,
        special_instructions: special_instructions || '',
        image_url: image_url || (req.file ? `/uploads/${req.file.filename}` : undefined),
        status: 'available',
        quality_assessment_id: quality_assessment_id || undefined,
      });

      // Link quality assessment if provided
      if (quality_assessment_id) {
        const assessment = db.getFoodAssessmentById(quality_assessment_id);
        if (assessment) {
          newDonation.quality_assessment = assessment;
          if (!newDonation.image_url && assessment.image_url) {
            newDonation.image_url = assessment.image_url;
          }
          db.linkAssessmentToDonation(quality_assessment_id, newDonation.id);
        }
      }

      // Update donor total donation count
      db.updateDonorProfile(req.donorProfile.id, {
        total_donations: (req.donorProfile.total_donations || 0) + 1,
        total_meals_donated: (req.donorProfile.total_meals_donated || 0) + newDonation.meals_count,
      });

      // Automatically find matching NGOs
      const matchResults = MatchingEngine.matchNGOs(newDonation);

      // Create pending request for the top eligible NGO (if any)
      if (matchResults.length > 0 && matchResults[0].is_eligible) {
        const topMatch = matchResults[0];
        db.createDonationRequest({
          donation_id: newDonation.id,
          ngo_id: topMatch.ngo.id,
          ngo_name: topMatch.ngo.ngo_name,
          requested_quantity_kg: newDonation.quantity_kg,
          match_score: topMatch.match_score,
          match_reasons: topMatch.reasons,
          status: 'pending',
        });

        // Notify NGO
        db.createNotification({
          user_id: topMatch.ngo.user_id,
          title: `Smart Food Match (${topMatch.match_score}%)!`,
          message: `${req.donorProfile.organization_name} posted ${newDonation.quantity_kg} kg of ${newDonation.food_name} near you.`,
          type: 'donation_matched',
          link_url: '/ngo/dashboard',
        });
      }

      // Automatically generate unique QR tracking record without blocking donation creation
      let qrTracking = null;
      try {
        qrTracking = QRTrackingService.ensureQRForDonation(newDonation.id, {
          userId: req.user!.id,
          userName: req.donorProfile.organization_name,
          role: 'donor',
        });

        if (matchResults.length > 0 && matchResults[0].is_eligible) {
          QRTrackingService.recordLifecycleEvent({
            donationId: newDonation.id,
            eventType: 'NGO_MATCHED',
            trackingStatus: 'matched',
            responsibleUserId: 'system',
            responsibleUserName: matchResults[0].ngo.ngo_name,
            responsibleRole: 'system',
            notes: `Matched with ${matchResults[0].ngo.ngo_name} (${matchResults[0].match_score}% match)`,
          });
        }
      } catch (qrErr) {
        console.warn('Non-blocking QR auto-generation warning:', qrErr);
      }

      res.status(201).json({
        message: 'Food donation posted successfully and smart matching initiated!',
        donation: ExpiryService.hydrateDonation(newDonation),
        matches: matchResults.slice(0, 5),
        qr_tracking: qrTracking,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Get all donations with filters
  async getDonations(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      ExpiryService.evaluateAndSweepDonations();
      const { status, category, urgency, search, available_only } = req.query;
      let donations = db.getDonations().map((d) => ExpiryService.hydrateDonation(d));

      if (available_only === 'true') {
        donations = donations.filter(d => d.status === 'available' && d.urgency_level !== 'expired');
      } else if (status) {
        donations = donations.filter(d => d.status === status);
      }

      if (category) {
        donations = donations.filter(d => d.food_category === category);
      }

      if (urgency) {
        donations = donations.filter(d => d.urgency_level === urgency);
      }

      if (search) {
        const q = String(search).toLowerCase();
        donations = donations.filter(
          d =>
            d.food_name.toLowerCase().includes(q) ||
            (d.donor_name && d.donor_name.toLowerCase().includes(q)) ||
            d.pickup_address.toLowerCase().includes(q)
        );
      }

      res.json({
        total: donations.length,
        donations,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Get single donation by id
  async getDonationById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      ExpiryService.evaluateAndSweepDonations();
      const { id } = req.params;
      const donation = db.getDonationById(id);
      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      const donor = db.getDonorProfileById(donation.donor_id);
      const requests = db.getDonationRequests().filter(r => r.donation_id === id);
      const task = db.getVolunteerTasks().find(t => t.donation_id === id);

      res.json({
        donation: ExpiryService.hydrateDonation(donation),
        donor,
        requests,
        task,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Get matching NGOs for a donation
  async getMatches(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      ExpiryService.evaluateAndSweepDonations();
      const { id } = req.params;
      const donation = db.getDonationById(id);
      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      if (
        req.user?.role !== 'admin' &&
        req.donorProfile?.id !== donation.donor_id
      ) {
        res.status(403).json({ error: 'Not authorized to inspect matches for this donation.' });
        return;
      }

      const maxDist = req.query.max_distance ? parseFloat(String(req.query.max_distance)) : 60;
      const matches = MatchingEngine.matchNGOs(donation, maxDist);

      res.json({
        donation: ExpiryService.hydrateDonation(donation),
        total_matches: matches.length,
        matches,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Send donation request to a specific NGO
  async sendRequestToNGO(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      ExpiryService.evaluateAndSweepDonations();
      const { id } = req.params;
      const { ngo_id } = req.body;

      const donation = db.getDonationById(id);
      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      if (req.user?.role !== 'admin' && req.donorProfile?.id !== donation.donor_id) {
        res.status(403).json({ error: 'Not authorized to dispatch requests for this donation.' });
        return;
      }

      if (ExpiryService.isDonationExpired(donation) || donation.status === 'expired' || donation.status === 'cancelled') {
        res.status(400).json({ error: 'Cannot dispatch requests for an expired or cancelled donation.' });
        return;
      }

      const ngo = db.getNGOProfileById(ngo_id);
      if (!ngo) {
        res.status(404).json({ error: 'NGO not found' });
        return;
      }

      if (ngo.verification_status !== 'verified') {
        res.status(400).json({ error: 'Only verified NGOs can receive donation requests.' });
        return;
      }

      // Check existing request
      const existing = db.getDonationRequests().find(r => r.donation_id === id && r.ngo_id === ngo_id);
      if (existing) {
        res.status(400).json({ error: 'A request has already been sent to this NGO.' });
        return;
      }

      const distance = db.calculateDistance(
        donation.pickup_latitude,
        donation.pickup_longitude,
        ngo.latitude,
        ngo.longitude
      );

      const newRequest = db.createDonationRequest({
        donation_id: id,
        ngo_id,
        ngo_name: ngo.ngo_name,
        requested_quantity_kg: donation.quantity_kg,
        match_score: 90,
        match_reasons: [
          `Direct donor request sent by ${donation.donor_name || 'Donor'}`,
          `Distance: ${distance} km`,
        ],
        status: 'pending',
      });

      // Notify NGO
      db.createNotification({
        user_id: ngo.user_id,
        title: 'Direct Food Donation Request!',
        message: `${donation.donor_name || 'A local donor'} requested your organization to accept ${donation.quantity_kg} kg of ${donation.food_name}.`,
        type: 'request_received',
        link_url: '/ngo/dashboard',
      });

      try {
        QRTrackingService.recordLifecycleEvent({
          donationId: donation.id,
          eventType: 'NGO_MATCHED',
          trackingStatus: 'matched',
          responsibleUserId: req.user?.id || 'system',
          responsibleUserName: ngo.ngo_name,
          responsibleRole: req.user?.role || 'donor',
          notes: `Direct donor dispatch request sent to ${ngo.ngo_name} (${distance} km)`,
        });
      } catch {
        // Ignore non-critical tracking hook error
      }

      res.status(201).json({
        message: `Request sent to ${ngo.ngo_name} successfully.`,
        request: newRequest,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Donor Dashboard Stats
  async getDonorDashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.donorProfile) {
        res.status(403).json({ error: 'Donor profile required.' });
        return;
      }

      ExpiryService.evaluateAndSweepDonations();
      const donorId = req.donorProfile.id;
      const allDonations = db
        .getDonations()
        .filter(d => d.donor_id === donorId)
        .map(d => ExpiryService.hydrateDonation(d));

      const activeDonations = allDonations.filter(d => ['available', 'matched', 'accepted', 'in_transit'].includes(d.status));
      const completedDonations = allDonations.filter(d => d.status === 'completed' || d.status === 'delivered');

      const totalMeals = completedDonations.reduce((acc, curr) => acc + (curr.meals_count || 0), 0);
      const totalFoodKg = completedDonations.reduce((acc, curr) => acc + (curr.quantity_kg || 0), 0);
      const totalCreatedKg = allDonations.reduce((acc, curr) => acc + (curr.quantity_kg || 0), 0);

      // Nearby verified NGOs for quick reference
      const allNgos = db.getNGOProfiles()
        .filter(ngo => ngo.verification_status === 'verified')
        .map(ngo => ({
          ...ngo,
          distance_km: db.calculateDistance(
            req.donorProfile.latitude,
            req.donorProfile.longitude,
            ngo.latitude,
            ngo.longitude
          ),
        }))
        .sort((a, b) => a.distance_km - b.distance_km);

      res.json({
        profile: req.donorProfile,
        stats: {
          total_donations: allDonations.length,
          active_donations_count: activeDonations.length,
          completed_donations_count: completedDonations.length,
          total_meals_donated: totalMeals,
          total_food_rescued_kg: totalFoodKg,
          total_created_kg: totalCreatedKg,
          expired_donations_count: allDonations.filter(d => d.status === 'expired').length,
        },
        active_donations: activeDonations,
        recent_donations: allDonations.slice(0, 10),
        nearby_ngos: allNgos.slice(0, 6),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
