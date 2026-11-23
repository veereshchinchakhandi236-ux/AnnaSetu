import { Router } from 'express';
import { mapController } from '../controllers/mapController.js';

const router = Router();

router.get('/data', mapController.getMapData);
router.get('/route', mapController.calculateRoute);

export default router;
