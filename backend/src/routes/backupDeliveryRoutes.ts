import { Router } from 'express';
import { backupDeliveryController } from '../controllers/backupDeliveryController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Backup discovery & timeline
router.get(
  '/options/:donationId',
  authenticate,
  requireRole(['ngo', 'admin']),
  backupDeliveryController.getBackupOptions
);
router.get(
  '/timeline/:donationId',
  authenticate,
  backupDeliveryController.getDeliveryTimeline
);

// Option 2: NGO-owned vehicles
router.get(
  '/ngo/vehicles',
  authenticate,
  requireRole(['ngo']),
  backupDeliveryController.listNGOVehicles
);
router.post(
  '/ngo/vehicles',
  authenticate,
  requireRole(['ngo']),
  backupDeliveryController.createNGOVehicle
);
router.put(
  '/ngo/vehicles/:vehicleId',
  authenticate,
  requireRole(['ngo']),
  backupDeliveryController.updateNGOVehicle
);
router.post(
  '/ngo/assign-vehicle',
  authenticate,
  requireRole(['ngo', 'admin']),
  backupDeliveryController.assignNGOVehicle
);

// Backup requests dispatch & provider response
router.post(
  '/requests',
  authenticate,
  requireRole(['ngo', 'admin']),
  backupDeliveryController.sendBackupRequest
);
router.get(
  '/requests/incoming',
  authenticate,
  requireRole(['volunteer', 'ngo', 'delivery_partner', 'admin']),
  backupDeliveryController.getIncomingRequests
);
router.get(
  '/requests/outgoing',
  authenticate,
  requireRole(['ngo']),
  backupDeliveryController.getOutgoingRequests
);
router.post(
  '/requests/:requestId/respond',
  authenticate,
  requireRole(['volunteer', 'ngo', 'delivery_partner', 'admin']),
  backupDeliveryController.respondToBackupRequest
);

// Option 4: Verified delivery partner portal
router.get(
  '/partner/dashboard',
  authenticate,
  requireRole(['delivery_partner']),
  backupDeliveryController.getDeliveryPartnerDashboard
);
router.put(
  '/partner/availability',
  authenticate,
  requireRole(['delivery_partner']),
  backupDeliveryController.updateDeliveryPartnerAvailability
);
router.post(
  '/partner/vehicles',
  authenticate,
  requireRole(['delivery_partner']),
  backupDeliveryController.createPartnerVehicle
);
router.put(
  '/partner/vehicles/:vehicleId',
  authenticate,
  requireRole(['delivery_partner']),
  backupDeliveryController.updatePartnerVehicle
);

// Backup assignment status progression
router.put(
  '/assignments/:assignmentId/status',
  authenticate,
  requireRole(['ngo', 'volunteer', 'delivery_partner', 'admin']),
  backupDeliveryController.updateAssignmentStatus
);

// Admin monitoring & intervention
router.get(
  '/admin/overview',
  authenticate,
  requireRole(['admin']),
  backupDeliveryController.getAdminOverview
);
router.put(
  '/admin/config',
  authenticate,
  requireRole(['admin']),
  backupDeliveryController.updateBackupConfig
);
router.put(
  '/admin/partners/:partnerId/verify',
  authenticate,
  requireRole(['admin']),
  backupDeliveryController.verifyDeliveryPartner
);
router.post(
  '/admin/reassign',
  authenticate,
  requireRole(['admin']),
  backupDeliveryController.adminReassign
);

export default router;
