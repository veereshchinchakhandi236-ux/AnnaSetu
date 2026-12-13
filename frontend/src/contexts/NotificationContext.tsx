import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, API_ORIGIN } from '../services/api';
import { useAuth } from './AuthContext';
import { NotificationItem } from '../types';

export interface QRTrackingRealtimeEvent {
  donation_id: string;
  qr_code_id: string;
  tracking_status: string;
  event?: any;
  received_at: number;
}

export interface BackupRealtimeEvent {
  event: string;
  donation_id: string;
  delivery_status?: string;
  assignment_id?: string;
  timestamp?: string;
  received_at: number;
}

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  connected: boolean;
  lastTrackingUpdate: QRTrackingRealtimeEvent | null;
  lastBackupUpdate: BackupRealtimeEvent | null;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [connected, setConnected] = useState(false);
  const [lastTrackingUpdate, setLastTrackingUpdate] = useState<QRTrackingRealtimeEvent | null>(null);
  const [lastBackupUpdate, setLastBackupUpdate] = useState<BackupRealtimeEvent | null>(null);

  const refreshNotifications = useCallback(async () => {
    if (!user || !token) {
      setNotifications([]);
      return;
    }
    try {
      const list = await api.getNotifications();
      if (Array.isArray(list)) {
        setNotifications(list);
      }
    } catch {
      // Non-blocking background sync
    }
  }, [user, token]);

  useEffect(() => {
    if (!user || !token) {
      setNotifications([]);
      setConnected(false);
      return;
    }

    refreshNotifications();

    const socketUrl = API_ORIGIN || window.location.origin;
    const socket: Socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1500,
    });

    socket.on('connect', () => {
      setConnected(true);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('notification:new', (incoming: NotificationItem) => {
      if (!incoming?.id) return;
      setNotifications((prev) => {
        if (prev.some((item) => item.id === incoming.id)) return prev;
        return [incoming, ...prev].slice(0, 60);
      });
    });

    socket.on('qr:tracking_updated', (payload: any) => {
      if (!payload?.donation_id) return;
      setLastTrackingUpdate({
        ...payload,
        received_at: Date.now(),
      });
    });

    socket.on('backup:status_updated', (payload: any) => {
      if (!payload?.donation_id) return;
      setLastBackupUpdate({
        ...payload,
        received_at: Date.now(),
      });
    });

    return () => {
      socket.disconnect();
      setConnected(false);
    };
  }, [user, token, refreshNotifications]);

  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    try {
      await api.markNotificationRead(id);
    } catch {
      // Keep responsive UI state
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await api.markAllNotificationsRead();
    } catch {
      // Keep responsive UI state
    }
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        connected,
        lastTrackingUpdate,
        lastBackupUpdate,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = (): NotificationContextType => {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return ctx;
};
