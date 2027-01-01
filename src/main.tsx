import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {
  dispatchMapsLoadFailed,
  dispatchQuotaExceeded,
  isMapsNetworkError,
  isMapsQuotaError,
} from './utils/mapsQuota';

// Register Smart Assetz PWA service worker for standalone offline & install readiness
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({ immediate: true });
}

// Tier 1 Case A Google Maps Quota, Auth & Network Error Guard (registered before React mounts)
if (typeof window !== 'undefined') {
  const win = window as Window & { gm_authFailure?: () => void };
  const prevAuthFailure = win.gm_authFailure;
  win.gm_authFailure = () => {
    dispatchQuotaExceeded();
    if (typeof prevAuthFailure === 'function') {
      prevAuthFailure();
    }
  };

  const isFromGoogleMaps = (err: unknown, filename?: string): boolean => {
    const stack = err instanceof Error ? err.stack || '' : '';
    const msg = err instanceof Error ? err.message : String(err || '');
    return (
      stack.includes('maps.googleapis.com') ||
      msg.includes('maps.googleapis.com') ||
      (typeof filename === 'string' && filename.includes('maps.googleapis.com'))
    );
  };

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    if (!isFromGoogleMaps(reason)) return;
    if (isMapsQuotaError(reason)) {
      event.preventDefault();
      dispatchQuotaExceeded();
    } else if (isMapsNetworkError(reason)) {
      event.preventDefault();
      dispatchMapsLoadFailed();
    }
  });

  window.addEventListener('error', (event) => {
    if (!isFromGoogleMaps(event.error, event.filename)) return;
    if (isMapsNetworkError(event.error || event.message)) {
      event.preventDefault();
      dispatchMapsLoadFailed();
    }
  });

  const originalConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (args.some((arg) => isMapsQuotaError(arg))) {
      dispatchQuotaExceeded();
    }
    originalConsoleError(...args);
  };
}

createRoot(document.getElementById('root')!).render(<App />);
