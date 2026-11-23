import { Router } from 'express';
import { chatController } from '../controllers/chatController.js';
import { optionalAuthenticate, authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Public / Authenticated Chat Message endpoint
router.post('/message', optionalAuthenticate, chatController.sendMessage);

// Message Feedback (like/dislike)
router.post('/feedback', optionalAuthenticate, chatController.submitFeedback);

// Admin-only Chatbot Analytics
router.get('/analytics', authenticate, requireRole(['admin']), chatController.getAnalytics);

export default router;
