import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Eye,
  EyeOff,
  Gift,
  Info,
  Loader2,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { MobileNetworkCode, VtuDataPlan, VtuServiceType } from '../types/marketplace';
import { formatNaira } from '../utils/marketplace';

const NETWORK_STYLES: Record<
  MobileNetworkCode,
  { badge: string; ring: string; label: string; short: string }
> = {
  MTN: {
    badge: 'bg-[#FFCC00] text-[#1A1A1A]',
    ring: 'border-[#FFCC00] ring-2 ring-[#FFCC00]/40',
    label: 'MTN Nigeria',
    short: 'MTN',
  },
  AIRTEL: {
    badge: 'bg-[#E11D48] text-white',
    ring: 'border-[#E11D48] ring-2 ring-[#E11D48]/35',
    label: 'Airtel Nigeria',
    short: 'Airtel',
  },
  GLO: {
    badge: 'bg-[#059669] text-white',
    ring: 'border-[#059669] ring-2 ring-[#059669]/35',
    label: 'Glo Nigeria',
    short: 'Glo',
  },
  '9MOBILE': {
    badge: 'bg-[#15803D] text-[#FDE047]',
    ring: 'border-[#15803D] ring-2 ring-[#15803D]/35',
    label: '9mobile',
    short: '9mobile',
  },
};

const FALLBACK_PRESETS = [100, 200, 500, 1000, 2000, 5000];

const FALLBACK_NETWORKS: Array<{ code: MobileNetworkCode; label: string }> = [
  { code: 'MTN', label: 'MTN Nigeria' },
  { code: 'AIRTEL', label: 'Airtel Nigeria' },
  { code: 'GLO', label: 'Glo Nigeria' },
  { code: '9MOBILE', label: '9mobile' },
];

export const WalletAndRewardsPanel: React.FC = () => {
  const {
    user,
    wallet,
    walletTransactions,
    referrals,
    referralConfig,
    vtuCatalog,
    pendingReferralCode,
    walletIamNote,
    refreshWallet,
    applyReferralCode,
    claimPendingReferralRewards,
    purchaseAirtimeOrData,
    openAuthModal,
    showToast,
  } = useMarketplace();

  const [hideBalance, setHideBalance] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const applyInputRef = useRef<HTMLInputElement | null>(null);

  // Manual referral code apply state
  const [codeInput, setCodeInput] = useState(() => pendingReferralCode || '');
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeFeedback, setCodeFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [claimBusy, setClaimBusy] = useState(false);

  // Airtime & Data purchase state (used when Admin switches rewardMode to NGN_VTU)
  const [serviceType, setServiceType] = useState<VtuServiceType>('airtime');
  const [network, setNetwork] = useState<MobileNetworkCode>('MTN');
  const [phoneNumber, setPhoneNumber] = useState(() =>
    (user.phone || '').replace(/^\+234/, '0').replace(/\D/g, '').slice(0, 11)
  );
  const [airtimeAmount, setAirtimeAmount] = useState<number>(500);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [purchaseBusy, setPurchaseBusy] = useState(false);
  const [purchaseFeedback, setPurchaseFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const isCoinsMode = referralConfig.rewardMode !== 'NGN_VTU';
  const referrerCoins = referralConfig.referrerRewardCoins || 500;
  const welcomeCoins = referralConfig.refereeBonusCoins || 250;
  const coinToNairaRate = referralConfig.coinToNairaRate || 1;

  const referralCode = wallet?.referralCode || '';
  const referralLink = useMemo(() => {
    if (!referralCode || typeof window === 'undefined') return '';
    return `${window.location.origin}/?ref=${encodeURIComponent(referralCode)}`;
  }, [referralCode]);

  const mySentReferrals = useMemo(
    () => referrals.filter((r) => r.referrerUid === user.id),
    [referrals, user.id]
  );
  const myAppliedReferral = useMemo(
    () => referrals.find((r) => r.refereeUid === user.id),
    [referrals, user.id]
  );

  const networkPlans: VtuDataPlan[] = useMemo(() => {
    const all = vtuCatalog?.dataPlans || [];
    return all.filter((p) => p.network === network);
  }, [vtuCatalog, network]);

  const selectedPlan = useMemo(() => {
    if (serviceType !== 'data') return null;
    return networkPlans.find((p) => p.code === selectedPlanCode) || networkPlans[0] || null;
  }, [serviceType, networkPlans, selectedPlanCode]);

  const coinsBalance = Number(wallet?.coinsBalance || 0);
  const totalCoinsEarned = Number(wallet?.totalCoinsEarned || 0);
  const estimatedNairaValue = Math.round(coinsBalance * coinToNairaRate);

  const orderAmount = serviceType === 'data' ? selectedPlan?.priceNaira || 0 : Number(airtimeAmount || 0);
  const availableBalance = Number(wallet?.balanceNaira || 0);
  const isPhoneValid = /^0[789][01]\d{8}$/.test(phoneNumber.replace(/\D/g, ''));
  const hasEnoughBalance = availableBalance >= orderAmount && orderAmount > 0;
  const vtuConfigured = Boolean(vtuCatalog?.providerConfigured);

  const handleCopy = async (value: string, type: 'code' | 'link') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(type);
      showToast(type === 'code' ? 'Referral code copied!' : 'WhatsApp-ready invite link copied!');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      showToast('Copy failed — please highlight and copy manually.', 'error');
    }
  };

  const handleShare = async () => {
    if (!referralLink) return;
    const text = isCoinsMode
      ? `Join me on Smart Assetz for verified Nigerian land, homes, hostels & shortlets! Use my invite code ${referralCode} to unlock +${welcomeCoins.toLocaleString()} Welcome Smart Coins:`
      : `Join me on Smart Assetz! Verify your account with my code ${referralCode} to earn ${formatNaira(referralConfig.refereeBonusNaira)} welcome credit:`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Smart Assetz · Refer & Earn Smart Coins', text, url: referralLink });
        return;
      } catch {
        // fallback to WhatsApp link
      }
    }
    const waUrl = `https://wa.me/?text=${encodeURIComponent(`${text}\n${referralLink}`)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshWallet();
      showToast('Smart Coins wallet balance refreshed.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleApplyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeFeedback(null);
    setCodeBusy(true);
    try {
      const result = await applyReferralCode(codeInput);
      setCodeFeedback({ tone: result.ok ? 'ok' : 'err', text: result.message });
      if (result.ok) setCodeInput('');
    } catch (err) {
      setCodeFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to apply referral code.',
      });
    } finally {
      setCodeBusy(false);
    }
  };

  const handleClaimPending = async () => {
    setClaimBusy(true);
    try {
      const res = await claimPendingReferralRewards();
      if (!res.credited) {
        const msg =
          res.reason === 'AWAITING_FIRST_BOOKING'
            ? 'Your referral bonus unlocks after your first confirmed booking.'
            : res.reason === 'NO_REFERRAL'
              ? 'No pending referral reward found on this account.'
              : res.reason === 'ALREADY_CREDITED'
                ? 'Your referral bonus has already been credited.'
                : res.reason || 'Nothing to claim yet.';
        showToast(msg, 'info');
      }
    } finally {
      setClaimBusy(false);
    }
  };

  const handleSubmitOrder = async () => {
    setPurchaseFeedback(null);
    setPurchaseBusy(true);
    try {
      const res = await purchaseAirtimeOrData({
        serviceType,
        network,
        phoneNumber: phoneNumber.replace(/\D/g, ''),
        amountNaira: serviceType === 'airtime' ? orderAmount : undefined,
        planCode: serviceType === 'data' ? selectedPlan?.code : undefined,
      });
      setConfirmOpen(false);
      setPurchaseFeedback({ tone: res.ok ? 'ok' : 'err', text: res.message });
    } catch (err) {
      setConfirmOpen(false);
      setPurchaseFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Transaction failed.',
      });
    } finally {
      setPurchaseBusy(false);
    }
  };

  if (!user.isAuthenticated) {
    return (
      <div className="sa-glass-gold relative overflow-hidden rounded-3xl border border-purple-200/80 bg-white p-6 sm:p-10 text-center shadow-lg dark:border-[#F5A800]/30">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3E0A6E] to-[#5B21B6] text-[#FDE047] shadow-lg">
          <Coins className="h-7 w-7" />
        </div>
        <h2 className="mt-4 font-display text-2xl font-extrabold text-[#22063E] dark:text-white">
          Smart Coins Wallet &amp; Refer &amp; Earn
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-purple-100/80">
          Create a free Smart Assetz account to unlock your live Smart Coins wallet, earn{' '}
          <strong className="text-[#5B21B6] dark:text-[#FDE047]">
            +{referrerCoins.toLocaleString()} Smart Coins
          </strong>{' '}
          for every verified friend you invite, and give each friend{' '}
          <strong className="text-[#059669] dark:text-emerald-300">
            +{welcomeCoins.toLocaleString()} Welcome Coins
          </strong>
          .
        </p>
        {pendingReferralCode && (
          <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-xl border border-[#F5A800]/40 bg-[#F5A800]/15 px-3.5 py-2 text-xs font-bold text-amber-900 dark:text-[#FDE047]">
            <Sparkles className="h-3.5 w-3.5" />
            Invite code {pendingReferralCode} is ready to claim!
          </div>
        )}
        <div className="mt-6">
          <button
            type="button"
            onClick={openAuthModal}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-lg shadow-purple-900/30 transition hover:brightness-110"
          >
            <Sparkles className="h-4 w-4 text-[#FDE047]" />
            Sign In / Create Free Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 1. WIREX-STYLE DARK-GLASS SMART COINS WALLET HERO */}
      <div className="relative overflow-hidden rounded-[28px] border border-[#F5A800]/35 bg-gradient-to-br from-[#140429] via-[#2A094F] to-[#120324] p-5 sm:p-7 text-white shadow-[0_24px_70px_rgba(14,3,29,0.65)]">
        {/* Subtle Gold & Violet Light Ribbons */}
        <div className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#F5A800]/18 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-44 w-44 rounded-full bg-[#7C3AED]/25 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-bold text-[#FDE047]">
            <Coins className="h-3.5 w-3.5 text-[#F5A800]" />
            <span>{isCoinsMode ? 'Smart Coins Wallet · LIVE' : 'Smart Assetz Wallet · NGN'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHideBalance((p) => !p)}
              aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
              className="rounded-xl border border-white/12 bg-white/[0.06] p-2 text-purple-200 transition hover:bg-white/15 hover:text-white"
            >
              {hideBalance ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.08] px-3 py-2 text-[11px] font-bold text-white transition hover:bg-white/15 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </div>

        {/* Centered Large Tabular Balance (Wirex Aesthetic) */}
        <div className="relative mt-6 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-purple-200/75">
            {isCoinsMode ? 'Available Smart Coins' : 'Available Reward Balance'}
          </p>
          <div className="mt-1.5 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white tabular-nums">
            {hideBalance
              ? '••••••'
              : isCoinsMode
                ? (
                  <>
                    {coinsBalance.toLocaleString()}
                    <span className="ml-2 text-lg sm:text-xl font-bold text-[#FDE047]">COINS</span>
                  </>
                )
                : formatNaira(availableBalance)}
          </div>
          <p className="mt-1.5 text-xs text-purple-200/80 tabular-nums">
            {isCoinsMode
              ? `Est. future emitting value: ${hideBalance ? '₦••••' : formatNaira(estimatedNairaValue)} (1 Coin = ₦${coinToNairaRate})`
              : `Plus ${coinsBalance.toLocaleString()} Smart Coins accumulated`}
          </p>
        </div>

        {/* Wirex-Style Circular Quick-Action Buttons */}
        <div className="relative mx-auto mt-6 grid max-w-sm grid-cols-4 gap-2 text-center">
          <button
            type="button"
            onClick={() => handleCopy(referralCode, 'code')}
            disabled={!referralCode}
            className="group flex flex-col items-center gap-1.5 disabled:opacity-50"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#1A0533] shadow-lg transition-transform group-hover:scale-105">
              {copiedType === 'code' ? <Check className="h-5 w-5 text-[#059669]" /> : <Copy className="h-5 w-5" />}
            </span>
            <span className="text-[11px] font-semibold text-purple-100">Copy Code</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            disabled={!referralLink}
            className="group flex flex-col items-center gap-1.5 disabled:opacity-50"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F5A800] text-[#1A0533] shadow-lg shadow-amber-500/20 transition-transform group-hover:scale-105">
              <Share2 className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold text-[#FDE047]">WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopy(referralLink, 'link')}
            disabled={!referralLink}
            className="group flex flex-col items-center gap-1.5 disabled:opacity-50"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-lg transition-transform group-hover:scale-105 group-hover:bg-white/20">
              {copiedType === 'link' ? <Check className="h-5 w-5 text-emerald-300" /> : <Gift className="h-5 w-5" />}
            </span>
            <span className="text-[11px] font-semibold text-purple-100">Invite Link</span>
          </button>

          <button
            type="button"
            onClick={() => applyInputRef.current?.focus()}
            className="group flex flex-col items-center gap-1.5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-lg transition-transform group-hover:scale-105 group-hover:bg-white/20">
              <Sparkles className="h-5 w-5 text-[#FDE047]" />
            </span>
            <span className="text-[11px] font-semibold text-purple-100">Claim Code</span>
          </button>
        </div>

        {/* 3-Stat Glass Bar */}
        <div className="relative mt-6 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-black/25 p-3.5 backdrop-blur-sm">
          <div>
            <div className="text-[10px] font-medium text-purple-200/75">Lifetime Coins</div>
            <div className="mt-0.5 text-sm sm:text-base font-extrabold text-[#FDE047] tabular-nums">
              {hideBalance ? '••••' : totalCoinsEarned.toLocaleString()}
            </div>
          </div>
          <div className="border-x border-white/12 px-2 sm:px-3">
            <div className="text-[10px] font-medium text-purple-200/75">Verified Invites</div>
            <div className="mt-0.5 text-sm sm:text-base font-extrabold text-white tabular-nums">
              {mySentReferrals.filter((r) => r.status === 'CREDITED').length}
            </div>
          </div>
          <div className="pl-1 sm:pl-2">
            <div className="text-[10px] font-medium text-purple-200/75">Per Invite</div>
            <div className="mt-0.5 text-sm sm:text-base font-extrabold text-emerald-300 tabular-nums">
              +{referrerCoins.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {walletIamNote && !isCoinsMode && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>{walletIamNote}</p>
        </div>
      )}

      {/* 2. REFER & EARN SMART COINS HUB */}
      <div className="sa-glass-panel rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5A800]/15 text-[#5B21B6] dark:text-[#FDE047]">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Refer &amp; Earn +{referrerCoins.toLocaleString()} Smart Coins
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-purple-200/80">
                Your friend also receives +{welcomeCoins.toLocaleString()} Smart Coins upon{' '}
                {referralConfig.triggerEvent === 'FIRST_VERIFIED_BOOKING'
                  ? 'their first confirmed booking.'
                  : 'verified sign-up.'}
              </p>
            </div>
          </div>
          <span
            className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
              referralConfig.programEnabled
                ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-purple-200'
            }`}
          >
            {referralConfig.programEnabled ? 'Coins Active' : 'Paused'}
          </span>
        </div>

        {/* Shareable Code & WhatsApp Wrapped Invite Link */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#5B21B6]/40 bg-purple-50/70 px-3.5 py-2.5 dark:border-[#F5A800]/40 dark:bg-white/[0.04]">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-purple-200/70">
                Your Personal Code
              </div>
              <div className="font-mono text-base font-extrabold tracking-wider text-[#3E0A6E] dark:text-[#FDE047]">
                {referralCode || 'Syncing...'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(referralCode, 'code')}
              disabled={!referralCode}
              className="inline-flex items-center gap-1 rounded-lg bg-[#5B21B6] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#6D28D9] disabled:opacity-50"
            >
              {copiedType === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedType === 'code' ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy(referralLink, 'link')}
              disabled={!referralLink}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/12"
            >
              {copiedType === 'link' ? <Check className="h-4 w-4 text-[#059669]" /> : <Copy className="h-4 w-4" />}
              {copiedType === 'link' ? 'Copied' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={!referralLink}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 py-3 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" />
              WhatsApp Share
            </button>
          </div>
        </div>

        {/* Apply Referral Code */}
        {!myAppliedReferral ? (
          <form onSubmit={handleApplyCode} className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-white/10">
            <input
              ref={applyInputRef}
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder={`Enter a friend's invite code for +${welcomeCoins} Smart Coins`}
              maxLength={24}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-900 placeholder:normal-case placeholder:font-normal focus:border-[#5B21B6] focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
            />
            <button
              type="submit"
              disabled={codeBusy || !codeInput.trim()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#F5A800] px-4 py-2.5 text-xs font-extrabold text-[#1A0533] transition hover:bg-[#FBBF24] disabled:opacity-50"
            >
              {codeBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Coins className="h-3.5 w-3.5" />}
              Claim Smart Coins
            </button>
          </form>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs dark:border-emerald-500/25 dark:bg-emerald-500/10">
            <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" />
              <span>
                Invite code <strong>{myAppliedReferral.referralCode}</strong> · Status:{' '}
                <strong>{myAppliedReferral.status.replace('_', ' ')}</strong>
              </span>
            </div>
            {myAppliedReferral.status === 'PENDING_VERIFICATION' && (
              <button
                type="button"
                onClick={handleClaimPending}
                disabled={claimBusy}
                className="rounded-lg bg-[#059669] px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-600 disabled:opacity-60"
              >
                {claimBusy ? 'Settling...' : 'Claim Coins Now'}
              </button>
            )}
          </div>
        )}

        {codeFeedback && (
          <p
            className={`mt-2 text-xs font-medium ${
              codeFeedback.tone === 'ok' ? 'text-[#059669] dark:text-emerald-300' : 'text-red-500'
            }`}
          >
            {codeFeedback.text}
          </p>
        )}
      </div>

      {/* 3. CASH & AIRTIME EMITTING STATUS (COINS PHASE) OR LIVE VTU (NGN_VTU PHASE) */}
      {isCoinsMode ? (
        <div className="sa-glass-panel rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3E0A6E] to-[#5B21B6] text-[#FDE047]">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  Cash &amp; Airtime Emitting — Coming Soon
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-purple-200/80">
                  Every Smart Coin you earn today is safely recorded on your verified Smart Assetz account ledger. Once payouts open, you can convert your Smart Coins directly into Naira bank payouts, MTN/Airtel/Glo/9mobile airtime, data bundles, or property inspection discounts.
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg border border-[#F5A800]/35 bg-[#F5A800]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-[#FDE047]">
              Phase 1 · Collecting
            </span>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-purple-200/70">Your Coins</p>
              <p className="mt-0.5 font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                {coinsBalance.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-purple-200/70">Target Conversion</p>
              <p className="mt-0.5 font-display text-lg font-extrabold text-[#059669] dark:text-emerald-300 tabular-nums">
                1 Coin = ₦{coinToNairaRate}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-purple-200/70">Projected Value</p>
              <p className="mt-0.5 font-display text-lg font-extrabold text-[#5B21B6] dark:text-[#FDE047] tabular-nums">
                {formatNaira(estimatedNairaValue)}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="sa-glass-panel rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3E0A6E] text-[#F5A800]">
                {serviceType === 'airtime' ? <Smartphone className="h-4 w-4" /> : <Wifi className="h-4 w-4" />}
              </div>
              <div>
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  Buy Airtime &amp; Data Bundles
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-purple-200/80">
                  Pay directly using your Smart Assetz reward wallet balance.
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-xl bg-purple-100/80 p-1 dark:bg-white/10">
              {(['airtime', 'data'] as VtuServiceType[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setServiceType(mode);
                    setPurchaseFeedback(null);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    serviceType === mode
                      ? 'bg-[#3E0A6E] text-white shadow-xs dark:bg-[#F5A800] dark:text-[#1A0533]'
                      : 'text-slate-700 hover:text-[#3E0A6E] dark:text-purple-100'
                  }`}
                >
                  {mode === 'airtime' ? 'Airtime' : 'Data Bundle'}
                </button>
              ))}
            </div>
          </div>

          {!vtuConfigured && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>Airtime &amp; data orders are safely paused until VTpass keys are configured on the server.</p>
            </div>
          )}

          <div className="mt-4 grid grid-cols-4 gap-2">
            {(vtuCatalog?.networks || FALLBACK_NETWORKS).map((net) => {
              const style = NETWORK_STYLES[net.code];
              const active = network === net.code;
              return (
                <button
                  key={net.code}
                  type="button"
                  onClick={() => {
                    setNetwork(net.code);
                    setSelectedPlanCode('');
                  }}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 transition ${
                    active
                      ? `${style.ring} bg-purple-50/70 dark:bg-white/10`
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-white/15 dark:bg-white/5'
                  }`}
                >
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${style.badge}`}>
                    {style.short}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <input
              id="vtu-phone"
              type="tel"
              inputMode="numeric"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 11))}
              placeholder="Recipient Nigerian phone (08031234567)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold tracking-wider text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
            />
          </div>

          {serviceType === 'airtime' ? (
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(vtuCatalog?.airtimePresetsNaira || FALLBACK_PRESETS).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAirtimeAmount(preset)}
                  className={`rounded-xl border py-2 text-xs font-extrabold tabular-nums transition ${
                    airtimeAmount === preset
                      ? 'border-[#3E0A6E] bg-[#3E0A6E] text-white dark:border-[#F5A800] dark:bg-[#F5A800] dark:text-[#1A0533]'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-purple-50 dark:border-white/15 dark:bg-white/5 dark:text-purple-100'
                  }`}
                >
                  {formatNaira(preset)}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {networkPlans.map((plan) => (
                <button
                  key={plan.code}
                  type="button"
                  onClick={() => setSelectedPlanCode(plan.code)}
                  className={`rounded-xl border p-3 text-left transition ${
                    selectedPlan?.code === plan.code
                      ? 'border-[#5B21B6] bg-purple-50 dark:border-[#F5A800] dark:bg-white/10'
                      : 'border-slate-200 bg-white dark:border-white/15 dark:bg-white/5'
                  }`}
                >
                  <div className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                    {plan.dataVolume}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-purple-200/75">{plan.validity}</div>
                  <div className="mt-1 text-xs font-extrabold text-[#059669] dark:text-emerald-300">
                    {formatNaira(plan.priceNaira)}
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600 dark:text-purple-200/80">
              Total: <strong className="text-slate-900 dark:text-white">{formatNaira(orderAmount)}</strong>
            </span>
            <button
              type="button"
              disabled={!isPhoneValid || !hasEnoughBalance || purchaseBusy || orderAmount <= 0}
              onClick={() => setConfirmOpen(true)}
              className="rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-45 dark:bg-[#F5A800] dark:text-[#1A0533]"
            >
              Recharge Now
            </button>
          </div>
          {purchaseFeedback && (
            <p className={`mt-2 text-xs font-medium ${purchaseFeedback.tone === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
              {purchaseFeedback.text}
            </p>
          )}
        </div>
      )}

      {/* 4. INVITED FRIENDS */}
      <div className="sa-glass-panel rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#5B21B6] dark:text-[#FDE047]" />
            <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              Invited Friends ({mySentReferrals.length})
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-purple-200/75">
            {mySentReferrals.filter((r) => r.status === 'CREDITED').length} Credited
          </span>
        </div>

        {mySentReferrals.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-white/[0.04] dark:text-purple-200/75">
            No friends invited yet. Share your link above on WhatsApp to earn +{referrerCoins.toLocaleString()} Smart Coins per sign-up!
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/10">
            {mySentReferrals.map((ref) => {
              const refCoins = ref.referrerRewardCoins ?? referrerCoins;
              return (
                <div key={ref.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{ref.refereeFirstName}</div>
                    <div className="text-[10.5px] text-slate-500 dark:text-purple-200/70">
                      {ref.createdAt?.slice(0, 10)} · Code {ref.referralCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#059669] dark:text-[#FDE047] tabular-nums">
                      +{ref.rewardMode === 'NGN_VTU' ? formatNaira(ref.referrerRewardNaira) : `${refCoins.toLocaleString()} Coins`}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                        ref.status === 'CREDITED'
                          ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300'
                          : ref.status === 'REJECTED'
                            ? 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                      }`}
                    >
                      {ref.status === 'CREDITED' ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                      {ref.status === 'CREDITED' ? 'Credited' : ref.status === 'REJECTED' ? 'Rejected' : 'Pending'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. SMART COINS & WALLET TRANSACTION LEDGER */}
      <div className="sa-glass-panel rounded-2xl p-4 sm:p-5">
        <h3 className="mb-3 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          Live Cloud Ledger ({walletTransactions.length})
        </h3>

        {walletTransactions.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-white/[0.04] dark:text-purple-200/75">
            No transactions yet. Referral Smart Coins, welcome bonuses, and admin credits appear here in real time.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/10">
            {walletTransactions.map((tx) => {
              const isCredit = tx.direction === 'credit';
              const isCoinTx = tx.currencyUnit === 'COINS' || (tx.coinsAmount ?? 0) > 0;
              return (
                <div key={tx.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        isCredit
                          ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'bg-purple-100 text-[#3E0A6E] dark:bg-white/10 dark:text-[#FDE047]'
                      }`}
                    >
                      {isCredit ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{tx.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-purple-200/75">{tx.description}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Ref: {tx.reference} · {tx.createdAt?.slice(0, 10)}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div
                      className={`font-extrabold tabular-nums ${
                        isCredit ? 'text-[#059669] dark:text-[#FDE047]' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isCredit ? '+' : '−'}
                      {isCoinTx ? `${Number(tx.coinsAmount || 0).toLocaleString()} Coins` : formatNaira(tx.amountNaira)}
                    </div>
                    {typeof tx.coinsBalanceAfter === 'number' && isCoinTx ? (
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        Bal: {tx.coinsBalanceAfter.toLocaleString()} Coins
                      </div>
                    ) : !isCoinTx ? (
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        Bal: {formatNaira(tx.balanceAfterNaira)}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirmation Modal (for NGN_VTU mode) */}
      {confirmOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-purple-200 bg-white p-5 shadow-2xl dark:border-white/15 dark:bg-[#190531]">
            <h4 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              Confirm {serviceType === 'airtime' ? 'Airtime Recharge' : 'Data Bundle'}
            </h4>
            <div className="mt-4 space-y-2 rounded-xl bg-purple-50/80 p-3 text-xs dark:bg-white/5">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-purple-200/75">Network</span>
                <span className="font-bold text-slate-900 dark:text-white">{NETWORK_STYLES[network].label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-purple-200/75">Phone</span>
                <span className="font-bold text-slate-900 dark:text-white">{phoneNumber}</span>
              </div>
              <div className="flex justify-between border-t border-purple-200/60 pt-2 dark:border-white/10">
                <span className="font-semibold text-slate-700 dark:text-purple-100">Debit</span>
                <span className="font-extrabold text-[#5B21B6] dark:text-[#FDE047] tabular-nums">
                  {formatNaira(orderAmount)}
                </span>
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={purchaseBusy}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 dark:border-white/15 dark:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitOrder}
                disabled={purchaseBusy}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#5B21B6] py-2.5 text-xs font-extrabold text-white dark:bg-[#F5A800] dark:text-[#1A0533]"
              >
                {purchaseBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
