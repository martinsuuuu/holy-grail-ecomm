'use client';

import { useState, useEffect, useRef } from 'react';
import { Bell, X, Check, CheckCheck } from 'lucide-react';
import { timeAgo } from '@/lib/utils';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { orderRefFromNotification, resolveOrderHref } from '@/lib/notificationLink';

interface Notification {
  id: string;
  title: string;
  message: string;
  read: boolean;
  type: string;
  createdAt: string;
}

export default function NotificationBell() {
  const { data: session } = useSession();
  const router = useRouter();
  const viewAllHref = (session?.user.role === 'ADMIN' || session?.user.role === 'STAFF') ? '/admin/notifications' : '/account/notifications';
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      }
    } catch (error) {
      console.error('Failed to fetch notifications');
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (id: string) => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const markAllRead = async () => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAllRead: true }),
    });
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  const openNotification = async (n: Notification) => {
    if (!n.read) markAsRead(n.id);
    const href = await resolveOrderHref(n, session?.user.role);
    if (href) {
      setIsOpen(false);
      router.push(href);
    }
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      ORDER: 'bg-sky-100 text-sky-700',
      APPOINTMENT: 'bg-plum-100 text-plum-700',
      WARNING: 'bg-amber-100 text-amber-700',
      BIRTHDAY: 'bg-pink-100 text-pink-700',
      BIRTHDAY_DIGEST: 'bg-pink-100 text-pink-700',
      INFO: 'bg-emerald-100 text-emerald-700',
      ERROR: 'bg-red-100 text-red-700',
    };
    return colors[type] || 'bg-stone-100 text-stone-600';
  };

  return (
    <div className="sm:relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-espresso/70 hover:text-primary-700 hover:bg-primary-50 rounded-full transition-colors"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 h-4 w-4 bg-red-600 text-white text-xs rounded-full flex items-center justify-center font-medium">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute inset-x-3 top-full mt-2 sm:inset-x-auto sm:right-0 sm:top-auto sm:w-80 bg-white rounded-2xl shadow-warm border border-stone-200/70 z-50">
          <div className="flex items-center justify-between p-4 border-b border-stone-100">
            <h3 className="font-display font-semibold text-espresso">Notifications</h3>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs text-primary-700 hover:text-primary-900 flex items-center gap-1"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              )}
              <button onClick={() => setIsOpen(false)} className="text-stone-400 hover:text-espresso">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[60dvh] sm:max-h-96 overflow-y-auto overscroll-contain">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-espresso/50">
                <Bell className="h-8 w-8 mx-auto mb-2 text-stone-300" />
                <p className="text-sm">No notifications yet</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  onClick={orderRefFromNotification(notification) ? () => openNotification(notification) : undefined}
                  className={`p-4 border-b border-stone-50 hover:bg-stone-50 transition-colors ${!notification.read ? 'bg-primary-50/40' : ''} ${orderRefFromNotification(notification) ? 'cursor-pointer' : ''}`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${getTypeColor(notification.type)}`}>
                      {notification.type[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm font-medium ${!notification.read ? 'text-espresso' : 'text-espresso/60'}`}>
                          {notification.title}
                        </p>
                        {!notification.read && (
                          <button
                            onClick={(e) => { e.stopPropagation(); markAsRead(notification.id); }}
                            className="flex-shrink-0 text-primary-400 hover:text-primary-700"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-espresso/60 mt-0.5 break-words">{notification.message}</p>
                      <p className="text-xs text-espresso/40 mt-1">{timeAgo(notification.createdAt)}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-3 border-t border-stone-100">
            <Link
              href={viewAllHref}
              className="block text-center text-xs text-primary-700 hover:text-primary-900"
              onClick={() => setIsOpen(false)}
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
