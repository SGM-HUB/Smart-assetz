import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatNaira } from '../utils/marketplace';
import { PARTNER_SUBSCRIPTION_PACKAGES } from '../data/partnerMockData';

interface PartnerAccessGateProps {
  portalName: string;
  portalSummary: string;
  children: React.ReactNode;
}

export const PartnerAccessGate: React.FC<PartnerAccessGateProps> = ({
  portalName,
  portalSummary,
  children,
}) => {
  const { user, activePartner, openAuthModal, navigate } = useMarketplace();

  if (user.role === 'ADMIN') {
    return <>{children}</>;
  }

  if (!user.isAuthenticated) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-[#5B21B6] dark:bg-violet-950/50 dark:text-violet-400">
            <Lock className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#5B21B6] dark:text-violet-400">
            Partner Access Protected
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Sign in to Access {portalName}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {portalSummary} Sign in with your verified SMART ASSETZ account and complete Admin KYC approval to unlock your portal dashboard.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={openAuthModal}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#5B21B6] px-5 text-sm font-semibold text-white hover:bg-[#7C3AED]"
            >
              <span>Sign In / Register Partner Account</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Browse Consumer Marketplace
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (user.verificationStatus !== 'VERIFIED') {
    const isPending =
      user.verificationStatus === 'PENDING_KYC' || user.onboardingCompleted;
    const isRejected = user.verificationStatus === 'REJECTED';

    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                  isRejected
                    ? 'bg-red-50 text-red-600 dark:bg-red-950/40'
                    : isPending
                    ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/40'
                    : 'bg-violet-50 text-[#5B21B6] dark:bg-violet-950/40 dark:text-violet-400'
                }`}
              >
                {isRejected ? (
                  <AlertTriangle className="h-6 w-6" />
                ) : isPending ? (
                  <Clock className="h-6 w-6" />
                ) : (
                  <ShieldCheck className="h-6 w-6" />
                )}
              </div>
              <div>
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#5B21B6] dark:text-violet-400">
                  {portalName} · Profile Approval Gate
                </span>
                <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                  {isRejected
                    ? 'Partner KYC Needs Correction'
                    : isPending
                    ? 'Partner Profile Awaiting Super Admin Approval'
                    : 'Complete Partner Onboarding & KYC First'}
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {isRejected
                    ? 'Your submitted CAC or Government ID dossier was flagged by AYSMART Compliance. Update your onboarding details and resubmit for approval.'
                    : isPending
                    ? 'Your corporate CAC details and NUBAN settlement profile are in the Super Admin review queue. Once approved, this dashboard unlocks automatically.'
                    : 'Before opening your Partner Portal dashboard, complete the 3-step CAC, Government ID, and Nigerian NUBAN settlement onboarding for Admin verification.'}
                </p>
              </div>
            </div>

            <span
              className={`rounded-lg px-3 py-1 font-mono text-xs font-bold ${
                isRejected
                  ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                  : isPending
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              STATUS:{' '}
              {isRejected
                ? 'Needs Correction'
                : isPending
                ? 'Pending Admin Review'
                : 'Not Submitted'}
            </span>
          </div>

          {/* Clear 4-stage onboarding roadmap */}
          <div className="mt-6 grid gap-3 sm:grid-cols-4">
            {[
              {
                num: '01',
                title: 'KYC Onboarding',
                desc: 'Business, CAC, Gov ID & NUBAN',
                done: Boolean(user.onboardingCompleted),
              },
              {
                num: '02',
                title: 'Admin Approval',
                desc: 'Super Admin verifies profile',
                done: false,
              },
              {
                num: '03',
                title: 'Paystack Plan',
                desc: 'Subscribe (₦2k–₦5k/mo)',
                done: user.subscriptionStatus === 'ACTIVE',
              },
              {
                num: '04',
                title: 'List & Upload',
                desc: 'Publish verified listings',
                done: false,
              },
            ].map((stage) => (
              <div
                key={stage.num}
                className={`rounded-xl border p-3.5 text-xs ${
                  stage.done
                    ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                    : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#5B21B6] dark:text-violet-400">
                    STEP {stage.num}
                  </span>
                  {stage.done && <CheckCircle2 className="h-4 w-4 text-[#059669]" />}
                </div>
                <div className="mt-1 font-bold text-slate-900 dark:text-white">{stage.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {stage.desc}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#5B21B6] px-5 text-sm font-semibold text-white hover:bg-[#7C3AED]"
            >
              <span>
                {isPending
                  ? 'Review Submitted KYC Dossier'
                  : isRejected
                  ? 'Update & Resubmit KYC'
                  : 'Start Partner KYC Onboarding'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/subscriptions')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <CreditCard className="h-4 w-4 text-[#5B21B6]" />
              <span>View Subscription Plans</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isSubscribed = user.subscriptionStatus === 'ACTIVE';
  const currentPkg =
    PARTNER_SUBSCRIPTION_PACKAGES.find((p) => p.tier === (user.subscriptionTier || activePartner.subscriptionTier)) ||
    PARTNER_SUBSCRIPTION_PACKAGES[0];

  return (
    <>
      {!isSubscribed && (
        <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center dark:border-amber-800 dark:bg-amber-950/30">
            <div className="flex items-start gap-3">
              <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Profile Verified — Paystack Plan Required to List & Upload
                  </span>
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-[#059669] dark:bg-emerald-950 dark:text-emerald-400">
                    KYC APPROVED
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                  Your partner profile is verified! Activate a monthly Paystack subscription (BASIC ₦2,000, STANDARD ₦3,500, or PREMIUM ₦5,000) before adding assets or uploading photos.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/subscriptions')}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap"
            >
              <CreditCard className="h-4 w-4" />
              <span>Subscribe via Paystack</span>
            </button>
          </div>
        </div>
      )}

      {isSubscribed && (
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-2 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/20">
            <div className="flex items-center gap-2 text-[#059669]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="font-semibold">
                Verified Partner · {currentPkg.tier} Plan Active ({formatNaira(currentPkg.monthlyPriceNaira)}/mo)
                {user.subscriptionExpiresAt ? ` · Renews ${user.subscriptionExpiresAt}` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/subscriptions')}
              className="font-semibold text-[#5B21B6] hover:underline dark:text-violet-400"
            >
              Manage Billing
            </button>
          </div>
        </div>
      )}

      {children}
    </>
  );
};
