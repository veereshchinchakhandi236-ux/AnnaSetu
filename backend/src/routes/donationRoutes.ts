import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { donationController } from '../controllers/donationController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { config } from '../config.js';

// Setup file upload handling for food photos
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, config.uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `food-${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed.'));
    }
  },
});

const router = Router();

// Public / Authenticated listings
router.get('/', donationController.getDonations);
router.get('/user/dashboard', authenticate, requireRole(['donor']), donationController.getDonorDashboard);
router.get('/:id/matches', authenticate, requireRole(['donor', 'admin']), donationController.getMatches);
router.get('/:id', donationController.getDonationById);

// Donor actions
router.post('/', authenticate, requireRole(['donor']), upload.single('image'), donationController.createDonation);
router.post('/:id/request-ngo', authenticate, requireRole(['donor']), donationController.sendRequestToNGO);

export default router;
