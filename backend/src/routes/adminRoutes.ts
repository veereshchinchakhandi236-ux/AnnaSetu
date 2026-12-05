import { Router } from 'express';
import { adminController } from '../controllers/adminController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.use(requireRole(['admin']));

router.get('/overview', adminController.getDashboardOverview);
router.get('/users', adminController.getUsers);
router.get('/donations', adminController.getDonationsMonitor);
router.post('/donations/:donationId/expire', adminController.expireDonationAdmin);
router.get('/health', adminController.getSystemHealth);
router.post('/ngos/:ngoId/verify', adminController.verifyNGO);
router.post('/users/:userId/toggle-status', adminController.toggleUserStatus);
router.post('/reset-demo-data', adminController.resetDemoData);

export default router;
