import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import { foodQualityController } from '../controllers/foodQualityController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Ensure upload directory exists
const uploadDir = path.join(config.uploadDir, 'food_assessments');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${uuidv4()}${ext}`);
  },
});

// File Filter (JPG, JPEG, PNG, WEBP)
const fileFilter = (
  _req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Unsupported file format. Please upload JPG, JPEG, PNG, or WEBP image.'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// Routes
// 1. Analyze Food Image (Donors, NGOs, Admin)
router.post('/analyze', authenticate, upload.single('image'), foodQualityController.analyzeFoodImage);

// 2. Record Manual Inspection Outcome (NGOs & Admin)
router.post('/inspect/:id', authenticate, requireRole(['ngo', 'admin']), foodQualityController.recordManualInspection);

// 3. Link Assessment to Donation
router.post('/:id/link-donation', authenticate, foodQualityController.linkToDonation);

// 4. Admin Quality Analytics
router.get('/analytics', authenticate, requireRole(['admin']), foodQualityController.getAdminQualityAnalytics);

// 5. User's Own Assessments
router.get('/my-assessments', authenticate, foodQualityController.getMyAssessments);

// 6. Get Assessment by Donation ID
router.get('/donation/:donationId', authenticate, foodQualityController.getAssessmentByDonationId);

// 7. Get Assessment by Assessment ID
router.get('/:id', authenticate, foodQualityController.getAssessmentById);

export default router;
