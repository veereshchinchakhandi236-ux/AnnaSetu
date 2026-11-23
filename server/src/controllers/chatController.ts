import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { aiService } from '../services/aiService.js';
import { db } from '../db/database.js';

// Simple in-memory rate limiting: max 30 requests per minute per IP / session
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(key, { count: 1, resetTime: now + 60000 });
    return true;
  }

  if (entry.count >= 30) {
    return false;
  }

  entry.count++;
  return true;
}

export const chatController = {
  // Handle user incoming message
  sendMessage: async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { message, sessionId, language, history } = req.body;

      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message content is required.' });
        return;
      }

      if (message.length > 1000) {
        res.status(400).json({ error: 'Message exceeds maximum allowed length of 1000 characters.' });
        return;
      }

      const clientKey = req.ip || sessionId || 'anonymous';
      if (!checkRateLimit(clientKey)) {
        res.status(429).json({
          error: 'Too many requests. Please wait a moment before sending another message.',
        });
        return;
      }

      const cleanSessionId = sessionId || `sess_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      // Process with AI service
      const aiResult = await aiService.processMessage({
        message: message.trim(),
        sessionId: cleanSessionId,
        language: language === 'kn' ? 'kn' : language === 'en' ? 'en' : undefined,
        user: req.user,
        donorProfile: req.donorProfile,
        ngoProfile: req.ngoProfile,
        volunteerProfile: req.volunteerProfile,
        history,
      });

      // Save log to DB
      const savedLog = db.addChatbotLog({
        session_id: cleanSessionId,
        user_id: req.user?.id,
        user_role: req.user?.role || 'guest',
        language: aiResult.language,
        user_message: message.trim(),
        bot_response: aiResult.reply,
        intent: aiResult.intent,
        action_buttons: aiResult.action_buttons,
        matched_ngos: aiResult.matched_ngos,
        is_ai_generated: aiResult.is_ai_generated,
        model: aiResult.model,
      });

      res.json({
        log_id: savedLog.id,
        session_id: cleanSessionId,
        reply: aiResult.reply,
        language: aiResult.language,
        intent: aiResult.intent,
        action_buttons: aiResult.action_buttons,
        matched_ngos: aiResult.matched_ngos,
        model: aiResult.model,
        is_ai_generated: aiResult.is_ai_generated,
        timestamp: savedLog.created_at,
      });
    } catch (err: any) {
      console.error('Chat error:', err);
      res.status(500).json({
        error: 'Failed to process chat message. Please try again.',
        details: err.message,
      });
    }
  },

  // Submit feedback on a message
  submitFeedback: async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { logId, feedback } = req.body;
      if (!logId || (feedback !== 'like' && feedback !== 'dislike')) {
        res.status(400).json({ error: 'Valid logId and feedback (like or dislike) required.' });
        return;
      }

      const updated = db.updateChatbotFeedback(logId, feedback);
      if (!updated) {
        res.status(404).json({ error: 'Chat message record not found.' });
        return;
      }

      res.json({ success: true, message: 'Feedback recorded successfully.' });
    } catch (err: any) {
      console.error('Feedback error:', err);
      res.status(500).json({ error: 'Failed to save feedback.' });
    }
  },

  // Admin Chatbot Analytics
  getAnalytics: async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const analytics = db.getChatbotAnalytics();
      res.json(analytics);
    } catch (err: any) {
      console.error('Analytics error:', err);
      res.status(500).json({ error: 'Failed to load chatbot analytics.' });
    }
  },
};
