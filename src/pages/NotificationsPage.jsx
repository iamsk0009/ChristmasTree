import { useState } from 'react';
import { Bell, CheckCheck, Gift, Heart, Mail } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  markAllNotificationsRead,
  markNotificationRead,
  selectNotifications,
} from '../features/auth/authSlice';
import TopNav from '../components/ui/TopNav';
import LandingFooter from '../components/landing/LandingFooter';
import villageBg from '../assets/backgrounds/christmas-village-2.webp';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'invitations', label: 'Invitations', Icon: Mail },
  { id: 'tree_activity', label: 'Tree Activity', Icon: Gift },
  { id: 'wishes', label: 'Wishes', Icon: Heart },
];

export default function NotificationsPage() {
  const dispatch = useAppDispatch();
  const notifications = useAppSelector(selectNotifications);
  const [category, setCategory] = useState('all');

  const filtered =
    category === 'all'
      ? notifications
      : notifications.filter((n) => n.category === category);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative flex min-h-dvh flex-col bg-[#041418] text-[#F7F3E9]">
      <img
        src={villageBg}
        alt=""
        aria-hidden="true"
        decoding="async"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#041418]/70 via-[#041418]/88 to-[#041418]" />

      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-3xl font-semibold text-[#F7F3E9]">
              Notifications
            </h1>
            <p className="mt-1 text-xs text-[#8BA399]">
              Invitations, shared tree activity, and December 25 wish alerts.
            </p>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => dispatch(markAllNotificationsRead())}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/35 bg-[#061812] px-3.5 py-1.5 text-xs font-medium text-[#D6AD43] hover:bg-[#D6AD43]/15"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="mt-6 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#D6AD43] text-[#061812]'
                    : 'border border-[#D6AD43]/25 bg-[#061812]/80 text-[#8BA399] hover:text-[#F7F3E9]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Notification List / Honest Empty State */}
        <div className="mt-6">
          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-[#D6AD43]/25 bg-[#061812]/85 p-10 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D6AD43]/30 bg-[#0B291F]">
                <Bell className="h-5 w-5 text-[#D6AD43]" />
              </div>
              <h2 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
                No notifications yet
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#8BA399]">
                Live invitations, ornament contributions, and wish unlock alerts
                will appear here once real-time backend notifications are connected.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => dispatch(markNotificationRead(item.id))}
                  className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                    item.read
                      ? 'border-[#F7F3E9]/10 bg-[#061812]/70 text-[#8BA399]'
                      : 'border-[#D6AD43]/40 bg-[#072018]/90 text-[#F7F3E9]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold">{item.title}</p>
                    <p className="mt-1 text-[11px] opacity-85">{item.body}</p>
                  </div>
                  {!item.read && (
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#D6AD43]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
