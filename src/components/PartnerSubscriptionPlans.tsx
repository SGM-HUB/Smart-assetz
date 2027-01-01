import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { PARTNER_SUBSCRIPTION_PACKAGES } from '../data/partnerMockData';
import { formatNaira } from '../utils/marketplace';
import { PartnerSubscriptionTier } from '../types/marketplace';

interface PartnerSubscriptionPlansProps {
  compactHeader?: boolean;
  onSelectTier?: (tier: PartnerSubscriptionTier) => void;
}

export const PartnerSubscriptionPlans: React.FC<PartnerSubscriptionPlansProps> = ({
  compactHeader = false,
  onSelectTier,
}) => {
  const {
    user,
    activePartner,
    initializePaystackSubscription,
    verifyPaystackSubscription,
    openAuthModal,
    navigate,
    showToast,
    currency,
    formatPrice,
  } = useMarketplace();

  const [loadingTier, setLoadingTier] = useState<PartnerSubscriptionTier | null>(null);
  const [verifyingRef, setVerifyingRef] = useState(false);
  const [manualRef, setManualRef] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [paystackMode, setPaystackMode] = useState<'test' | 'live'>('test');
  const [pendingCheckout, setPendingCheckout] = useState<{
    tier: PartnerSubscriptionTier;
    authorizationUrl: string;
    reference: string;
    amountNaira: number;
    mode: 'live' | 'test_api';
  } | null>(null);

  const isVerifiedKyc = user.role === 'ADMIN' || user.verificationStatus === 'VERIFIED';
  const isSubscriptionActive = user.role === 'ADMIN' || user.subscriptionStatus === 'ACTIVE';
  const activeTier = user.subscriptionTier || activePartner.subscriptionTier;
  const isTestMode = paystackMode === 'test';

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { paystackMode?: string } | null) => {
        if (!active || !data) return;
        setPaystackMode(data.paystackMode === 'live' ? 'live' : 'test');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Auto-verify when returning from Paystack callback (?reference=... or ?trxref=...)
  useEffect(() => {
    if (typeof window === 'undefined' || !user.isAuthenticated) return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('reference') || params.get('trxref');
    if (!ref) return;

    let cancelled = false;
    setVerifyingRef(true);
    setManualRef(ref);
    verifyPaystackSubscription(ref)
      .then((res) => {
        if (cancelled) return;
        setPendingCheckout(null);
        const cleanUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, '', cleanUrl);
        if (onSelectTier) onSelectTier(res.tier);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to verify Paystack callback reference.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setVerifyingRef(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.isAuthenticated]);

  const handlePaystackCheckout = async (tier: PartnerSubscriptionTier) => {
    setErrorMsg('');
    if (!user.isAuthenticated) {
      openAuthModal();
      return;
    }
    if (!isTestMode && !isVerifiedKyc) {
      setErrorMsg('Your Partner KYC profile must be approved by Super Admin before live billing.');
      return;
    }

    setLoadingTier(tier);
    try {
      const callbackUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}/subscriptions`
          : undefined;
      const checkout = await initializePaystackSubscription(tier, callbackUrl);
      setPendingCheckout({
        tier,
        authorizationUrl: checkout.authorizationUrl,
        reference: checkout.reference,
        amountNaira: checkout.amountNaira,
        mode: checkout.mode,
      });
      setManualRef(checkout.reference);
      showToast(
        `Paystack checkout ready for ${tier}. Complete payment on Paystack and click Verify Payment.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to initialize Paystack checkout.'
      );
    } finally {
      setLoadingTier(null);
    }
  };

  const handleVerifyPayment = async (
    refOverride?: string,
    tierOverride?: PartnerSubscriptionTier
  ) => {
    const refToCheck = (refOverride || manualRef || pendingCheckout?.reference || '').trim();
    if (!refToCheck) {
      setErrorMsg('Enter or initialize a Paystack payment reference first.');
      return;
    }
    setErrorMsg('');
    setVerifyingRef(true);
    try {
      const res = await verifyPaystackSubscription(
        refToCheck,
        tierOverride || pendingCheckout?.tier
      );
      setPendingCheckout(null);
      if (onSelectTier) onSelectTier(res.tier);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Paystack verification failed.');
    } finally {
      setVerifyingRef(false);
    }
  };

  return (
    <section
      aria-label="Partner Subscription Packages"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#3E0A6E] dark:text-violet-400">
            PAYSTACK PARTNER SUITE BILLING
          </p>
          <h2
            className={`mt-1 font-display font-extrabold text-slate-900 dark:text-white ${
              compactHeader ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
            }`}
          >
            Choose Your Monthly Partner Package
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Activate Basic, Standard, or Premium via Paystack to unlock asset publishing and direct photo uploads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-[#059669] dark:border-emerald-900 dark:bg-emerald-950/30">
            <ShieldCheck className="h-4 w-4" />
            <span>Secured by Paystack NGN</span>
          </div>
        </div>
      </div>

      {!isVerifiedKyc && user.isAuthenticated && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Complete Partner Onboarding &amp; Super Admin KYC approval before live production publishing.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/onboarding')}
            className="rounded-lg bg-[#3E0A6E] px-3 py-1.5 font-semibold text-white hover:bg-[#5B21B6]"
          >
            Go to Onboarding KYC
          </button>
        </div>
      )}

      {pendingCheckout && (
        <div className="mt-5 rounded-2xl border border-[#3E0A6E]/30 bg-violet-50/70 p-4 dark:border-violet-700/50 dark:bg-violet-950/30">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Paystack Checkout Ready · {pendingCheckout.tier} ({formatNaira(pendingCheckout.amountNaira)}/mo)
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Reference:{' '}
                <span className="font-mono font-bold text-[#3E0A6E] dark:text-violet-300">
                  {pendingCheckout.reference}
                </span>
                . Complete payment on Paystack, then click Verify Payment.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={pendingCheckout.authorizationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 text-xs font-semibold text-white hover:bg-[#5B21B6]"
              >
                <span>Open Paystack Checkout</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                disabled={verifyingRef}
                onClick={() =>
                  void handleVerifyPayment(pendingCheckout.reference, pendingCheckout.tier)
                }
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#059669] px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {verifyingRef ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>Verify Payment</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          {errorMsg}
        </p>
      )}

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {PARTNER_SUBSCRIPTION_PACKAGES.map((pkg) => {
          const isCurrentActive = isSubscriptionActive && activeTier === pkg.tier;
          const isStandard = pkg.tier === 'STANDARD';
          const isPremium = pkg.tier === 'PREMIUM';
          const isBusy = loadingTier === pkg.tier;

          return (
            <div
              key={pkg.tier}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                isCurrentActive
                  ? 'border-[#059669] bg-emerald-50/40 dark:border-emerald-700 dark:bg-emerald-950/20'
                  : isStandard
                  ? 'border-[#3E0A6E] bg-violet-50/30 dark:border-violet-600 dark:bg-violet-950/20'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold tracking-wider text-[#3E0A6E] dark:text-violet-400">
                    {pkg.tier}
                  </span>
                  {isCurrentActive ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2 py-0.5 text-[11px] font-semibold text-white">
                      <CheckCircle2 className="h-3 w-3" />
                      Active Plan
                    </span>
                  ) : isStandard ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#3E0A6E] px-2 py-0.5 text-[11px] font-semibold text-white">
                      <Sparkles className="h-3 w-3" />
                      Most Popular
                    </span>
                  ) : isPremium ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
                      <ShieldCheck className="h-3 w-3" />
                      Express SLA
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {pkg.name}
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {pkg.tagline}
                </p>

                <div className="mt-4 border-y border-slate-200/80 py-3 dark:border-slate-800">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {formatPrice(pkg.monthlyPriceNaira)}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      / month
                    </span>
                  </div>
                  {currency !== 'NGN' && (
                    <div className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                      Paystack bills {formatNaira(pkg.monthlyPriceNaira)} / mo
                    </div>
                  )}
                </div>

                <div className="mt-3 space-y-1 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {pkg.listingQuotaLabel}
                  </div>
                  <div className="text-[11px] font-medium text-[#059669]">
                    {pkg.verificationSla}
                  </div>
                </div>

                <ul className="mt-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  {pkg.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isBusy || (!isTestMode && !isVerifiedKyc && user.isAuthenticated)}
                onClick={() => void handlePaystackCheckout(pkg.tier)}
                className={`mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                  isCurrentActive
                    ? 'border border-[#059669] bg-white text-[#059669] hover:bg-emerald-50 dark:bg-slate-900'
                    : isStandard
                    ? 'bg-[#3E0A6E] text-white hover:bg-[#5B21B6]'
                    : 'bg-slate-900 text-white hover:bg-[#3E0A6E] dark:bg-white dark:text-slate-900 dark:hover:bg-violet-500 dark:hover:text-white'
                }`}
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CreditCard className="h-3.5 w-3.5" />
                )}
                <span>
                  {isCurrentActive
                    ? `Renew ${pkg.tier} (${formatNaira(pkg.monthlyPriceNaira)}/mo)`
                    : `Pay via Paystack · ${formatNaira(pkg.monthlyPriceNaira)}/mo`}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Verify existing Paystack transaction reference */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950">
        <div className="text-xs">
          <div className="font-bold text-slate-900 dark:text-white">
            Already paid on Paystack?
          </div>
          <div className="text-slate-500 dark:text-slate-400">
            Paste your Paystack transaction reference to confirm and unlock listing uploads immediately.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            aria-label="Paystack transaction reference"
            value={manualRef}
            onChange={(e) => setManualRef(e.target.value)}
            placeholder="SA-SUB-STANDARD-..."
            className="h-9 w-56 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <button
            type="button"
            disabled={verifyingRef || !manualRef.trim()}
            onClick={() => void handleVerifyPayment()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {verifyingRef ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            <span>Verify Reference</span>
          </button>
        </div>
      </div>
    </section>
  );
};
