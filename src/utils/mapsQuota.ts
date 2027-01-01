import { useEffect, useState } from 'react';
import { APILoadingStatus, useApiLoadingStatus } from '@vis.gl/react-google-maps';
import { CityName } from '../types/marketplace';

export const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
export const GMP_DEMO_MAP_ID = 'DEMO_MAP_ID';
export const GMP_QUOTA_DOCS_URL =
  'https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors';
export const GMP_QUOTA_EVENT = 'gmp-quota-exceeded';
export const GMP_LOAD_FAILED_EVENT = 'gmp-load-failed';

export const GOOGLE_MAPS_API_KEY: string =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

export const HAS_GOOGLE_MAPS_KEY = GOOGLE_MAPS_API_KEY.length > 0;

export function isMapsQuotaError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'string'
        ? err
        : JSON.stringify(err || '');
  return (
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429')
  );
}

export function isMapsNetworkError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'string'
        ? err
        : JSON.stringify(err || '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('load failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('chunkloaderror') ||
    lower.includes('could not load') ||
    lower.includes('script error')
  );
}

export function dispatchQuotaExceeded(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(GMP_QUOTA_EVENT));
}

export function dispatchMapsLoadFailed(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(GMP_LOAD_FAILED_EVENT));
}

export function useMapsUnavailable(): boolean {
  const apiStatus = useApiLoadingStatus();
  const [networkFailed, setNetworkFailed] = useState(false);

  useEffect(() => {
    const onLoadFailed = () => setNetworkFailed(true);
    const onOnline = () => {
      if (apiStatus === APILoadingStatus.LOADED) {
        setNetworkFailed(false);
      }
    };
    window.addEventListener(GMP_LOAD_FAILED_EVENT, onLoadFailed);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener(GMP_LOAD_FAILED_EVENT, onLoadFailed);
      window.removeEventListener('online', onOnline);
    };
  }, [apiStatus]);

  return (
    !HAS_GOOGLE_MAPS_KEY ||
    networkFailed ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE
  );
}

export function inferNigerianHubCity(text: string): CityName | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('ilorin') || lower.includes('malete') || lower.includes('kwara')) {
    return 'Ilorin';
  }
  if (lower.includes('ibadan') || lower.includes('oyo') || lower.includes('bodija')) {
    return 'Ibadan';
  }
  if (lower.includes('osogbo') || lower.includes('oshogbo') || lower.includes('osun')) {
    return 'Osogbo';
  }
  if (lower.includes('abuja') || lower.includes('fct') || lower.includes('maitama') || lower.includes('wuse')) {
    return 'Abuja';
  }
  if (
    lower.includes('lagos') ||
    lower.includes('lekki') ||
    lower.includes('ikoyi') ||
    lower.includes('victoria island') ||
    lower.includes('ikeja') ||
    lower.includes('epe')
  ) {
    return 'Lagos';
  }
  return undefined;
}

export function latLngToApproximatePercent(lat: number, lng: number): { mapX: number; mapY: number } {
  // Approximate bounding box for Nigeria coverage (lng ~2.7..14.7, lat ~4.2..13.9)
  const mapX = Math.max(8, Math.min(92, Math.round(((lng - 2.6) / 10.5) * 100)));
  const mapY = Math.max(8, Math.min(92, Math.round((1 - (lat - 4.2) / 9.5) * 100)));
  return { mapX, mapY };
}
