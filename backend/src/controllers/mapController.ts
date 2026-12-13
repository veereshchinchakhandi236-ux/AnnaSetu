import { Request, Response } from 'express';
import { db } from '../db/database.js';
import { RoutingService } from '../services/routingService.js';
import { ExpiryService } from '../services/expiryService.js';

export const mapController = {
  // Get all map markers & zones for Karnataka / Bagalkote
  async getMapData(req: Request, res: Response): Promise<void> {
    try {
      ExpiryService.evaluateAndSweepDonations();
      const { town, type, minCapacity, maxDistance, userLat, userLon } = req.query;

      // 1. Locations
      const locations = db.getLocations();

      // 2. Verified NGOs
      let ngos = db.getNGOProfiles()
        .filter(ngo => ngo.verification_status === 'verified')
        .map(ngo => {
        let distance: number | undefined;
        if (userLat && userLon) {
          distance = db.calculateDistance(
            parseFloat(String(userLat)),
            parseFloat(String(userLon)),
            ngo.latitude,
            ngo.longitude
          );
        }
        return {
          id: ngo.id,
          type: 'ngo',
          name: ngo.ngo_name,
          registration_number: ngo.registration_number,
          contact_person: ngo.contact_person,
          contact_phone: ngo.contact_phone,
          email: ngo.email,
          address: ngo.address,
          city: ngo.city,
          district: ngo.district,
          state: ngo.state,
          latitude: ngo.latitude,
          longitude: ngo.longitude,
          storage_capacity_kg: ngo.storage_capacity_kg,
          available_capacity_kg: ngo.available_capacity_kg,
          has_cold_storage: ngo.has_cold_storage,
          accepted_categories: ngo.accepted_categories,
          verification_status: ngo.verification_status,
          total_food_received_kg: ngo.total_food_received_kg,
          distance_km: distance,
        };
      });

      // 3. Donors
      let donors = db.getDonorProfiles().map(donor => {
        let distance: number | undefined;
        if (userLat && userLon) {
          distance = db.calculateDistance(
            parseFloat(String(userLat)),
            parseFloat(String(userLon)),
            donor.latitude,
            donor.longitude
          );
        }
        return {
          id: donor.id,
          type: 'donor',
          name: donor.organization_name,
          donor_type: donor.donor_type,
          contact_person: donor.contact_person,
          contact_phone: donor.contact_phone,
          address: donor.address,
          city: donor.city,
          district: donor.district,
          latitude: donor.latitude,
          longitude: donor.longitude,
          total_donations: donor.total_donations,
          total_meals_donated: donor.total_meals_donated,
          distance_km: distance,
        };
      });

      // 4. Active Non-Expired Donations
      const donorProfiles = db.getDonorProfiles();
      let activeDonations = db
        .getDonations()
        .filter(
          d =>
            ['available', 'matched', 'accepted', 'in_transit'].includes(d.status) &&
            !ExpiryService.isDonationExpired(d)
        )
        .map(d => {
          const donorMatch = donorProfiles.find(dp => dp.id === d.donor_id);
          const evalUrgency = ExpiryService.evaluateDonation(d);
          return {
            id: d.id,
            type: 'donation',
            name: d.food_name,
            category: d.food_category,
            quantity_kg: d.quantity_kg,
            meals_count: d.meals_count,
            is_vegetarian: d.is_vegetarian,
            status: d.status,
            urgency_level: evalUrgency.urgency_level,
            remaining_minutes: evalUrgency.remaining_minutes,
            address: d.pickup_address,
            city: donorMatch?.city || 'Bagalkote',
            district: donorMatch?.district || 'Bagalkote',
            state: donorMatch?.state || 'Karnataka',
            latitude: d.pickup_latitude,
            longitude: d.pickup_longitude,
            expiry_time: d.expiry_time,
            donor_name: d.donor_name,
            contact_person: donorMatch?.contact_person || d.donor_name,
            contact_phone: d.donor_phone || donorMatch?.contact_phone,
          };
        });

      // 5. Volunteers
      let volunteers = db
        .getVolunteerProfiles()
        .filter(v => v.availability_status === 'available')
        .map(v => ({
          id: v.id,
          type: 'volunteer',
          name: v.full_name,
          vehicle_type: v.vehicle_type,
          availability: v.availability_status,
          contact_phone: v.phone,
          city: v.city,
          district: v.district,
          state: 'Karnataka',
          latitude: v.current_latitude,
          longitude: v.current_longitude,
          rating: v.rating,
          total_deliveries: v.total_deliveries_completed,
        }));

      // Apply Filters
      if (town) {
        const t = String(town).toLowerCase();
        ngos = ngos.filter(n => n.city.toLowerCase().includes(t) || n.address.toLowerCase().includes(t));
        donors = donors.filter(d => d.city.toLowerCase().includes(t) || d.address.toLowerCase().includes(t));
        activeDonations = activeDonations.filter(d => d.address.toLowerCase().includes(t));
        volunteers = volunteers.filter(v => v.city.toLowerCase().includes(t));
      }

      if (minCapacity) {
        const minCap = parseFloat(String(minCapacity));
        ngos = ngos.filter(n => n.available_capacity_kg >= minCap);
      }

      if (maxDistance && userLat && userLon) {
        const maxDist = parseFloat(String(maxDistance));
        ngos = ngos.filter(n => n.distance_km !== undefined && n.distance_km <= maxDist);
        donors = donors.filter(d => d.distance_km !== undefined && d.distance_km <= maxDist);
      }

      // 6. NGO Vehicles & Verified Delivery Partners (registered real coordinates only)
      const ngoVehicles = db
        .getNGOVehicles()
        .filter(v => v.availability_status !== 'offline')
        .map(v => {
          const ownerNgo = db.getNGOProfileById(v.ngo_id);
          return {
            id: v.id,
            type: 'ngo_vehicle',
            name: `${ownerNgo?.ngo_name || 'NGO'} — ${v.vehicle_type} (${v.registration_number})`,
            vehicle_type: v.vehicle_type,
            registration_number: v.registration_number,
            driver_name: v.driver_name,
            contact_phone: v.driver_contact,
            capacity_kg: v.capacity_kg,
            availability: v.availability_status,
            address: v.current_location,
            city: ownerNgo?.city || 'Bagalkote',
            district: ownerNgo?.district || 'Bagalkote',
            state: 'Karnataka',
            latitude: v.latitude || ownerNgo?.latitude,
            longitude: v.longitude || ownerNgo?.longitude,
          };
        })
        .filter(m => Number.isFinite(m.latitude) && Number.isFinite(m.longitude));

      const deliveryPartners = db
        .getDeliveryPartners()
        .filter(p => p.verification_status === 'verified' && p.availability_status !== 'offline')
        .map(p => ({
          id: p.id,
          type: 'delivery_partner',
          name: p.organization_name,
          owner_name: p.owner_name,
          contact_phone: p.contact_number,
          availability: p.availability_status,
          service_locations: p.service_locations,
          address: p.current_location,
          city: p.current_location,
          district: 'Bagalkote',
          state: 'Karnataka',
          latitude: p.latitude,
          longitude: p.longitude,
          rating: p.rating,
          total_deliveries: p.total_deliveries_completed,
        }))
        .filter(m => Number.isFinite(m.latitude) && Number.isFinite(m.longitude));

      // Filter by type if specifically asked
      let markers: any[] = [];
      if (!type || type === 'all') {
        markers = [...ngos, ...donors, ...activeDonations, ...volunteers, ...ngoVehicles, ...deliveryPartners];
      } else if (type === 'ngo') {
        markers = ngos;
      } else if (type === 'donor') {
        markers = donors;
      } else if (type === 'donation') {
        markers = activeDonations;
      } else if (type === 'volunteer') {
        markers = volunteers;
      } else if (type === 'ngo_vehicle') {
        markers = ngoVehicles;
      } else if (type === 'delivery_partner') {
        markers = deliveryPartners;
      }

      // Active routes (volunteer tasks + active backup assignments)
      const activeTasks = db
        .getVolunteerTasks()
        .filter(t => ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery'].includes(t.status));
      const activeBackupRoutes = db
        .getBackupDeliveryAssignments()
        .filter(a => ['assigned', 'pickup_started', 'food_collected', 'in_transit'].includes(a.status));

      res.json({
        district_focus: 'Bagalkote',
        state: 'Karnataka',
        center: [16.1817, 75.6958], // Bagalkote center
        zoom: 11,
        locations,
        markers,
        counts: {
          total_markers: markers.length,
          ngos: ngos.length,
          donors: donors.length,
          active_donations: activeDonations.length,
          available_volunteers: volunteers.length,
          ngo_vehicles: ngoVehicles.length,
          delivery_partners: deliveryPartners.length,
          active_routes: activeTasks.length + activeBackupRoutes.length,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Calculate live route between two points
  async calculateRoute(req: Request, res: Response): Promise<void> {
    try {
      const { fromLat, fromLon, toLat, toLon } = req.query;
      if (!fromLat || !fromLon || !toLat || !toLon) {
        res.status(400).json({ error: 'fromLat, fromLon, toLat, toLon query params required.' });
        return;
      }

      const route = await RoutingService.calculateRoute(
        parseFloat(String(fromLat)),
        parseFloat(String(fromLon)),
        parseFloat(String(toLat)),
        parseFloat(String(toLon))
      );

      res.json(route);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
