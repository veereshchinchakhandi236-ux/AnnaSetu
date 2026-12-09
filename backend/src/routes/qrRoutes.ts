import { Router } from 'express';
import { qrController } from '../controllers/qrController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Admin QR tracking overview & filters (ordered before :donationId param route)
router.get('/admin/overview', authenticate, requireRole(['admin']), qrController.getAdminOverview);

// Generate unique QR code for a donation
router.post('/generate/:donationId', authenticate, requireRole(['donor', 'admin']), qrController.generateQR);

// Scan QR payload or manual ID
router.post('/scan', authenticate, qrController.scanQR);

// Real-time tracking & FreshCheck summary
router.get('/track/:donationId', authenticate, qrController.trackDonation);

// Timeline history events
router.get('/history/:donationId', authenticate, qrController.getHistory);

// Fetch QR image & metadata by donation ID or QR code ID
router.get('/:donationId', authenticate, qrController.getQR);

export default router;
