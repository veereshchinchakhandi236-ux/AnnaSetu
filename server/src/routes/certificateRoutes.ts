import { Router } from 'express';
import { certificateController } from '../controllers/certificateController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Public verification endpoint
router.get('/verify/:certNumber', certificateController.verifyCertificate);

// PDF download / preview
router.get('/:id/pdf', certificateController.downloadCertificatePdf);

// Donor: My Certificates
router.get('/my-certificates', authenticate, certificateController.getMyCertificates);

// Specific certificate details
router.get('/:id', authenticate, certificateController.getCertificateById);

// Admin: Manage all certificates
router.get('/admin/all', authenticate, requireRole(['admin']), certificateController.getAllCertificatesAdmin);

// Admin: Revoke certificate with reason
router.post('/admin/:id/revoke', authenticate, requireRole(['admin']), certificateController.revokeCertificateAdmin);

// Admin: Generate certificate manually
router.post('/admin/:donationId/generate', authenticate, requireRole(['admin']), certificateController.generateCertificateAdmin);

export default router;
