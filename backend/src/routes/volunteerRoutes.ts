import { Router } from 'express';
import { volunteerController } from '../controllers/volunteerController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/dashboard', authenticate, requireRole(['volunteer']), volunteerController.getVolunteerDashboard);
router.post('/accept-task', authenticate, requireRole(['volunteer']), volunteerController.acceptTask);
router.post('/update-task-status', authenticate, requireRole(['volunteer']), volunteerController.updateTaskStatus);
router.post('/location', authenticate, requireRole(['volunteer']), volunteerController.updateLocation);

export default router;
