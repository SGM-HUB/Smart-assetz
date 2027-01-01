import React from 'react';
import { CheckCircle2, Clock, CreditCard, ShieldCheck } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { PARTNER_SUBSCRIPTION_PACKAGES } from '../data/partnerMockData';
import { PartnerSubscriptionPlans } from '../components/PartnerSubscriptionPlans';

export const PartnerSubscriptionsPage: React.FC = () => {
  const { user, activePartner, navigate, formatPrice } = useMarketplace();
  const activeTier = user.subscriptionTier || activePartner.subscriptionTier;
  const currentPkg =
    PARTNER_SUBSCRIPTION_PACKAGES.find((p) => p.tier === activeTier) ||
    PARTNER_SUBSCRIPTION_PACKAGES[0];
  const isActiveSub = user.role === 'ADMIN' || user.subscriptionStatus === 'ACTIVE';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            PARTNER BILLING & TIER MANAGEMENT
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
            Partner Suite Subscription Packages
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Subscribe via Paystack — BASIC (₦2,000/mo), STANDARD (₦3,500/mo), or PREMIUM (₦5,000/mo) to unlock asset listing & media uploads after Admin approval.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          {isActiveSub ? (
            <CheckCircle2 className="h-4 w-4 text-[#059669]" />
          ) : (
            <Clock className="h-4 w-4 text-amber-600" />
          )}
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              {isActiveSub ? 'Active Subscription' : 'Subscription Status'}
            </div>
            <div className="font-mono font-bold text-slate-900 tabular-nums dark:text-white">
              {isActiveSub
                ? `${currentPkg.tier} · ${formatPrice(currentPkg.monthlyPriceNaira)}/month`
                : `${user.subscriptionStatus} (Select Plan Below)`}
            </div>
          </div>
        </div>
      </div>

      {/* Onboarding -> Approval -> Paystack -> Listing Gate Summary */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="font-mono font-bold text-[#5B21B6] dark:text-violet-400">1. ADMIN KYC</div>
          <div className="mt-1 font-semibold text-slate-900 dark:text-white">
            Profile Status: {user.verificationStatus}
          </div>
          <p className="mt-0.5 text-slate-500 dark:text-slate-400">
            Super Admin verifies CAC, Gov ID & NUBAN before portal dashboard access.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="font-mono font-bold text-[#5B21B6] dark:text-violet-400">2. PAYSTACK PLAN</div>
          <div className="mt-1 font-semibold text-slate-900 dark:text-white">
            Billing Status: {isActiveSub ? 'ACTIVE' : user.subscriptionStatus}
          </div>
          <p className="mt-0.5 text-slate-500 dark:text-slate-400">
            Activate monthly plan via Paystack to unlock Create Listing & Photo Uploaders.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="font-mono font-bold text-[#5B21B6] dark:text-violet-400">3. LISTING GATE</div>
          <div className="mt-1 font-semibold text-slate-900 dark:text-white">
            Pre-Live Admin Verification
          </div>
          <p className="mt-0.5 text-slate-500 dark:text-slate-400">
            Every submitted hotel, shortlet, land, or hostel goes through Admin Verification before going live.
          </p>
        </div>
      </div>

      <PartnerSubscriptionPlans />

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              SMART ASSETZ Pre-Live Verification Included on Every Plan
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              All uploaded property photos, land surveys, and hospitality room galleries pass through our Super Admin Verification Gate before going live on the Consumer Marketplace.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/onboarding')}
            className="min-h-[40px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
          >
            Manage NUBAN Settlement
          </button>
          <button
            type="button"
            onClick={() => navigate('/hotel-admin')}
            className="min-h-[40px] rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Open Partner Portal</span>
          </button>
        </div>
      </div>
    </div>
  );
};
