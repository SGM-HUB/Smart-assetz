/**
 * Runtime surface helpers separating:
 *  - Installed Android TWA / Standalone PWA consumer app (`com.smartassetz.app`)
 *  - Dedicated Web-Only Admin Command Center (`https://admin.aysmartinvestmentltd.com` or web `/admin`)
 *  - Corporate root domain (`https://aysmartinvestmentltd.com`)
 */

export function isRootCompanyDomain(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host === 'aysmartinvestmentltd.com' || host === 'www.aysmartinvestmentltd.com';
}

export function isAdminWebDomain(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host === 'admin.aysmartinvestmentltd.com' || host === 'www.admin.aysmartinvestmentltd.com';
}

/**
 * Returns true when running inside the installed Google Play Android TWA
 * (`android-app://com.smartassetz.app`) or standalone installed mobile app shell.
 * Admin tools and `/admin` routes are strictly hidden in this mode so Play Store
 * reviewers and installed mobile app users only see the consumer/partner experience.
 */
export function isStandaloneAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  if (isAdminWebDomain()) return false;

  const referrer = (document.referrer || '').toLowerCase();
  if (referrer.startsWith('android-app://')) {
    return true;
  }

  const ua = (navigator.userAgent || '').toLowerCase();
  const isAndroidWebViewOrTwa = ua.includes('; wv)') || ua.includes('smartassetz-android');
  if (isAndroidWebViewOrTwa) {
    return true;
  }

  const standaloneMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(
    (navigator as Navigator & { standalone?: boolean }).standalone
  );

  return standaloneMedia || iosStandalone;
}

/**
 * Returns true when Admin Portal UI links and `/admin` routes may be shown.
 * Strictly web-only (desktop/mobile browser or dedicated `admin.aysmartinvestmentltd.com`).
 */
export function canAccessWebAdminPortal(): boolean {
  return !isStandaloneAndroidApp();
}

export function getAdminPortalUrls(): {
  dedicatedSubdomain: string;
  appWebPath: string;
  currentOriginPath: string;
} {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://app.aysmartinvestmentltd.com';
  return {
    dedicatedSubdomain: 'https://admin.aysmartinvestmentltd.com',
    appWebPath: 'https://app.aysmartinvestmentltd.com/admin',
    currentOriginPath: `${origin}/admin`,
  };
}
