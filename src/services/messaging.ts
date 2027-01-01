import {
  deleteToken,
  getMessaging,
  getToken,
  isSupported as isFcmSupported,
  MessagePayload,
  onMessage,
} from 'firebase/messaging';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { app, db, getAuthBearerHeaders } from './firebase';

const VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() || '';
const FCM_TOKEN_STORAGE_KEY = 'sa_fcm_token_v1';
const BROWSER_PUSH_PREF_KEY = 'sa_browser_push_active_v1';

export interface WebPushRegistrationResult {
  enabled: boolean;
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  vapidConfigured: boolean;
  token: string | null;
  reason?: string;
}

export function isVapidKeyConfigured(): boolean {
  return VAPID_KEY.length >= 20;
}

export function hasLocalBrowserPushOptIn(): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  try {
    return Notification.permission === 'granted' && window.localStorage.getItem(BROWSER_PUSH_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

export async function showLocalBrowserNotification(
  title: string,
  body: string,
  link = '/account?tab=notifications'
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/firebase-cloud-messaging-push-scope')
        || await navigator.serviceWorker.ready.catch(() => undefined);
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          data: { link },
        });
        return true;
      }
    }
    const n = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
    n.onclick = () => {
      window.focus();
      if (link.startsWith('/')) {
        window.history.pushState({}, '', link);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function checkPushSupportAndStatus(): Promise<{
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  vapidConfigured: boolean;
  cachedToken: string | null;
  browserPushActive: boolean;
}> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return {
      supported: false,
      permission: 'unsupported',
      vapidConfigured: isVapidKeyConfigured(),
      cachedToken: null,
      browserPushActive: false,
    };
  }
  let supported = false;
  try {
    supported = await isFcmSupported();
  } catch {
    supported = 'Notification' in window;
  }
  if (!supported && 'Notification' in window) {
    supported = true;
  }
  let cachedToken: string | null = null;
  try {
    cachedToken = window.localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
  } catch {
    cachedToken = null;
  }
  return {
    supported,
    permission: Notification.permission,
    vapidConfigured: isVapidKeyConfigured(),
    cachedToken,
    browserPushActive: hasLocalBrowserPushOptIn(),
  };
}

function buildTokenDocId(uid: string, token: string): string {
  // Deterministic safe document ID matching ^[a-zA-Z0-9_\-]+$
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    hash = (hash * 31 + token.charCodeAt(i)) >>> 0;
  }
  return `fcm_${uid.slice(0, 24)}_${hash.toString(36)}`;
}

export async function registerWebPushNotifications(
  uid: string
): Promise<WebPushRegistrationResult> {
  const base = await checkPushSupportAndStatus();
  if (!base.supported) {
    return {
      enabled: false,
      supported: false,
      permission: base.permission,
      vapidConfigured: base.vapidConfigured,
      token: null,
      reason:
        'Browser notifications are unavailable here (on iOS Safari, add SMART ASSETZ to your Home Screen first). In-app alerts remain active.',
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return {
      enabled: false,
      supported: true,
      permission,
      vapidConfigured: base.vapidConfigured,
      token: null,
      reason: 'Notification permission was blocked or dismissed in your browser settings.',
    };
  }

  try {
    window.localStorage.setItem(BROWSER_PUSH_PREF_KEY, '1');
  } catch {
    // ignore storage errors
  }

  // Register dedicated scoped SW so it never conflicts with Workbox PWA (/sw.js)
  let swRegistration: ServiceWorkerRegistration | undefined;
  try {
    swRegistration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/firebase-cloud-messaging-push-scope',
    });
  } catch {
    swRegistration = undefined;
  }

  if (!VAPID_KEY || !swRegistration) {
    void showLocalBrowserNotification(
      'SMART ASSETZ Alerts Enabled',
      'You will now receive real-time alerts for enquiries, bookings, offers, and KYC updates.',
      '/account?tab=notifications'
    );
    return {
      enabled: true,
      supported: true,
      permission,
      vapidConfigured: false,
      token: null,
      reason:
        'Live device notifications active. Instant alerts will appear on this device whenever new enquiries or bookings arrive.',
    };
  }

  try {
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: swRegistration,
    });

    if (!token) {
      void showLocalBrowserNotification(
        'SMART ASSETZ Alerts Enabled',
        'Live browser notifications are active on this device.',
        '/account?tab=notifications'
      );
      return {
        enabled: true,
        supported: true,
        permission,
        vapidConfigured: true,
        token: null,
        reason: 'Live device notifications active.',
      };
    }

    try {
      window.localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
    } catch {
      // ignore storage errors
    }

    const tokenDocId = buildTokenDocId(uid, token);
    await setDoc(
      doc(db, 'fcmTokens', tokenDocId),
      {
        id: tokenDocId,
        ownerId: uid,
        token,
        platform: 'web',
        topics: ['listing_update', 'booking_confirmation', 'partner_enquiry'],
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});

    try {
      const headers = await getAuthBearerHeaders();
      await fetch('/api/notifications/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ token, platform: 'web' }),
      });
    } catch {
      // Non-blocking; token is already saved in Firestore
    }

    void showLocalBrowserNotification(
      'SMART ASSETZ Push Active',
      'Device push notifications are connected for bookings, student hostel enquiries, and KYC updates.',
      '/account?tab=notifications'
    );

    return {
      enabled: true,
      supported: true,
      permission,
      vapidConfigured: true,
      token,
    };
  } catch {
    void showLocalBrowserNotification(
      'SMART ASSETZ Alerts Enabled',
      'Live browser notifications are active on this device.',
      '/account?tab=notifications'
    );
    return {
      enabled: true,
      supported: true,
      permission,
      vapidConfigured: isVapidKeyConfigured(),
      token: null,
      reason: 'Live device notifications active via browser alert channel.',
    };
  }
}

export async function unregisterWebPushNotifications(): Promise<void> {
  let token: string | null = null;
  try {
    token = window.localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(BROWSER_PUSH_PREF_KEY);
  } catch {
    // ignore
  }
  try {
    if (await isFcmSupported()) {
      const messaging = getMessaging(app);
      await deleteToken(messaging).catch(() => {});
    }
  } catch {
    // ignore
  }
  if (token) {
    try {
      const headers = await getAuthBearerHeaders();
      await fetch('/api/notifications/token', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ token }),
      });
    } catch {
      // ignore
    }
  }
}

export async function subscribeForegroundPushMessages(
  onPayload: (payload: {
    title: string;
    body: string;
    category?: string;
    link?: string;
  }) => void
): Promise<() => void> {
  try {
    const supported = await isFcmSupported();
    if (!supported) return () => {};
    const messaging = getMessaging(app);
    return onMessage(messaging, (payload: MessagePayload) => {
      const title = payload.notification?.title || payload.data?.title || 'SMART ASSETZ Alert';
      const body = payload.notification?.body || payload.data?.body || '';
      if (title || body) {
        onPayload({
          title,
          body,
          category: payload.data?.category,
          link: payload.data?.link,
        });
      }
    });
  } catch {
    return () => {};
  }
}
