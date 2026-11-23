import { Response } from 'express';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { seedDatabase } from '../db/seedData.js';

export const adminController = {
  // Overall Platform Analytics & Overview
  async getDashboardOverview(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const users = db.getUsers();
      const donors = db.getDonorProfiles();
      const ngos = db.getNGOProfiles();
      const volunteers = db.getVolunteerProfiles();
      const donations = db.getDonations();
      const tasks = db.getVolunteerTasks();
      const logs = db.getAdminLogs();

      // Aggregate impact
      const totalFoodRescuedKg = donations.reduce((sum, d) => sum + (d.quantity_kg || 0), 0);
      const totalMealsRescued = donations.reduce((sum, d) => sum + (d.meals_count || 0), 0);
      const activeDeliveries = tasks.filter(t =>
        ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery'].includes(t.status)
      ).length;
      const pendingNGOs = ngos.filter(n => n.verification_status === 'pending').length;

      // Category breakdown
      const categoryCounts: Record<string, number> = {};
      donations.forEach(d => {
        categoryCounts[d.food_category] = (categoryCounts[d.food_category] || 0) + (d.quantity_kg || 0);
      });

      const categoryData = Object.keys(categoryCounts).map(cat => ({
        name: cat.replace('_', ' ').toUpperCase(),
        value: Math.round(categoryCounts[cat]),
      }));

      // District-wise distribution in Karnataka
      const districtCounts: Record<string, { donors: number; ngos: number; donations: number }> = {
        Bagalkote: { donors: 0, ngos: 0, donations: 0 },
        Jamkhandi: { donors: 0, ngos: 0, donations: 0 },
        Badami: { donors: 0, ngos: 0, donations: 0 },
        Mudhol: { donors: 0, ngos: 0, donations: 0 },
        Ilkal: { donors: 0, ngos: 0, donations: 0 },
        Other_Karnataka: { donors: 0, ngos: 0, donations: 0 },
      };

      donors.forEach(d => {
        const key = districtCounts[d.city] ? d.city : (districtCounts[d.district] ? d.district : 'Other_Karnataka');
        if (districtCounts[key]) districtCounts[key].donors += 1;
      });

      ngos.forEach(n => {
        const key = districtCounts[n.city] ? n.city : (districtCounts[n.district] ? n.district : 'Other_Karnataka');
        if (districtCounts[key]) districtCounts[key].ngos += 1;
      });

      const districtData = Object.keys(districtCounts).map(d => ({
        district: d.replace('_', ' '),
        donors: districtCounts[d].donors,
        ngos: districtCounts[d].ngos,
      }));

      // Recent activity trend
      const monthlyTrends = [
        { month: 'Jun', rescuedKg: 1200, meals: 2800 },
        { month: 'Jul', rescuedKg: 1850, meals: 4200 },
        { month: 'Aug', rescuedKg: 2400, meals: 5600 },
        { month: 'Sep', rescuedKg: 3100, meals: 7200 },
        { month: 'Oct', rescuedKg: 3950, meals: 9100 },
        { month: 'Nov', rescuedKg: Math.round(totalFoodRescuedKg) || 4500, meals: totalMealsRescued || 10800 },
      ];

      res.json({
        stats: {
          total_users: users.length,
          total_donors: donors.length,
          total_ngos: ngos.length,
          total_volunteers: volunteers.length,
          total_donations: donations.length,
          total_food_rescued_kg: Math.round(totalFoodRescuedKg),
          total_meals_rescued: totalMealsRescued,
          active_deliveries: activeDeliveries,
          pending_ngo_verifications: pendingNGOs,
        },
        category_data: categoryData,
        district_data: districtData,
        monthly_trends: monthlyTrends,
        recent_logs: logs.slice(0, 10),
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
        type: 'status_update',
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
