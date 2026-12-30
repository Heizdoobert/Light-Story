'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck, Trash2, Info, CheckCircle2, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useLanguage } from '@/context/LanguageContext';
import { useUser } from '@/hooks/features/use-user';
import { ROUTES } from '@/lib/constants/routes';
import { apiClient } from '@/lib/api/apiClient';

export type NotificationItem = {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type?: 'info' | 'success' | 'warning';
  roles?: string[];
};

interface NotificationBellProps {
  role?: string | null;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ role }) => {
  const { t } = useLanguage();
  const { role: authRole } = useUser();
  const currentRole = role ?? authRole;
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [panelTop, setPanelTop] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    async function loadRealNotifications() {
      const isAdmin = currentRole === 'admin' || currentRole === 'superadmin' || currentRole === 'employee';
      if (!isAdmin) {
        if (active) setNotifications([]);
        return;
      }

      try {
        const res = await apiClient
          .get<{ notifications?: NotificationItem[] }>(ROUTES.API.ADMIN.NOTIFICATIONS)
          .catch(() => null);
        if (active && Array.isArray(res?.notifications)) {
          setNotifications(res.notifications);
        }
      } catch {
        if (active) setNotifications([]);
      }
    }
    loadRealNotifications().catch(() => {});
    const interval = setInterval(() => {
      loadRealNotifications().catch(() => {});
    }, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [currentRole]);

  const saveNotifications = (items: NotificationItem[]) => {
    setNotifications(items);
    try {
      localStorage.setItem(`lightstory_notifications_${role || 'guest'}`, JSON.stringify(items));
    } catch {
      // ignore
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !isOpen) return;
      event.stopPropagation();
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleToggle = () => {
    setIsOpen((prev) => !prev);
  };

  // Mobile (<640px): anchor the fixed panel 12px below the bell trigger instead of the
  // hard-coded top-[185px] class, so header geometry changes cannot detach the panel.
  // The class remains as the pre-measure/first-frame fallback; >=640px keeps absolute flow.
  useEffect(() => {
    if (!isOpen) {
      setPanelTop(null);
      return;
    }
    const measure = () => {
      const el = triggerRef.current;
      if (!el) return;
      const isMobile =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(max-width: 639px)').matches;
      setPanelTop(isMobile ? el.getBoundingClientRect().bottom + 12 : null);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isOpen]);

  const handleMarkAllRead = () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    saveNotifications(updated);
  };

  const handleMarkItemRead = (id: string) => {
    const updated = notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    saveNotifications(updated);
  };

  const handleClearAll = () => {
    saveNotifications([]);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <motion.button
        ref={triggerRef}
        whileTap={{ scale: 0.92 }}
        whileHover={{ scale: 1.05 }}
        onClick={handleToggle}
        className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-orange-50 dark:hover:bg-primary/30 hover:text-orange-600 dark:hover:text-accent transition-all duration-300"
        aria-label={unreadCount > 0 ? `${t('notifications')} (${unreadCount})` : t('notifications')}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls="notification-panel"
        title={t('notifications')}
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-accent border-2 border-white dark:border-black"></span>
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="notification-panel"
            role="region"
            aria-label={t('notifications')}
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            style={panelTop !== null ? { top: panelTop } : undefined}
            className="absolute right-0 mt-3 w-[calc(100vw-32px)] sm:w-96 max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 z-50 overflow-hidden max-sm:fixed max-sm:inset-x-4 max-sm:top-[185px] max-sm:w-auto max-sm:max-w-none max-sm:mt-0"
          >
            <div className="p-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="font-black text-sm text-slate-900 dark:text-white">{t('notifications')}</h3>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-black bg-accent text-white rounded-full">
                    {unreadCount} {t('unread')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    aria-label={t('mark_all_read')}
                    onClick={handleMarkAllRead}
                    className="p-1.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-[#000b13] dark:hover:text-accent transition-all text-xs font-bold gap-1"
                    title={t('mark_all_read')}
                  >
                    <CheckCheck size={16} />
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    aria-label={t('clear_all')}
                    onClick={handleClearAll}
                    className="p-1.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-[#000b13] dark:hover:text-accent transition-all text-xs font-bold"
                    title={t('clear_all')}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-white/10 [scrollbar-width:thin]">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs font-medium">
                  {t('no_notifications')}
                </div>
              ) : (
                notifications.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => handleMarkItemRead(item.id)}
                    className={`w-full text-left p-4 flex items-start gap-3 cursor-pointer transition-colors ${
                      item.read
                        ? 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                        : 'bg-orange-50/50 dark:bg-slate-950 text-slate-900 dark:text-white'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {item.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : item.type === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                      ) : (
                        <Info className="w-4 h-4 text-blue-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-black truncate">{item.title}</p>
                        {!item.read && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                      </div>
                      <p className="text-xs mt-1 text-slate-600 dark:text-slate-300 line-clamp-2">{item.message}</p>
                      <span className="text-[11px] font-medium text-slate-400 mt-1 block">{item.timestamp}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};