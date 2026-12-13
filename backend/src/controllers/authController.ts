import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db/database.js';
import { AuthenticatedRequest, generateToken } from '../middleware/auth.js';
import { UserRole } from '../types/index.js';

export const authController = {
  // Login
  async login(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const normalizedEmail = email.toLowerCase().trim();
      const baseName = normalizedEmail.split('@')[0];
      const user =
        db.getUserByEmail(normalizedEmail) ||
        db.getUserByEmail(`${baseName}@foodrescue.in`) ||
        db.getUserByEmail(`${baseName}@annasetu.org`) ||
        db.getUserByEmail(`${baseName}@foodrescue.org`) ||
        db.getUserByEmail(`${baseName}@annasetu.in`);
      if (!user) {
        res.status(401).json({ error: 'Invalid credentials. User not found.' });
        return;
      }

      const isMatch = await bcrypt.compare(password, user.password_hash);
      if (!isMatch) {
        res.status(401).json({ error: 'Invalid credentials. Incorrect password.' });
        return;
      }

      if (user.status === 'suspended') {
        res.status(403).json({ error: 'Your account has been suspended by administration.' });
        return;
      }

      const token = generateToken(user);

      let profile: any = null;
      if (user.role === 'donor') {
        profile = db.getDonorProfileByUserId(user.id);
      } else if (user.role === 'ngo') {
        profile = db.getNGOProfileByUserId(user.id);
      } else if (user.role === 'volunteer') {
        profile = db.getVolunteerProfileByUserId(user.id);
      } else if (user.role === 'delivery_partner') {
        profile = db.getDeliveryPartnerByUserId(user.id);
      }

      const { password_hash, ...safeUser } = user;

      res.json({
        message: 'Login successful',
        token,
        user: safeUser,
        profile,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Server error during login' });
    }
  },

  // Register
  async register(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        email,
        password,
        name,
        phone,
        role,
        preferred_language,
        // Role specific profile fields
        organization_name,
        donor_type,
        registration_number,
        vehicle_type,
        address,
        city,
        district,
        state,
        postal_code,
        latitude,
        longitude,
        storage_capacity_kg,
        max_meals_capacity,
        has_cold_storage,
        accepted_categories,
        service_area,
      } = req.body;

      if (!email || !password || !name || !role) {
        res.status(400).json({ error: 'Email, password, name, and role are required fields.' });
        return;
      }

      if (!['donor', 'ngo', 'volunteer', 'delivery_partner'].includes(role)) {
        res.status(400).json({
          error: 'Invalid role. Allowed registration roles: donor, ngo, volunteer, delivery_partner.',
        });
        return;
      }

      if (typeof password !== 'string' || password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        return;
      }

      const existingUser = db.getUserByEmail(email);
      if (existingUser) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const salt = await bcrypt.genSalt(10);
      const password_hash = await bcrypt.hash(password, salt);

      const defaultDistrict = district || 'Bagalkote';
      const defaultState = state || 'Karnataka';
      const defaultCity = city || (defaultDistrict === 'Bagalkote' ? 'Bagalkote' : defaultDistrict);
      const lat = latitude ? parseFloat(latitude) : 16.1817;
      const lon = longitude ? parseFloat(longitude) : 75.6958;

      // Create base user
      const newUser = db.createUser({
        email,
        password_hash,
        role: role as UserRole,
        name,
        phone: phone || '+91 94800 00000',
        preferred_language: (['en', 'kn', 'hi'].includes(preferred_language) ? preferred_language : 'en'),
        status: role === 'ngo' ? 'active' : 'active', // can be pending if admin verification required
        avatar_url: `https://api.dicebear.com/8.x/identicon/svg?seed=${encodeURIComponent(name)}`,
      });

      let createdProfile: any = null;

      if (role === 'donor') {
        createdProfile = db.createDonorProfile({
          user_id: newUser.id,
          organization_name: organization_name || name,
          donor_type: donor_type || 'restaurant',
          address: address || 'Main Road, Navanagar',
          city: defaultCity,
          district: defaultDistrict,
          state: defaultState,
          postal_code: postal_code || '587102',
          latitude: lat,
          longitude: lon,
          contact_person: name,
          contact_phone: phone || '+91 94800 00000',
          fssai_license: req.body.fssai_license || '',
          total_donations: 0,
          total_meals_donated: 0,
        });
      } else if (role === 'ngo') {
        createdProfile = db.createNGOProfile({
          user_id: newUser.id,
          ngo_name: organization_name || name,
          registration_number: registration_number || `KAR-BGK-${Math.floor(1000 + Math.random() * 9000)}`,
          contact_person: name,
          contact_phone: phone || '+91 94800 00000',
          email,
          address: address || 'Ashraya Complex, Station Road',
          city: defaultCity,
          district: defaultDistrict,
          state: defaultState,
          postal_code: postal_code || '587101',
          latitude: lat,
          longitude: lon,
          service_area: service_area || `${defaultCity} and surrounding taluk villages`,
          storage_capacity_kg: storage_capacity_kg ? parseFloat(storage_capacity_kg) : 150,
          available_capacity_kg: storage_capacity_kg ? parseFloat(storage_capacity_kg) : 150,
          max_meals_capacity: max_meals_capacity ? parseInt(max_meals_capacity) : 350,
          has_cold_storage: Boolean(has_cold_storage),
          accepted_categories: accepted_categories || ['cooked_meals', 'bakery', 'raw_produce', 'packaged_food'],
          verification_status: 'verified',
          total_food_received_kg: 0,
          total_meals_distributed: 0,
        });
      } else if (role === 'volunteer') {
        createdProfile = db.createVolunteerProfile({
          user_id: newUser.id,
          full_name: name,
          phone: phone || '+91 99800 00000',
          vehicle_type: vehicle_type || 'bike',
          availability_status: 'available',
          current_latitude: lat,
          current_longitude: lon,
          city: defaultCity,
          district: defaultDistrict,
          total_deliveries_completed: 0,
          rating: 5.0,
          emergency_contact: req.body.emergency_contact || '',
        });
      } else if (role === 'delivery_partner') {
        const partnerLoc = req.body.current_location || address || `${defaultCity}, ${defaultDistrict}`;
        const docsRaw = req.body.verification_documents;
        const verificationDocs = Array.isArray(docsRaw)
          ? docsRaw.map(String)
          : typeof docsRaw === 'string' && docsRaw.trim()
          ? docsRaw.split(',').map((s: string) => s.trim()).filter(Boolean)
          : ['Commercial Permit / KYC Submitted'];

        const serviceLocsRaw = req.body.service_locations;
        const serviceLocations = Array.isArray(serviceLocsRaw)
          ? serviceLocsRaw.map(String)
          : typeof serviceLocsRaw === 'string' && serviceLocsRaw.trim()
          ? serviceLocsRaw.split(',').map((s: string) => s.trim()).filter(Boolean)
          : [defaultCity, defaultDistrict];

        const partner = db.createDeliveryPartner({
          user_id: newUser.id,
          organization_name: organization_name || name,
          owner_name: req.body.owner_name || name,
          contact_number: phone || '+91 98450 00000',
          email,
          service_locations: serviceLocations,
          current_location: partnerLoc,
          latitude: lat,
          longitude: lon,
          availability_status: 'available',
          verification_status: 'pending',
          verification_documents: verificationDocs,
          rating: 5.0,
          total_deliveries_completed: 0,
        });

        // Register initial fleet vehicle if provided
        if (req.body.registration_number || vehicle_type) {
          db.createPartnerVehicle({
            partner_id: partner.id,
            vehicle_type: vehicle_type || 'Van',
            registration_number: req.body.registration_number || `KA-29-DP-${Math.floor(1000 + Math.random() * 8999)}`,
            driver_name: req.body.driver_name || req.body.owner_name || name,
            driver_contact: req.body.driver_contact || phone || '+91 98450 00000',
            capacity_kg: req.body.capacity_kg ? Math.max(10, parseFloat(req.body.capacity_kg)) : 120,
            availability_status: 'available',
            current_location: partnerLoc,
            latitude: lat,
            longitude: lon,
          });
        }

        // Notify admins for verification review
        for (const adminUser of db.getUsers().filter((u) => u.role === 'admin')) {
          db.createNotification({
            user_id: adminUser.id,
            title: 'New Delivery Partner Verification Pending',
            message: `${partner.organization_name} (${defaultCity}) registered as a backup delivery partner and requires document verification.`,
            type: 'alert',
            link_url: '/admin/dashboard',
            dedupe_key: `verify-dp:${partner.id}:${adminUser.id}`,
          });
        }

        createdProfile = partner;
      }

      // Add audit log
      db.addAdminLog({
        admin_id: newUser.id,
        admin_name: newUser.name,
        action: 'USER_REGISTERED',
        entity_type: role.toUpperCase(),
        entity_id: newUser.id,
        details: `New ${role} account created for ${name} in ${defaultCity}, ${defaultDistrict}.`,
        ip_address: req.ip,
      });

      const token = generateToken(newUser);
      const { password_hash: _, ...safeUser } = newUser;

      res.status(201).json({
        message: 'Account registered successfully',
        token,
        user: safeUser,
        profile: createdProfile,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Registration failed' });
    }
  },

  // Get current authenticated user
  async getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }

      const { password_hash, ...safeUser } = req.user;
      let profile = null;

      if (req.user.role === 'donor') {
        profile = db.getDonorProfileByUserId(req.user.id);
      } else if (req.user.role === 'ngo') {
        profile = db.getNGOProfileByUserId(req.user.id);
      } else if (req.user.role === 'volunteer') {
        profile = db.getVolunteerProfileByUserId(req.user.id);
      } else if (req.user.role === 'delivery_partner') {
        profile = db.getDeliveryPartnerByUserId(req.user.id);
      }

      res.json({
        user: safeUser,
        profile,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Update profile
  async updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }

      const { name, phone, avatar_url, ...rawUpdates } = req.body;

      const updatedUser = db.updateUser(req.user.id, {
        ...(name && { name: String(name).trim() }),
        ...(phone && { phone: String(phone).trim() }),
        ...(avatar_url && { avatar_url: String(avatar_url).trim() }),
      });

      const pickAllowed = (source: Record<string, any>, allowedKeys: string[]) => {
        const out: Record<string, any> = {};
        for (const k of allowedKeys) {
          if (source[k] !== undefined) out[k] = source[k];
        }
        return out;
      };

      let updatedProfile: any = null;
      if (req.user.role === 'donor' && req.donorProfile) {
        const donorUpdates = pickAllowed(rawUpdates, [
          'organization_name',
          'donor_type',
          'address',
          'city',
          'district',
          'state',
          'postal_code',
          'latitude',
          'longitude',
          'contact_person',
          'contact_phone',
          'fssai_license',
        ]);
        updatedProfile = db.updateDonorProfile(req.donorProfile.id, donorUpdates);
      } else if (req.user.role === 'ngo' && req.ngoProfile) {
        // Strict allowlist: never allow verification_status or received totals to be self-modified
        const ngoUpdates = pickAllowed(rawUpdates, [
          'ngo_name',
          'contact_person',
          'contact_phone',
          'address',
          'city',
          'district',
          'state',
          'postal_code',
          'latitude',
          'longitude',
          'service_area',
          'storage_capacity_kg',
          'available_capacity_kg',
          'max_meals_capacity',
          'serving_capacity_people',
          'has_cold_storage',
          'accepted_categories',
          'operating_hours',
          'is_available',
          'dietary_preferences',
        ]);
        updatedProfile = db.updateNGOProfile(req.ngoProfile.id, ngoUpdates);
      } else if (req.user.role === 'volunteer' && req.volunteerProfile) {
        const volUpdates = pickAllowed(rawUpdates, [
          'full_name',
          'phone',
          'vehicle_type',
          'availability_status',
          'city',
          'district',
          'emergency_contact',
        ]);
        updatedProfile = db.updateVolunteerProfile(req.volunteerProfile.id, volUpdates);
      } else if (req.user.role === 'delivery_partner' && req.deliveryPartnerProfile) {
        // Strict allowlist: never allow verification_status or ratings self-tampering
        const dpUpdates = pickAllowed(rawUpdates, [
          'organization_name',
          'owner_name',
          'contact_number',
          'service_locations',
          'current_location',
          'latitude',
          'longitude',
          'availability_status',
          'verification_documents',
        ]);
        updatedProfile = db.updateDeliveryPartner(req.deliveryPartnerProfile.id, dpUpdates);
      }

      const safeUser = updatedUser ? (({ password_hash, ...rest }) => rest)(updatedUser) : null;

      res.json({
        message: 'Profile updated successfully',
        user: safeUser,
        profile: updatedProfile,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Update preferred language
  async updateLanguage(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }
      const { language } = req.body;
      if (!language || !['en', 'kn', 'hi'].includes(language)) {
        res.status(400).json({ error: 'Invalid language code. Supported: en, kn, hi' });
        return;
      }
      db.updateUserLanguage(req.user.id, language);
      res.json({ message: 'Language preference updated', language });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
