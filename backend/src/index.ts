import express, { NextFunction, Request, Response } from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import fs from 'fs';
import { config } from './config.js';
import { seedDatabase } from './db/seedData.js';
import { db } from './db/database.js';
import { notificationHub } from './services/notificationHub.js';
import { ExpiryService } from './services/expiryService.js';
import { ImpactService } from './services/impactService.js';

import authRoutes from './routes/authRoutes.js';
import donationRoutes from './routes/donationRoutes.js';
import ngoRoutes from './routes/ngoRoutes.js';
import volunteerRoutes from './routes/volunteerRoutes.js';
import mapRoutes from './routes/mapRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import certificateRoutes from './routes/certificateRoutes.js';
import foodQualityRoutes from './routes/foodQualityRoutes.js';
import qrRoutes from './routes/qrRoutes.js';
import backupDeliveryRoutes from './routes/backupDeliveryRoutes.js';
import { authenticate, AuthenticatedRequest } from './middleware/auth.js';

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

// Ensure upload directory exists
if (!fs.existsSync(config.uploadDir)) {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static uploads
app.use('/uploads', express.static(config.uploadDir));

// Socket.IO authenticated real-time notifications & role rooms
notificationHub.attach(io);

// Notifications API
app.get('/api/notifications', authenticate, (req: AuthenticatedRequest, res: Response) => {
  try {
    const list = db.getNotifications(req.user?.id);
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to load notifications' });
  }
});

app.put('/api/notifications/read-all', authenticate, (req: AuthenticatedRequest, res: Response) => {
  try {
    const count = req.user ? db.markAllNotificationsAsRead(req.user.id) : 0;
    res.json({ message: 'All notifications marked as read', updated: count });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to mark notifications as read' });
  }
});

app.put('/api/notifications/:id/read', authenticate, (req: AuthenticatedRequest, res: Response) => {
  try {
    db.markNotificationAsRead(req.params.id, req.user?.id);
    res.json({ message: 'Marked as read' });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to mark notification as read' });
  }
});

// Public Stats endpoint for landing page (counts completed/delivered rescued food cleanly)
app.get('/api/stats', (_req: Request, res: Response) => {
  try {
    ExpiryService.evaluateAndSweepDonations();
    const analytics = ImpactService.computeAnalytics();

    res.json({
      total_food_rescued_kg: analytics.measured.measured_rescued_kg,
      meals_delivered: analytics.estimated.estimated_meals_served,
      active_donors: analytics.measured.participating_donors,
      partner_ngos: analytics.measured.verified_ngos,
      active_volunteers: analytics.measured.active_volunteers,
      delivery_success_rate_pct: analytics.measured.delivery_success_rate_pct,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to compute platform statistics' });
  }
});

// Public Impact Intelligence Analytics & CSV Report Export
app.get('/api/impact', (req: Request, res: Response) => {
  try {
    ExpiryService.evaluateAndSweepDonations();
    const { startDate, endDate, district } = req.query;
    const analytics = ImpactService.computeAnalytics({
      startDate: typeof startDate === 'string' ? startDate : undefined,
      endDate: typeof endDate === 'string' ? endDate : undefined,
      district: typeof district === 'string' ? district : undefined,
    });
    res.json(analytics);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to compute impact analytics' });
  }
});

app.get('/api/impact/export', (req: Request, res: Response) => {
  try {
    ExpiryService.evaluateAndSweepDonations();
    const { startDate, endDate, district } = req.query;
    const csv = ImpactService.buildCsvReport({
      startDate: typeof startDate === 'string' ? startDate : undefined,
      endDate: typeof endDate === 'string' ? endDate : undefined,
      district: typeof district === 'string' ? district : undefined,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="annasetu-impact-report.csv"');
    res.send(csv);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to export CSV impact report' });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/ngo', ngoRoutes);
app.use('/api/volunteer', volunteerRoutes);
app.use('/api/map', mapRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/food-quality', foodQualityRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/backup-delivery', backupDeliveryRoutes);

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    platform: 'AnnaSetu Smart Food Redistribution Platform',
    version: '1.0.0',
    region: 'Karnataka - Bagalkote District',
    timestamp: new Date().toISOString(),
  });
});

// Serve optional frontend static build if present; otherwise expose standalone API status at root
import path from 'path';
const frontendDistPath = path.join(process.cwd(), '../frontend/dist');
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.get('*', (req: Request, res: Response, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
} else {
  app.get('/', (_req: Request, res: Response) => {
    res.json({
      service: 'AnnaSetu Backend API',
      status: 'running',
      health: '/api/health',
    });
  });
}

// Global JSON error handler (prevents leaking HTML stack traces on upload / JSON parse errors)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  const statusCode = err?.status || (err?.name === 'MulterError' ? 400 : 500);
  const message =
    err?.name === 'MulterError'
      ? err.message
      : statusCode === 400
      ? 'Invalid request payload'
      : 'Internal server error';
  res.status(statusCode).json({ error: message });
});

// Start Server
async function startServer() {
  try {
    // Seed initial data if empty
    await seedDatabase(false);

    // Start idempotent food expiry monitoring scheduler
    ExpiryService.startScheduler(60000);

    server.listen(config.port, () => {
      console.log(`AnnaSetu Backend Server is running on http://localhost:${config.port}`);
      console.log(`Region: Karnataka Focus (Bagalkote District & Hubs)`);
    });
  } catch (err) {
    console.error('Failed to start AnnaSetu server:', err);
    process.exit(1);
  }
}

startServer();
