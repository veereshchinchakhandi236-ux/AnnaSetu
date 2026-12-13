import { Response } from 'express';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { seedDatabase } from '../db/seedData.js';
import { ImpactService } from '../services/impactService.js';
import { ExpiryService } from '../services/expiryService.js';

export const adminController = {
  // Overall Platform Analytics & Overview (100% genuine DB metrics)
  async getDashboardOverview(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      ExpiryService.evaluateAndSweepDonations();
      const users = db.getUsers();
      const donors = db.getDonorProfiles();
      const ngos = db.getNGOProfiles();
      const volunteers = db.getVolunteerProfiles();
      const donations = db.getDonations();
      const tasks = db.getVolunteerTasks();
      const logs = db.getAdminLogs();

      const { startDate, endDate, district } = req.query;
      const analytics = ImpactService.computeAnalytics({
        startDate: typeof startDate === 'string' ? startDate : undefined,
        endDate: typeof endDate === 'string' ? endDate : undefined,
        district: typeof district === 'string' ? district : undefined,
      });

      const activeDeliveries = tasks.filter(t =>
        ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery'].includes(t.status)
      ).length;
      const pendingNGOs = ngos.filter(n => n.verification_status === 'pending').length;

      res.json({
        stats: {
          total_users: users.length,
          total_donors: donors.length,
          total_ngos: ngos.length,
          total_volunteers: volunteers.length,
          total_donations: donations.length,
          total_food_rescued_kg: analytics.measured.measured_rescued_kg,
          total_meals_rescued: analytics.estimated.estimated_meals_served,
          delivery_success_rate_pct: analytics.measured.delivery_success_rate_pct,
          avg_delivery_completion_mins: analytics.measured.avg_delivery_completion_mins,
          active_deliveries: activeDeliveries,
          pending_ngo_verifications: pendingNGOs,
          expired_donations_count: donations.filter(d => d.status === 'expired').length,
        },
        category_data: analytics.category_distribution,
        district_data: analytics.district_activity,
        monthly_trends: analytics.monthly_trends,
        impact_analytics: analytics,
        db_health: db.getDatabaseHealth(),
        recent_logs: logs.slice(0, 20),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Get all users with roles and details
  async getUsers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const users = db.getUsers().map(u => {
        const { password_hash, ...safe } = u;
        let profileDetails: any = null;
        if (u.role === 'donor') profileDetails = db.getDonorProfileByUserId(u.id);
        else if (u.role === 'ngo') profileDetails = db.getNGOProfileByUserId(u.id);
        else if (u.role === 'volunteer') profileDetails = db.getVolunteerProfileByUserId(u.id);
        else if (u.role === 'delivery_partner') profileDetails = db.getDeliveryPartnerByUserId(u.id);

        return {
          ...safe,
          profile: profileDetails,
        };
      });

      res.json(users);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Verify/Approve or Reject NGO registration
  async verifyNGO(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { ngoId } = req.params;
      const { status } = req.body; // 'verified' | 'rejected'

      if (status !== 'verified' && status !== 'rejected') {
        res.status(400).json({ error: "Invalid verification status. Must be 'verified' or 'rejected'." });
        return;
      }

      const updated = db.updateNGOProfile(ngoId, {
        verification_status: status,
      });

      if (!updated) {
        res.status(404).json({ error: 'NGO profile not found' });
        return;
      }

      // Add log
      db.addAdminLog({
        admin_id: req.user?.id || 'admin',
        admin_name: req.user?.name || 'Administrator',
        action: `NGO_${status.toUpperCase()}`,
        entity_type: 'NGO',
        entity_id: ngoId,
        details: `NGO ${updated.ngo_name} status updated to ${status}.`,
        ip_address: req.ip,
      });

      // Notify NGO user
      db.createNotification({
        user_id: updated.user_id,
        title: `NGO Verification ${status === 'verified' ? 'Approved!' : 'Update'}`,
        message:
          status === 'verified'
            ? 'Your organization has been officially verified! You can now accept food donations.'
            : 'Your NGO verification was rejected or needs review. Please contact support.',
        type: 'verification_update',
        link_url: '/ngo/dashboard',
      });

      res.json({
        message: `NGO successfully marked as ${status}.`,
        ngo: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Monitor all donations with expiry/urgency metadata & NGO performance summary
  async getDonationsMonitor(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      ExpiryService.evaluateAndSweepDonations();
      const donations = db.getDonations().map(d => ExpiryService.hydrateDonation(d));
      const ngos = db.getNGOProfiles().map(n => ({
        id: n.id,
        ngo_name: n.ngo_name,
        city: n.city,
        district: n.district,
        verification_status: n.verification_status,
        is_available: n.is_available !== false,
        available_capacity_kg: n.available_capacity_kg,
        storage_capacity_kg: n.storage_capacity_kg,
        total_food_received_kg: n.total_food_received_kg,
        total_meals_distributed: n.total_meals_distributed,
        service_area: n.service_area,
      }));
      res.json({ donations, ngos });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Admin: Manually mark a problematic/stale donation as expired
  async expireDonationAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { donationId } = req.params;
      const { reason } = req.body;
      const donation = db.getDonationById(donationId);
      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      const updated = db.updateDonation(donationId, {
        status: 'expired',
        urgency_level: 'expired',
        remaining_minutes: 0,
      });

      db.addAdminLog({
        admin_id: req.user?.id || 'admin',
        admin_name: req.user?.name || 'Administrator',
        action: 'DONATION_MARKED_EXPIRED',
        entity_type: 'DONATION',
        entity_id: donationId,
        details: `Marked "${donation.food_name}" expired${reason ? `: ${reason}` : '.'}`,
        ip_address: req.ip,
      });

      res.json({ message: 'Donation closed as expired.', donation: updated });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Admin: Storage, Memory & Database Health Indicators
  async getSystemHealth(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      res.json({
        status: 'ok',
        uptime_seconds: Math.round(process.uptime()),
        memory_mb: Math.round(process.memoryUsage().rss / 1024 / 1024),
        database: db.getDatabaseHealth(),
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Suspend or reactivate user
  async toggleUserStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      const user = db.getUserById(userId);

      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      if (user.role === 'admin') {
        res.status(400).json({ error: 'Cannot suspend an administrator account.' });
        return;
      }

      const newStatus = user.status === 'active' ? 'suspended' : 'active';
      const updated = db.updateUser(userId, { status: newStatus });

      db.addAdminLog({
        admin_id: req.user?.id || 'admin',
        admin_name: req.user?.name || 'Administrator',
        action: `USER_${newStatus.toUpperCase()}`,
        entity_type: 'USER',
        entity_id: userId,
        details: `User ${user.email} (${user.name}) status changed to ${newStatus}.`,
        ip_address: req.ip,
      });

      res.json({
        message: `User status changed to ${newStatus}.`,
        user: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Reset or re-seed test demo data
  async resetDemoData(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      await seedDatabase(true);

      db.addAdminLog({
        admin_id: req.user?.id || 'admin',
        admin_name: req.user?.name || 'Administrator',
        action: 'DATABASE_DEMO_RESET',
        entity_type: 'SYSTEM',
        entity_id: 'system',
        details: 'Admin reset database to full Karnataka & Bagalkote seed data.',
        ip_address: req.ip,
      });

      res.json({
        message: 'Database successfully reset and re-seeded with realistic Karnataka & Bagalkote demo data.',
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
