import React from 'react';
import {
  Compass,
  Coins,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { APP_ICON_SRC } from './BrandLogo';
import { useCompanyConfig } from '../config/company';
import { canAccessWebAdminPortal } from '../utils/appRuntime';

/**
 * Compact Native App Footer.
 * Detailed company profile, all 5 portal deep-dives, city hubs, and ecosystem roadmaps
 * live cleanly in the dedicated `/about` page (linked below and inside Account).
 */
export const Footer: React.FC = () => {
  const { navigate, user, openOnboardingTour } = useMarketplace();
  const company = useCompanyConfig();

  const whatsappUrl = `https://wa.me/${company.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${company.brandName} Concierge Desk, I would like assistance with a property inquiry.`
  )}`;

  return (
    <>
      <footer className="mt-10 border-t border-white/55 bg-white/60 pb-24 pt-6 backdrop-blur-2xl md:pb-8 dark:border-white/14 dark:bg-[#0D031C]/58">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {/* App Identity Row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="flex items-center gap-3 text-left transition hover:opacity-90"
            >
              <img
                src={APP_ICON_SRC}
                alt="Smart Assetz App Icon"
                className="h-10 w-10 rounded-xl object-cover ring-1 ring-violet-300/60 dark:ring-[#F5A800]/45"
              />
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                  SMART ASSETZ
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-violet-200/65">
                  {company.legalEntityName} · {company.cacRcNumber}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" />
              <span>Verified Properties, Stays &amp; Escrow Concierge</span>
            </div>
          </div>

          {/* Sleek Single-Strip App Links */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 border-t border-slate-200/70 pt-4 text-xs text-slate-600 dark:border-white/10 dark:text-violet-200/75">
            <nav aria-label="App quick links" className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="inline-flex items-center gap-1 font-bold text-[#5B21B6] hover:underline dark:text-[#FDE047]"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>About &amp; Roadmap</span>
              </button>
              <button
                type="button"
                onClick={openOnboardingTour}
                className="inline-flex items-center gap-1 font-semibold hover:text-[#5B21B6] dark:hover:text-[#FDE047]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>App Tour</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/wallet')}
                className="inline-flex items-center gap-1 hover:text-[#5B21B6] dark:hover:text-[#FDE047]"
              >
                <Coins className="h-3.5 w-3.5" />
                <span>Smart Coins</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/privacy')}
                className="hover:text-[#5B21B6] dark:hover:text-[#FDE047]"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => navigate('/terms')}
                className="hover:text-[#5B21B6] dark:hover:text-[#FDE047]"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => navigate('/delete-account')}
                className="hover:text-[#5B21B6] dark:hover:text-[#FDE047]"
              >
                Data Deletion
              </button>
              {canAccessWebAdminPortal() && user.isAuthenticated && user.role === 'ADMIN' && (
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="inline-flex items-center gap-1 font-bold text-[#5B21B6] hover:underline dark:text-[#FDE047]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </button>
              )}
            </nav>

            <p className="text-[11px] text-slate-500 dark:text-violet-200/55">
              © 2026 {company.legalEntityName} · {company.supportEmail}
            </p>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Direct Concierge Button */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Direct WhatsApp Inquiry with SMART ASSETZ Concierge"
        className="fixed bottom-[72px] right-3 z-30 flex h-10 w-10 items-center justify-center gap-2 rounded-full bg-[#059669] p-0 text-xs font-bold text-white shadow-lg transition-transform hover:scale-105 sm:h-10 sm:w-auto sm:px-3.5 md:bottom-6 md:right-6"
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">WhatsApp Help</span>
      </a>
    </>
  );
};
