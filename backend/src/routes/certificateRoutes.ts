import { Router } from 'express';
import { certificateController } from '../controllers/certificateController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Public verification & PDF download
router.get('/verify/:certNumber', certificateController.verifyCertificate);
router.get('/my-certificates', authenticate, certificateController.getMyCertificates);
router.get('/admin/all', authenticate, requireRole(['admin']), certificateController.getAllCertificatesAdmin);
router.post('/admin/:id/revoke', authenticate, requireRole(['admin']), certificateController.revokeCertificateAdmin);
router.post('/admin/:donationId/generate', authenticate, requireRole(['admin']), certificateController.generateCertificateAdmin);
router.get('/:id/pdf', certificateController.downloadCertificatePdf);
router.get('/:id', authenticate, certificateController.getCertificateById);

export default router;
