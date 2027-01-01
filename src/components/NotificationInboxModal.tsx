import React, { useEffect } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  CheckCheck,
  MailCheck,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { AppNotificationItem } from '../types/marketplace';
import { buildWhatsAppUrl } from '../utils/marketplace';
import { useCompanyConfig } from '../config/company';

function formatNotifTimestamp(iso: string): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString('en-NG', { month: 'short', day: 'numeric' });
}

export const NotificationInboxModal: React.FC = () => {
  const {
    isNotificationInboxOpen,
    closeNotificationInbox,
    notificationsList,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    navigate,
    pushStatus,
    enablePushNotifications,
    liveEmailConfigured,
    user,
  } = useMarketplace();

  const company = useCompanyConfig();

  useEffect(() => {
    if (!isNotificationInboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeNotificationInbox();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isNotificationInboxOpen, closeNotificationInbox]);

  if (!isNotificationInboxOpen) return null;

  const whatsappBackupHref = buildWhatsAppUrl(
    company.whatsappNumber || '2348063844056',
    `Hello SMART ASSETZ Concierge, I need support with my account alerts (${user.email || user.name}).`
  );

  const handleOpenItem = (item: AppNotificationItem) => {
    if (!item.read) {
      markNotificationRead(item.id);
    }
    closeNotificationInbox();
    if (item.link) {
      navigate(item.link);
    } else {
      navigate('/account?tab=notifications');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notification-inbox-title"
      className="fixed inset-0 z-50 flex items-start justify-center sm:justify-end bg-slate-950/60 p-3 pt-[calc(72px+env(safe-area-inset-top))] sm:p-5 sm:pt-20 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeNotificationInbox();
      }}
    >
      <div className="sa-glass-panel flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-purple-200/80 bg-white/95 shadow-2xl dark:border-white/15 dark:bg-[#140529]/95">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-purple-100 px-5 py-4 dark:border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#5B21B6] dark:text-[#FDE047]" />
              <h2
                id="notification-inbox-title"
                className="font-display text-base font-extrabold text-slate-900 dark:text-white"
              >
                Notifications
              </h2>
              {unreadNotificationCount > 0 && (
                <span className="rounded-full bg-rose-500 px-2 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                  {unreadNotificationCount} new
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span
                className={`inline-flex items-center gap-1 ${
                  liveEmailConfigured
                    ? 'text-[#059669] dark:text-emerald-300'
                    : 'text-amber-600 dark:text-amber-300'
                }`}
              >
                <MailCheck className="h-3 w-3" />
                {liveEmailConfigured ? 'Email Live' : 'In-App & WhatsApp Active'}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-white/25">
                ·
              </span>
              <span
                className={`inline-flex items-center gap-1 ${
                  pushStatus.enabled
                    ? 'text-[#059669] dark:text-emerald-300'
                    : 'text-slate-500 dark:text-purple-200/70'
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                {pushStatus.enabled ? 'Push Enabled' : 'Real-Time Sync'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {unreadNotificationCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-purple-200 px-2.5 text-[11px] font-bold text-[#3E0A6E] hover:bg-purple-50 dark:border-white/15 dark:text-[#FDE047] dark:hover:bg-white/10"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Mark all read</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeNotificationInbox}
              aria-label="Close notifications"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-purple-200/70 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-white/10">
          {notificationsList.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-[#5B21B6] dark:bg-white/10 dark:text-[#FDE047]">
                <Bell className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                You&apos;re all caught up
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-purple-200/75">
                Verified booking receipts, enquiry replies, lease notices, and Smart Ride updates appear here in real time.
              </p>
            </div>
          ) : (
            notificationsList.map((item) => {
              const Icon =
                item.category === 'booking_confirmation'
                  ? Calendar
                  : item.category === 'partner_enquiry'
                    ? MessageSquare
                    : Sparkles;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className={`flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors hover:bg-purple-50/70 dark:hover:bg-white/[0.06] ${
                    !item.read ? 'bg-purple-50/45 dark:bg-white/[0.03]' : ''
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      item.category === 'booking_confirmation'
                        ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300'
                        : item.category === 'partner_enquiry'
                          ? 'bg-violet-50 text-[#5B21B6] dark:bg-violet-500/20 dark:text-violet-300'
                          : 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-[#FDE047]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                        {item.title}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400 tabular-nums">
                        {formatNotifTimestamp(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-purple-100/80 line-clamp-2">
                      {item.body}
                    </p>
                  </div>
                  {!item.read && (
                    <span
                      aria-label="Unread alert"
                      className="mt-2 h-2 w-2 shrink-0 rounded-full bg-rose-500"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer Actions: Push Enable + WhatsApp Concierge Backup */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-purple-100 bg-slate-50/90 px-5 py-3.5 dark:border-white/10 dark:bg-white/[0.04]">
          {pushStatus.supported && !pushStatus.enabled ? (
            <button
              type="button"
              onClick={() => void enablePushNotifications()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-3 py-2 text-xs font-bold text-white hover:bg-[#5B21B6] dark:bg-[#F5A800] dark:text-[#1A0533]"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>Enable Push Alerts</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                closeNotificationInbox();
                navigate('/account?tab=notifications');
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-white/[0.06] dark:text-purple-100"
            >
              Alert Preferences
            </button>
          )}

          {whatsappBackupHref && (
            <a
              href={whatsappBackupHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#059669] px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp Backup</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
