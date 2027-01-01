import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Coins,
  Gift,
  Loader2,
  PlusCircle,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { getAuthBearerHeaders } from '../services/firebase';
import { fetchAllReferralsAndTransactionsForAdmin } from '../services/firestoreSync';
import {
  ReferralConfig,
  ReferralRecord,
  ReferralTriggerEvent,
  WalletAccount,
  WalletTransaction,
} from '../types/marketplace';
import { formatNaira } from '../utils/marketplace';

export const AdminReferralsPanel: React.FC = () => {
  const {
    allUsers,
    referralConfig,
    updateReferralConfig,
    adminCreditReferral,
    adminAdjustUserCoins,
    showToast,
  } = useMarketplace();

  const [draft, setDraft] = useState<ReferralConfig>(referralConfig);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [wallets, setWallets] = useState<WalletAccount[]>([]);
  const [vtuMode, setVtuMode] = useState<'live' | 'sandbox' | 'unconfigured'>('unconfigured');
  const [creditingId, setCreditingId] = useState<string | null>(null);

  // Manual Smart Coins adjustment form
  const [selectedUid, setSelectedUid] = useState('');
  const [manualUid, setManualUid] = useState('');
  const [adjustDirection, setAdjustDirection] = useState<'credit' | 'debit'>('credit');
  const [adjustAmount, setAdjustAmount] = useState<number>(500);
  const [adjustReason, setAdjustReason] = useState('Super Admin Ambassador Smart Coins Bonus');
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    setDraft(referralConfig);
  }, [referralConfig]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Live direct Cloud Firestore read (works immediately for Super Admin regardless of backend IAM)
      const fsData = await fetchAllReferralsAndTransactionsForAdmin();
      setReferrals(fsData.referrals);
      setTransactions(fsData.transactions);
      setWallets(fsData.wallets);

      // 2. Also query server overview for VTU gateway mode & any server-side status
      try {
        const headers = await getAuthBearerHeaders();
        const resp = await fetch('/api/admin/referrals/overview', { headers });
        if (resp.ok) {
          const data = (await resp.json()) as {
            vtuMode?: 'live' | 'sandbox' | 'unconfigured';
          };
          if (data.vtuMode) setVtuMode(data.vtuMode);
        }
      } catch {
        // Firestore live data is already loaded above
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to load Smart Coins & referrals from Firestore.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const userLookup = useMemo(() => {
    const map = new Map<string, { name: string; email: string; role: string }>();
    allUsers.forEach((u) => {
      map.set(u.uid, {
        name: u.fullName || u.email.split('@')[0] || 'Member',
        email: u.email,
        role: u.role,
      });
    });
    return map;
  }, [allUsers]);

  const walletByUid = useMemo(() => {
    const map = new Map<string, WalletAccount>();
    wallets.forEach((w) => map.set(w.uid, w));
    return map;
  }, [wallets]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateReferralConfig({
        ...draft,
        referrerRewardCoins: Math.max(0, Math.round(Number(draft.referrerRewardCoins) || 0)),
        refereeBonusCoins: Math.max(0, Math.round(Number(draft.refereeBonusCoins) || 0)),
        coinToNairaRate: Math.max(0.1, Number(draft.coinToNairaRate) || 1),
        referrerRewardNaira: Math.max(0, Math.round(Number(draft.referrerRewardNaira) || 0)),
        refereeBonusNaira: Math.max(0, Math.round(Number(draft.refereeBonusNaira) || 0)),
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save referral settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleManualCredit = async (refereeUid: string) => {
    setCreditingId(refereeUid);
    try {
      const res = await adminCreditReferral(refereeUid);
      if (res.credited) {
        await loadOverview();
      } else {
        showToast(res.reason || 'Already credited or unavailable.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not credit referral.', 'error');
    } finally {
      setCreditingId(null);
    }
  };

  const handleAdjustCoins = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUid = (selectedUid || manualUid).trim();
    if (!targetUid) {
      showToast('Select a registered member or paste their UID.', 'error');
      return;
    }
    const magnitude = Math.abs(Math.round(Number(adjustAmount) || 0));
    if (magnitude <= 0) {
      showToast('Enter a positive Smart Coins amount.', 'error');
      return;
    }
    setAdjusting(true);
    try {
      const delta = adjustDirection === 'credit' ? magnitude : -magnitude;
      await adminAdjustUserCoins(
        targetUid,
        delta,
        adjustReason.trim() ||
          (adjustDirection === 'credit' ? 'Super Admin Smart Coins Grant' : 'Super Admin Balance Adjustment')
      );
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to adjust Smart Coins.', 'error');
    } finally {
      setAdjusting(false);
    }
  };

  const totalCirculatingCoins = wallets.reduce((sum, w) => sum + (w.coinsBalance || 0), 0);
  const totalEarnedCoins = wallets.reduce((sum, w) => sum + (w.totalCoinsEarned || 0), 0);
  const pendingCount = referrals.filter((r) => r.status === 'PENDING_VERIFICATION').length;

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-violet-500/20 dark:bg-[#160728]/90">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-violet-200/65">
            Total Referrals
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {referrals.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-violet-500/20 dark:bg-[#160728]/90">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-violet-200/65">
            Pending Unlock
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold tabular-nums text-amber-600 dark:text-[#FDE047]">
            {pendingCount}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-300/60 bg-amber-50/70 p-4 dark:border-[#F5A800]/30 dark:bg-[#24103B]/90">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-[#FDE047]">
            <Coins className="h-3.5 w-3.5" />
            Smart Coins Circulating
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {totalCirculatingCoins.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[10.5px] font-semibold text-slate-500 dark:text-violet-200/65 tabular-nums">
            Lifetime issued: {totalEarnedCoins.toLocaleString()} · Est.{' '}
            {formatNaira(Math.round(totalCirculatingCoins * (draft.coinToNairaRate || 1)))}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-violet-500/20 dark:bg-[#160728]/90">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-violet-200/65">
            Active Reward Engine
          </div>
          <div className="mt-1 font-display text-lg font-extrabold uppercase text-[#5B21B6] dark:text-[#F5A800]">
            {draft.rewardMode === 'NGN_VTU' ? 'NGN + VTU' : 'SMART COINS'}
          </div>
          <div className="mt-0.5 text-[10.5px] font-semibold text-slate-500 dark:text-violet-200/60">
            VTU Gateway:{' '}
            <span className="uppercase">
              {vtuMode === 'sandbox' ? 'PRE-LIVE' : vtuMode}
            </span>
          </div>
        </div>
      </div>

      {/* Smart Coins & Refer-and-Earn Settings Form */}
      <form
        onSubmit={handleSaveConfig}
        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-violet-500/20 dark:bg-[#160728]/90"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-[#5B21B6] dark:text-[#F5A800]" />
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Smart Coins &amp; Refer-and-Earn Configuration
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-violet-200/65">
                Changes save live to Cloud Firestore and update Onboarding, Wallet, and Refer &amp; Earn payouts immediately.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-violet-500/25 dark:bg-white/[0.04] dark:text-violet-100">
            <input
              type="checkbox"
              checked={draft.programEnabled}
              onChange={(e) => setDraft((p) => ({ ...p, programEnabled: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-[#5B21B6]"
            />
            Program Active
          </label>
        </div>

        {/* Phase 1 Smart Coins Primary Row */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-violet-200">
              Reward Engine Mode
            </label>
            <select
              value={draft.rewardMode || 'COINS'}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  rewardMode: e.target.value as ReferralConfig['rewardMode'],
                }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 dark:border-violet-500/30 dark:bg-[#0E031D] dark:text-white"
            >
              <option value="COINS">Smart Coins (Phase 1 — Active Now)</option>
              <option value="NGN_VTU">Direct Naira + Airtime/Data Emitting</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-amber-700 dark:text-[#FDE047]">
              Referrer Reward (Smart Coins)
            </label>
            <input
              type="number"
              min={0}
              max={100000}
              value={draft.referrerRewardCoins}
              onChange={(e) =>
                setDraft((p) => ({ ...p, referrerRewardCoins: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm font-extrabold tabular-nums text-slate-900 dark:border-[#F5A800]/40 dark:bg-[#0E031D] dark:text-[#FDE047]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              New User Welcome Bonus (Coins)
            </label>
            <input
              type="number"
              min={0}
              max={100000}
              value={draft.refereeBonusCoins}
              onChange={(e) =>
                setDraft((p) => ({ ...p, refereeBonusCoins: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-3 py-2 text-sm font-extrabold tabular-nums text-slate-900 dark:border-emerald-500/40 dark:bg-[#0E031D] dark:text-emerald-300"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-violet-200">
              Target Emitting Rate (₦ per Coin)
            </label>
            <input
              type="number"
              min={0.1}
              step={0.1}
              max={1000}
              value={draft.coinToNairaRate}
              onChange={(e) =>
                setDraft((p) => ({ ...p, coinToNairaRate: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold tabular-nums text-slate-900 dark:border-violet-500/30 dark:bg-[#0E031D] dark:text-white"
            />
          </div>
        </div>

        {/* Trigger & Phase 2 Naira / VTU Row */}
        <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-violet-500/15">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-violet-200/80">
              Reward Unlock Trigger
            </label>
            <select
              value={draft.triggerEvent}
              onChange={(e) =>
                setDraft((p) => ({ ...p, triggerEvent: e.target.value as ReferralTriggerEvent }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 dark:border-violet-500/25 dark:bg-[#0E031D] dark:text-white"
            >
              <option value="EMAIL_VERIFIED">Email / Google / OTP Verified</option>
              <option value="FIRST_VERIFIED_BOOKING">First Confirmed Booking</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-violet-200/70">
              Phase 2 Referrer Naira (₦)
            </label>
            <input
              type="number"
              min={0}
              max={50000}
              value={draft.referrerRewardNaira}
              onChange={(e) =>
                setDraft((p) => ({ ...p, referrerRewardNaira: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold tabular-nums dark:border-violet-500/25 dark:bg-[#0E031D] dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-violet-200/70">
              Phase 2 Welcome Naira (₦)
            </label>
            <input
              type="number"
              min={0}
              max={50000}
              value={draft.refereeBonusNaira}
              onChange={(e) =>
                setDraft((p) => ({ ...p, refereeBonusNaira: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold tabular-nums dark:border-violet-500/25 dark:bg-[#0E031D] dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-violet-200/70">
                Min VTU (₦)
              </label>
              <input
                type="number"
                min={50}
                max={5000}
                value={draft.minAirtimeNaira}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, minAirtimeNaira: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm font-bold tabular-nums dark:border-violet-500/25 dark:bg-[#0E031D] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-violet-200/70">
                Max VTU (₦)
              </label>
              <input
                type="number"
                min={500}
                max={100000}
                value={draft.maxAirtimeNaira}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, maxAirtimeNaira: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm font-bold tabular-nums dark:border-violet-500/25 dark:bg-[#0E031D] dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-violet-200/70">
            <ShieldCheck className="h-4 w-4 text-[#059669]" />
            Firestore security rules enforce one-time atomic settlement &amp; block self-referrals.
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#5B21B6] to-[#3E0A6E] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Live Settings
          </button>
        </div>
      </form>

      {/* Manual Smart Coins Credit / Debit Control */}
      <form
        onSubmit={handleAdjustCoins}
        className="rounded-2xl border border-amber-200/80 bg-white p-5 dark:border-[#F5A800]/25 dark:bg-[#160728]/90"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#F5A800]" />
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Direct Smart Coins Grant &amp; Balance Control
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-violet-200/65">
                Credit bonuses or adjust any member&apos;s live Smart Coins wallet directly in Cloud Firestore with full audit ledger entry.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 p-0.5 dark:border-violet-500/25 dark:bg-[#0E031D]">
            <button
              type="button"
              onClick={() => setAdjustDirection('credit')}
              className={`rounded-lg px-3 py-1 text-[11px] font-bold transition-colors ${
                adjustDirection === 'credit'
                  ? 'bg-[#059669] text-white'
                  : 'text-slate-600 dark:text-violet-200/75'
              }`}
            >
              + Credit Coins
            </button>
            <button
              type="button"
              onClick={() => setAdjustDirection('debit')}
              className={`rounded-lg px-3 py-1 text-[11px] font-bold transition-colors ${
                adjustDirection === 'debit'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 dark:text-violet-200/75'
              }`}
            >
              − Debit Coins
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-violet-200">
              Select Registered Member
            </label>
            <select
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-violet-500/30 dark:bg-[#0E031D] dark:text-white"
            >
              <option value="">-- Pick a user ({allUsers.length} registered) --</option>
              {allUsers.map((u) => {
                const w = walletByUid.get(u.uid);
                return (
                  <option key={u.uid} value={u.uid}>
                    {u.fullName || u.email} ({u.email}) · {(w?.coinsBalance ?? 0).toLocaleString()} Coins
                  </option>
                );
              })}
            </select>
            {!selectedUid && (
              <input
                type="text"
                value={manualUid}
                onChange={(e) => setManualUid(e.target.value)}
                placeholder="Or paste Firebase User UID directly..."
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-violet-500/25 dark:bg-[#0E031D] dark:text-white"
              />
            )}
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-violet-200">
              Smart Coins Amount
            </label>
            <input
              type="number"
              min={1}
              max={1000000}
              value={adjustAmount}
              onChange={(e) => setAdjustAmount(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-extrabold tabular-nums text-slate-900 dark:border-violet-500/30 dark:bg-[#0E031D] dark:text-[#FDE047]"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {[250, 500, 1000, 2500].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAdjustAmount(preset)}
                  className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100 dark:border-violet-500/25 dark:text-violet-200 dark:hover:bg-white/10"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-violet-200">
              Audit Reason / Note
            </label>
            <input
              type="text"
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="e.g. Early Adopter Bonus"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-violet-500/30 dark:bg-[#0E031D] dark:text-white"
            />
            <button
              type="submit"
              disabled={adjusting}
              className={`mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white disabled:opacity-60 ${
                adjustDirection === 'credit'
                  ? 'bg-[#059669] hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {adjusting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlusCircle className="h-3.5 w-3.5" />
              )}
              {adjustDirection === 'credit'
                ? `Credit +${Math.abs(adjustAmount || 0).toLocaleString()} Coins`
                : `Debit −${Math.abs(adjustAmount || 0).toLocaleString()} Coins`}
            </button>
          </div>
        </div>
      </form>

      {/* Referral Attribution Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-violet-500/20 dark:bg-[#160728]/90">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
            Live Referral Attribution Queue ({referrals.length})
          </h3>
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-violet-500/25 dark:text-violet-200 dark:hover:bg-white/5"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            Refresh Live Data
          </button>
        </div>

        {referrals.length === 0 ? (
          <p className="py-5 text-center text-xs text-slate-500 dark:text-violet-200/60">
            No referrals recorded yet in Firestore. Share any member&apos;s invite link to see live entries here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10.5px] font-bold uppercase text-slate-500 dark:border-violet-500/20 dark:text-violet-200/60">
                  <th className="py-2 pr-3">New Member (Referee)</th>
                  <th className="py-2 pr-3">Referrer Code</th>
                  <th className="py-2 pr-3">Smart Coins Reward</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-violet-500/15">
                {referrals.map((r) => {
                  const refCoins = r.referrerRewardCoins ?? draft.referrerRewardCoins;
                  const welcomeCoins = r.refereeBonusCoins ?? draft.refereeBonusCoins;
                  return (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">
                        {r.refereeFirstName}
                        <div className="text-[10px] font-normal text-slate-400">
                          {r.createdAt?.slice(0, 10)} · {userLookup.get(r.refereeUid)?.email || r.refereeUid.slice(0, 10)}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#5B21B6] dark:text-[#F5A800]">
                        {r.referralCode}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        <span className="font-bold text-amber-700 dark:text-[#FDE047]">
                          +{refCoins.toLocaleString()} / +{welcomeCoins.toLocaleString()} Coins
                        </span>
                        {r.rewardMode === 'NGN_VTU' && (
                          <div className="text-[10px] text-slate-400">
                            {formatNaira(r.referrerRewardNaira)} / {formatNaira(r.refereeBonusNaira)}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            r.status === 'CREDITED'
                              ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-amber-50 text-amber-700 dark:bg-[#F5A800]/15 dark:text-[#FDE047]'
                          }`}
                        >
                          {r.status === 'CREDITED' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {r.status !== 'CREDITED' ? (
                          <button
                            type="button"
                            onClick={() => void handleManualCredit(r.refereeUid)}
                            disabled={creditingId === r.refereeUid}
                            className="rounded-lg bg-[#059669] px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            {creditingId === r.refereeUid ? 'Crediting...' : 'Approve & Credit Coins'}
                          </button>
                        ) : (
                          <span className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-300">
                            Settled
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Member Smart Coins Wallets + Recent Ledger */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-violet-500/20 dark:bg-[#160728]/90">
          <div className="mb-3 flex items-center gap-2">
            <Coins className="h-4 w-4 text-[#F5A800]" />
            <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              Live Member Smart Coins Wallets ({wallets.length})
            </h3>
          </div>
          {wallets.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500 dark:text-violet-200/60">
              No Smart Coins wallets initialized yet.
            </p>
          ) : (
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-violet-500/15">
              {wallets
                .slice()
                .sort((a, b) => (b.coinsBalance || 0) - (a.coinsBalance || 0))
                .map((w) => {
                  const info = userLookup.get(w.uid);
                  return (
                    <div key={w.uid} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900 dark:text-white">
                          {info?.name || w.uid.slice(0, 12)}
                        </div>
                        <div className="truncate text-[10.5px] text-slate-500 dark:text-violet-200/60">
                          {info?.email || w.uid} · <span className="font-mono">{w.referralCode}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right tabular-nums">
                          <div className="font-extrabold text-amber-700 dark:text-[#FDE047]">
                            {(w.coinsBalance || 0).toLocaleString()} Coins
                          </div>
                          {w.balanceNaira > 0 && (
                            <div className="text-[10px] text-emerald-600 dark:text-emerald-300">
                              {formatNaira(w.balanceNaira)}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUid(w.uid);
                            setManualUid(w.uid);
                          }}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-50 dark:border-violet-500/25 dark:text-violet-200 dark:hover:bg-white/10"
                        >
                          Select
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-violet-500/20 dark:bg-[#160728]/90">
          <div className="mb-3 flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#5B21B6] dark:text-[#F5A800]" />
            <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              Recent Smart Coins &amp; Wallet Ledger ({transactions.length})
            </h3>
          </div>
          {transactions.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500 dark:text-violet-200/60">
              No wallet or Smart Coins transactions recorded yet.
            </p>
          ) : (
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-violet-500/15">
              {transactions.slice(0, 25).map((tx) => {
                const isCoins = tx.currencyUnit === 'COINS' || (tx.coinsAmount ?? 0) > 0;
                const amountDisplay = isCoins
                  ? `${(tx.coinsAmount ?? 0).toLocaleString()} Coins`
                  : formatNaira(tx.amountNaira);
                return (
                  <div key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          tx.direction === 'credit'
                            ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                        }`}
                      >
                        {tx.direction === 'credit' ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900 dark:text-white">
                          {tx.title}
                        </div>
                        <div className="truncate text-[10.5px] text-slate-500 dark:text-violet-200/60">
                          {tx.reference} · {tx.status} · {tx.createdAt?.slice(0, 10)}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-extrabold tabular-nums ${
                        tx.direction === 'credit'
                          ? isCoins
                            ? 'text-amber-700 dark:text-[#FDE047]'
                            : 'text-[#059669]'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {tx.direction === 'credit' ? '+' : '−'}
                      {amountDisplay}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
