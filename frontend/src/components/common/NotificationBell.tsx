import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Circle, Clock, Wifi } from 'lucide-react';
import { useNotifications } from '../../contexts/NotificationContext';
import { useLanguage } from '../../contexts/LanguageContext';

export const NotificationBell: React.FC = () => {
  const { notifications, unreadCount, connected, markAsRead, markAllAsRead } = useNotifications();
  const { formatDate } = useLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        className="relative p-2 rounded-xl bg-white dark:bg-dark-card border border-gray-200/80 dark:border-dark-border text-primary dark:text-dark-text hover:border-secondary transition-colors shadow-soft"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-secondary text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-dark-card shadow-elevated dark:shadow-dark-elevated border border-gray-100 dark:border-dark-border overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-4 py-3 bg-surface/60 dark:bg-dark-surface border-b border-gray-100 dark:border-dark-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-primary dark:text-dark-text">
                Live Notifications ({unreadCount} unread)
              </span>
              {connected && (
                <span
                  title="Real-time Socket.IO connected"
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  <Wifi className="w-3 h-3" />
                  Live
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-[11px] font-semibold text-secondary hover:underline flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-dark-border">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-charcoal/60 dark:text-dark-muted">
                No notifications yet. Live matching, dispatch, and expiry alerts appear here.
              </div>
            ) : (
              notifications.slice(0, 20).map((n) => (
                <button
                  type="button"
                  key={n.id}
                  onClick={() => {
                    if (!n.is_read) markAsRead(n.id);
                    if (n.link_url) {
                      navigate(n.link_url);
                      setOpen(false);
                    }
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-surface/60 dark:hover:bg-dark-elevated/60 transition-colors flex items-start gap-2.5 ${
                    !n.is_read ? 'bg-secondary/5 dark:bg-secondary/10' : ''
                  }`}
                >
                  <Circle
                    className={`w-2 h-2 mt-1.5 shrink-0 ${
                      !n.is_read ? 'fill-secondary text-secondary' : 'text-gray-300 dark:text-gray-600'
                    }`}
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-bold text-primary dark:text-dark-text leading-snug">
                      {n.title}
                    </p>
                    <p className="text-[11px] text-charcoal/70 dark:text-dark-muted line-clamp-2">
                      {n.message}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] text-gray-400 dark:text-dark-muted pt-0.5">
                      <Clock className="w-2.5 h-2.5" />
                      {formatDate(n.created_at, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
