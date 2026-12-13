import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db/database.js';
import { Notification } from '../types/index.js';

class NotificationHub {
  private io: SocketIOServer | null = null;

  public attach(io: SocketIOServer): void {
    this.io = io;

    io.use((socket, next) => {
      try {
        const rawAuth =
          (socket.handshake.auth?.token as string | undefined) ||
          (socket.handshake.headers?.authorization as string | undefined);
        const token = rawAuth?.startsWith('Bearer ') ? rawAuth.slice(7) : rawAuth;

        if (!token) {
          return next(new Error('Authentication required for real-time notifications.'));
        }

        const decoded = jwt.verify(token, config.jwtSecret) as { id: string; role: string };
        const user = db.getUserById(decoded.id);
        if (!user || user.status === 'suspended') {
          return next(new Error('Invalid or suspended user session.'));
        }

        (socket as any).userId = user.id;
        (socket as any).userRole = user.role;
        next();
      } catch {
        next(new Error('Invalid or expired Socket.IO token.'));
      }
    });

    io.on('connection', (socket: Socket) => {
      const userId = (socket as any).userId as string | undefined;
      const userRole = (socket as any).userRole as string | undefined;

      if (userId) {
        socket.join(`user:${userId}`);
      }
      if (userRole) {
        socket.join(`role:${userRole}`);
      }

      // Preserve safe room join only for the user's own room
      socket.on('join_room', (roomId: string) => {
        if (userId && (roomId === userId || roomId === `user:${userId}`)) {
          socket.join(`user:${userId}`);
        }
      });
    });
  }

  public emitNotification(notification: Notification): void {
    if (!this.io) return;
    this.io.to(`user:${notification.user_id}`).emit('notification:new', notification);
  }

  public emitRoleEvent(role: 'donor' | 'ngo' | 'volunteer' | 'admin', event: string, payload: any): void {
    if (!this.io) return;
    this.io.to(`role:${role}`).emit(event, payload);
  }

  public emitTrackingUpdate(authorizedUserIds: string[], payload: any): void {
    if (!this.io) return;
    const uniqueUsers = Array.from(new Set(authorizedUserIds.filter(Boolean)));
    for (const uid of uniqueUsers) {
      this.io.to(`user:${uid}`).emit('qr:tracking_updated', payload);
    }
    this.io.to('role:admin').emit('qr:tracking_updated', payload);
  }

  public emitBackupUpdate(authorizedUserIds: string[], payload: any): void {
    if (!this.io) return;
    const uniqueUsers = Array.from(new Set(authorizedUserIds.filter(Boolean)));
    for (const uid of uniqueUsers) {
      this.io.to(`user:${uid}`).emit('backup:status_updated', payload);
    }
    this.io.to('role:admin').emit('backup:status_updated', payload);
  }
}

export const notificationHub = new NotificationHub();
