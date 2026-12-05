import { Router } from 'express';
import { ngoController } from '../controllers/ngoController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/dashboard', authenticate, requireRole(['ngo']), ngoController.getNGODashboard);
router.put('/availability', authenticate, requireRole(['ngo']), ngoController.updateAvailability);
router.post('/accept', authenticate, requireRole(['ngo']), ngoController.acceptDonation);
router.post('/reject', authenticate, requireRole(['ngo']), ngoController.rejectDonation);
router.post('/confirm-received', authenticate, requireRole(['ngo']), ngoController.confirmReceived);

export default router;
