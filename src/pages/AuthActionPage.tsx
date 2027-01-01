import React, { useEffect, useState } from 'react';
import {
  applyActionCode,
  confirmPasswordReset,
  verifyPasswordResetCode,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { auth } from '../services/firebase';
import { useMarketplace } from '../context/MarketplaceContext';
import { BrandLogo } from '../components/BrandLogo';

type ActionMode = 'resetPassword' | 'verifyEmail' | 'recoverEmail' | '';

export const AuthActionPage: React.FC = () => {
  const { navigate, openAuthModal, refreshEmailVerificationStatus } = useMarketplace();

  const [mode, setMode] = useState<ActionMode>('');
  const [oobCode, setOobCode] = useState('');
  const [continueUrl, setContinueUrl] = useState('/account');

  const [status, setStatus] = useState<'loading' | 'ready' | 'submitting' | 'success' | 'error'>('loading');
  const [accountEmail, setAccountEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qMode = (params.get('mode') || '') as ActionMode;
    const qCode = (params.get('oobCode') || '').trim();
    const qContinue = (params.get('continueUrl') || '').trim();

    setMode(qMode);
    setOobCode(qCode);
    if (qContinue.startsWith('/')) {
      setContinueUrl(qContinue);
    }

    if (!qCode || !qMode) {
      setStatus('error');
      setErrorMsg('This verification link is incomplete or has already expired. Please request a fresh link inside Sign In.');
      return;
    }

    let cancelled = false;

    const verify = async () => {
      try {
        if (qMode === 'resetPassword') {
          const email = await verifyPasswordResetCode(auth, qCode);
          if (cancelled) return;
          setAccountEmail(email);
          setStatus('ready');
        } else if (qMode === 'verifyEmail') {
          await applyActionCode(auth, qCode);
          if (cancelled) return;
          await refreshEmailVerificationStatus().catch(() => {});
          setStatus('success');
        } else {
          setStatus('error');
          setErrorMsg('Unsupported account action link. Return to your account settings to continue.');
        }
      } catch {
        if (cancelled) return;
        setStatus('error');
        setErrorMsg('This link has expired or was already used. Request a fresh link to proceed.');
      }
    };

    void verify();

    return () => {
      cancelled = true;
    };
  }, [refreshEmailVerificationStatus]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Re-enter both fields carefully.');
      return;
    }

    setStatus('submitting');
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setStatus('success');
    } catch {
      setStatus('ready');
      setErrorMsg('Unable to update password — this link may have expired. Request a new password reset.');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="sa-glass-panel overflow-hidden rounded-[28px]">
        <div className="border-b-2 border-[#F5A800] bg-[#3E0A6E]/80 px-6 py-5 backdrop-blur-xl">
          <BrandLogo size="sm" inverted />
        </div>

        <div className="p-6 sm:p-7">
          {status === 'loading' && (
            <div className="py-8 text-center">
              <RefreshCw className="mx-auto h-8 w-8 animate-spin text-[#5B21B6] dark:text-[#F5A800]" />
              <h1 className="mt-4 font-display text-lg font-extrabold text-[#1D0636] dark:text-white">
                Verifying security link...
              </h1>
              <p className="mt-1 text-xs text-slate-600 dark:text-purple-200/80">
                Validating your request with SMART ASSETZ authentication.
              </p>
            </div>
          )}

          {status === 'error' && (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-xl font-extrabold text-[#1D0636] dark:text-white">
                Link Expired or Invalid
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-purple-200/80">
                {errorMsg}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    navigate('/');
                    openAuthModal();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#3E0A6E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#5B21B6]"
                >
                  <span>Sign In / Reset Password</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {(status === 'ready' || status === 'submitting') && mode === 'resetPassword' && (
            <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBE2FA] text-[#3E0A6E]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="font-display text-lg font-extrabold text-[#1D0636] dark:text-white">
                    Choose New Password
                  </h1>
                  {accountEmail && (
                    <p className="text-xs text-slate-500 dark:text-purple-200/75">{accountEmail}</p>
                  )}
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200">
                  {errorMsg}
                </div>
              )}

              <div>
                <label
                  htmlFor="reset-new-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-purple-100"
                >
                  New Password (minimum 8 characters)
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new strong password"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-[#1D0636] outline-none focus:border-[#5B21B6] dark:border-purple-700 dark:bg-[#120524] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((prev) => !prev)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-purple-100"
                >
                  Confirm New Password
                </label>
                <input
                  id="reset-confirm-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#1D0636] outline-none focus:border-[#5B21B6] dark:border-purple-700 dark:bg-[#120524] dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={status === 'submitting'}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3E0A6E] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#5B21B6] disabled:opacity-60"
              >
                <span>{status === 'submitting' ? 'Saving New Password...' : 'Save New Password'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {status === 'success' && (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/50 dark:text-emerald-300">
                {mode === 'verifyEmail' ? (
                  <MailCheck className="h-6 w-6" />
                ) : (
                  <CheckCircle2 className="h-6 w-6" />
                )}
              </div>
              <h1 className="mt-4 font-display text-xl font-extrabold text-[#1D0636] dark:text-white">
                {mode === 'verifyEmail' ? 'Email Address Verified!' : 'Password Updated Successfully'}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-purple-200/80">
                {mode === 'verifyEmail'
                  ? 'Your SMART ASSETZ account is now verified for bookings, partner portals, and Smart Coins.'
                  : 'Your new password is active. Sign in now to access your bookings, wallet, and portals.'}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    navigate(continueUrl || '/account');
                    if (mode === 'resetPassword') {
                      openAuthModal();
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#3E0A6E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#5B21B6]"
                >
                  <span>{mode === 'verifyEmail' ? 'Continue to Account' : 'Sign In Now'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
