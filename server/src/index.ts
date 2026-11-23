import express, { Request, Response } from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import fs from 'fs';
import { config } from './config.js';
import { seedDatabase } from './db/seedData.js';
import { db } from './db/database.js';

import authRoutes from './routes/authRoutes.js';
import donationRoutes from './routes/donationRoutes.js';
import ngoRoutes from './routes/ngoRoutes.js';
import volunteerRoutes from './routes/volunteerRoutes.js';
import mapRoutes from './routes/mapRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import certificateRoutes from './routes/certificateRoutes.js';
import foodQualityRoutes from './routes/foodQualityRoutes.js';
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

// Socket.IO connection handling
io.on('connection', socket => {
  socket.on('join_room', (roomId: string) => {
    socket.join(roomId);
  });
});

// Notifications API
app.get('/api/notifications', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const list = db.getNotifications(req.user?.id);
  res.json(list);
});

app.put('/api/notifications/:id/read', authenticate, (req: AuthenticatedRequest, res: Response) => {
  db.markNotificationAsRead(req.params.id);
  res.json({ message: 'Marked as read' });
});

// Public Stats endpoint for landing page
app.get('/api/stats', (_req: Request, res: Response) => {
  const donations = db.getDonations();
  const ngos = db.getNGOProfiles();
  const donors = db.getDonorProfiles();
  const volunteers = db.getVolunteerProfiles();

  const totalFoodRescuedKg = donations.reduce((sum, d) => sum + (d.quantity_kg || 0), 0);
  const totalMeals = donations.reduce((sum, d) => sum + (d.meals_count || 0), 0);

  res.json({
    total_food_rescued_kg: Math.round(totalFoodRescuedKg),
    meals_delivered: totalMeals,
    active_donors: donors.length,
    partner_ngos: ngos.length,
    active_volunteers: volunteers.length,
  });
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

// Serve frontend static build if present
import path from 'path';
const clientDistPath = fs.existsSync(path.join(process.cwd(), 'client/dist'))
  ? path.join(process.cwd(), 'client/dist')
  : path.join(process.cwd(), '../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req: Request, res: Response, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// Start Server
async function startServer() {
  try {
    // Seed initial data if empty
    await seedDatabase(false);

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
