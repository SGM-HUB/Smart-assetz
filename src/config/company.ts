import { useEffect, useState } from 'react';

export interface CompanyContactConfig {
  brandName: string;
  legalEntityName: string;
  cacRcNumber: string;
  headOfficeAddress: string;
  phoneDisplay: string;
  phoneHref: string;
  whatsappNumber: string;
  supportEmail: string;
  secondaryEmail: string;
  partnersEmail: string;
  websiteUrl: string;
  playPackageName: string;
  smartRideUrl: string;
}

/**
 * Official SMART ASSETZ contact, dual-email desk, and Google Play Store configuration.
 * Editable anytime from Super Admin > Governance > Company Contact & Play Store.
 */
export const DEFAULT_COMPANY_CONFIG: CompanyContactConfig = {
  brandName: 'SMART ASSETZ',
  legalEntityName: 'AY SMART INVESTMENT LIMITED',
  cacRcNumber: 'RC-7893029',
  headOfficeAddress: 'Ilorin & Lagos Operations Desk, Nigeria',
  phoneDisplay: '+234 813 627 2360',
  phoneHref: 'tel:+2348136272360',
  whatsappNumber: '2348136272360',
  supportEmail: 'info@aysmartinvestmentltd.com',
  secondaryEmail: 'ayomideogunyemi82@gmail.com',
  partnersEmail: 'partners@aysmartinvestmentltd.com',
  websiteUrl: 'https://aysmartinvestmentltd.com',
  playPackageName: 'com.smartassetz.app',
  smartRideUrl: ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_SMART_RIDE_URL || '').trim(),
};

const STORAGE_KEY = 'sa_company_config_v5';
const CHANGE_EVENT = 'sa-company-config-updated';

export function readCompanyConfig(): CompanyContactConfig {
  if (typeof window === 'undefined') return DEFAULT_COMPANY_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COMPANY_CONFIG;
    const parsed = JSON.parse(raw) as Partial<CompanyContactConfig>;
    return {
      ...DEFAULT_COMPANY_CONFIG,
      ...parsed,
    };
  } catch {
    return DEFAULT_COMPANY_CONFIG;
  }
}

export function saveCompanyConfig(updates: Partial<CompanyContactConfig>): CompanyContactConfig {
  const next: CompanyContactConfig = {
    ...readCompanyConfig(),
    ...updates,
  };
  const digits = next.phoneDisplay.replace(/[^\d+]/g, '');
  if (digits) {
    next.phoneHref = `tel:${digits}`;
  }
  next.whatsappNumber = next.whatsappNumber.replace(/\D/g, '') || DEFAULT_COMPANY_CONFIG.whatsappNumber;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
    } catch {
      // ignore storage quota overflow
    }
  }
  return next;
}

export function useCompanyConfig(): CompanyContactConfig {
  const [config, setConfig] = useState<CompanyContactConfig>(() => readCompanyConfig());

  useEffect(() => {
    const handleUpdate = () => setConfig(readCompanyConfig());
    window.addEventListener(CHANGE_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(CHANGE_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  return config;
}
