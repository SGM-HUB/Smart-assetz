import React, { useEffect, useState } from 'react';
import {
  browserLocalPersistence,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
} from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { auth, googleProvider } from '../services/firebase';
import { setCachedWorkspaceToken } from '../services/googleWorkspace';
import { isBiometricSupported } from '../utils/biometrics';
import { BrandLogo } from './BrandLogo';
import { LiveCinematicBackdrop } from './LiveCinematicBackdrop';
import { canAccessWebAdminPortal } from '../utils/appRuntime';

const formatAccountAuthError = (err: unknown): string => {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = String((err as { code?: string }).code);
    switch (code) {
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Please sign in instead.';
      case 'auth/invalid-email':
        return 'Enter a valid email address.';
      case 'auth/weak-password':
        return 'Password must be at least 8 characters long.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Incorrect email or password. Check your details and try again.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Wait a moment before retrying.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'Sign-in window was closed before completing.';
      case 'auth/popup-blocked':
        return 'Pop-up was blocked by your browser. Allow pop-ups for this site and try again.';
      case 'auth/unauthorized-domain':
        return 'Sign-in is temporarily unavailable on this web address. Please contact SMART ASSETZ support.';
      case 'auth/operation-not-allowed':
        return 'This sign-in method is currently unavailable. Please use Email & Password or Google sign-in.';
      case 'auth/network-request-failed':
        return 'Connection interrupted while verifying your account. Tap Sign in again, or open the app in your main browser.';
      case 'permission-denied':
        return 'Could not complete profile sync right now. Check your email verification link or tap Retry.';
      default:
        break;
    }
  }
  return err instanceof Error ? err.message : 'Unable to complete sign-in right now.';
};

export const AuthModal: React.FC = () => {
  const {
    user,
    isAuthModalOpen,
    closeAuthModal,
    pending2fa,
    rememberedAccount,
    registerWithEmailPassword,
    pendingReferralCode,
    referralConfig,
    applyReferralCode,
    loginWithEmailPassword,
    loginWithApple,
    loginWithFacebook,
    syncGoogleAuthUser,
    sendVerificationOtpAndLink,
    verifyEmailOtpCode,
    refreshEmailVerificationStatus,
    requestPasswordReset,
    unlockWithBiometrics,
    clearRememberedDevice,
    logoutUser,
    showToast,
    navigate,
  } = useMarketplace();

  const [authTab, setAuthTab] = useState<'signin' | 'signup' | 'reset'>(() =>
    rememberedAccount ? 'signin' : 'signup'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [referralCodeInput, setReferralCodeInput] = useState(() => pendingReferralCode || '');
  const [showReferralInput, setShowReferralInput] = useState(() => Boolean(pendingReferralCode));
  const [rememberMe, setRememberMe] = useState(true);
  const [otpCode, setOtpCode] = useState('');
  const [otpHint, setOtpHint] = useState('');
  const [resetSentMsg, setResetSentMsg] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const needsVerificationOr2fa =
    pending2fa || (user.isAuthenticated && !user.emailVerified && !user.emailOtpVerified);
  const biometricReady =
    !user.isAuthenticated &&
    Boolean(rememberedAccount?.biometricReady) &&
    isBiometricSupported();

  useEffect(() => {
    setErrorMsg('');
    if (rememberedAccount?.email && !email) {
      setEmail(rememberedAccount.email);
    }
    if (pendingReferralCode && !referralCodeInput) {
      setReferralCodeInput(pendingReferralCode);
      setShowReferralInput(true);
    }
  }, [isAuthModalOpen, needsVerificationOr2fa, rememberedAccount, pendingReferralCode]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  if (!isAuthModalOpen) return null;

  const welcomeCoins = referralConfig.refereeBonusCoins || 250;

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Enter both your email address and password.');
      return;
    }
    setIsBusy(true);
    try {
      const res = await loginWithEmailPassword(email, password, rememberMe);
      if (res.requires2fa) {
        setCooldownSec(60);
        setOtpHint(`A 6-digit 2FA security code has been prepared for ${email.trim().toLowerCase()}.`);
      }
    } catch (err) {
      const msg = formatAccountAuthError(err);
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResetSentMsg('');
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Enter the email address registered on your Smart Assetz account.');
      return;
    }
    setIsBusy(true);
    try {
      await requestPasswordReset(email);
      setResetSentMsg(
        `A password reset link has been emailed to ${email.trim().toLowerCase()}. Open your inbox (or spam folder) and click the link.`
      );
    } catch (err) {
      const msg = formatAccountAuthError(err);
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleBiometricSignIn = async () => {
    setErrorMsg('');
    setIsBusy(true);
    try {
      const ok = await unlockWithBiometrics();
      if (!ok) {
        setAuthTab('signin');
        if (rememberedAccount?.email) {
          setEmail(rememberedAccount.email);
        }
        setErrorMsg(
          'Biometric identity verified! Enter your password or use Google once to refresh your signed-out session.'
        );
      }
    } catch (err) {
      setErrorMsg(formatAccountAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const passwordChecks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
  };
  const passwordValid =
    passwordChecks.minLength &&
    passwordChecks.hasUpper &&
    passwordChecks.hasLower &&
    passwordChecks.hasNumber;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    if (!passwordChecks.minLength) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    if (!passwordChecks.hasUpper || !passwordChecks.hasLower || !passwordChecks.hasNumber) {
      setErrorMsg('Password needs 1 uppercase letter, 1 lowercase letter, and 1 number (symbols are optional).');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Check both password fields.');
      return;
    }

    setIsBusy(true);
    try {
      const res = await registerWithEmailPassword({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: '',
        intent: 'Buyer/Tenant',
        partnerCategories: [],
      });
      if (referralCodeInput.trim()) {
        await applyReferralCode(referralCodeInput.trim()).catch(() => {});
      }
      setCooldownSec(res.emailDispatched === false ? 0 : 60);
      if (res.otpChannel === 'link_failed' || res.emailDispatched === false) {
        setOtpHint('');
        setErrorMsg(
          res.reason ||
            'Account created, but we could not dispatch your verification email yet. Tap Resend Code below.'
        );
        showToast(res.reason || 'Tap Resend Code to dispatch your verification email.', 'error');
      } else if (res.otpChannel === 'email_otp') {
        setOtpHint(`A 6-digit verification code and confirmation link were sent to ${email.trim().toLowerCase()}.`);
        showToast('Account created! Verify your email to activate your account.', 'info');
      } else {
        setOtpHint(
          `A verification link has been sent to ${email.trim().toLowerCase()}. Open your inbox (or Spam folder), click the link, then tap "Check Email Link".`
        );
        showToast('Account created! Check your inbox for the verification link.', 'info');
      }
    } catch (err) {
      const msg = formatAccountAuthError(err);
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      if (referralCodeInput.trim()) {
        try {
          window.localStorage.setItem('sa_pending_referral_code', referralCodeInput.trim().toUpperCase());
        } catch {
          // ignore
        }
      }
      await setPersistence(auth, browserLocalPersistence);
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken ?? null;
      setCachedWorkspaceToken(accessToken);
      await syncGoogleAuthUser(result.user, accessToken, 'Buyer/Tenant');
    } catch (err) {
      const friendlyMessage = formatAccountAuthError(err);
      setErrorMsg(friendlyMessage);
      showToast(friendlyMessage, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAppleSignIn = async () => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      if (referralCodeInput.trim()) {
        try {
          window.localStorage.setItem('sa_pending_referral_code', referralCodeInput.trim().toUpperCase());
        } catch {
          // ignore
        }
      }
      await loginWithApple('Buyer/Tenant');
    } catch (err) {
      const friendlyMessage = formatAccountAuthError(err);
      setErrorMsg(friendlyMessage);
      showToast(friendlyMessage, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleFacebookSignIn = async () => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      if (referralCodeInput.trim()) {
        try {
          window.localStorage.setItem('sa_pending_referral_code', referralCodeInput.trim().toUpperCase());
        } catch {
          // ignore
        }
      }
      await loginWithFacebook('Buyer/Tenant');
    } catch (err) {
      const friendlyMessage = formatAccountAuthError(err);
      setErrorMsg(friendlyMessage);
      showToast(friendlyMessage, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (otpCode.trim().length !== 6) {
      setErrorMsg('Enter the 6-digit verification code.');
      return;
    }
    setIsBusy(true);
    try {
      await verifyEmailOtpCode(otpCode);
      setOtpCode('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Verification failed.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleResendOtp = async () => {
    setErrorMsg('');
    setIsBusy(true);
    try {
      const res = await sendVerificationOtpAndLink();
      if (res.emailDispatched === false || res.channel === 'link_failed') {
        setCooldownSec(0);
        setOtpHint('');
        setErrorMsg(
          res.reason || 'Could not dispatch verification link right now. Please try again shortly.'
        );
        showToast(res.reason || 'Verification email could not be dispatched.', 'error');
        return;
      }
      setCooldownSec(res.cooldownSec || 60);
      setOtpHint(
        res.channel === 'email_otp'
          ? `New 6-digit verification code and link sent to ${user.email}.`
          : `Verification link re-sent to ${user.email}. Click it in your inbox (or Spam), then tap "Check Email Link".`
      );
      showToast('Verification email dispatched.', 'info');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resend code right now.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCheckEmailLinkStatus = async () => {
    setErrorMsg('');
    setIsBusy(true);
    try {
      const verified = await refreshEmailVerificationStatus();
      if (verified) {
        closeAuthModal();
      } else {
        setErrorMsg(
          'Your email is not verified yet. Open the email in your inbox and click the confirmation link first.'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not refresh verification status.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSignOut = async () => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      await logoutUser();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#090214] p-3 sm:p-4 text-white"
    >
      <LiveCinematicBackdrop variant="immersive" positionClass="fixed inset-0 z-0" intervalMs={3400} />

      <div className="relative z-10 flex min-h-full items-center justify-center py-3 sm:py-6">
        <div className="relative w-full max-w-[430px] max-h-[92dvh] overflow-y-auto rounded-[28px] border border-white/45 bg-black/26 p-6 sm:p-8 text-white shadow-[0_24px_70px_rgba(0,0,0,0.48)] ring-1 ring-inset ring-white/25">
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign in modal"
            className="absolute top-4 right-4 z-10 rounded-full border border-white/35 bg-black/35 p-2 text-white/90 transition-colors hover:bg-black/55 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Clean Centered Frosted-Glass Header matching App Tour */}
          <div className="text-center">
            <div className="mb-3 flex justify-center">
              <BrandLogo size="sm" inverted />
            </div>
            <h2
              id="auth-modal-heading"
              className="font-display text-2xl font-extrabold tracking-tight text-white drop-shadow-xs"
            >
              {pending2fa
                ? 'Two-Factor Verification'
                : needsVerificationOr2fa
                  ? 'Verify your email'
                  : user.isAuthenticated
                    ? 'Active Session'
                    : authTab === 'reset'
                      ? 'Reset password'
                      : authTab === 'signin'
                        ? 'Sign in to Smart Assetz'
                        : 'Sign up to Smart Assetz'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-[310px] text-xs sm:text-sm leading-relaxed text-white/85">
              {pending2fa
                ? 'Enter the 6-digit security code sent to your registered email.'
                : needsVerificationOr2fa
                  ? `Confirm ${user.email} to unlock bookings, listings & Smart Coins.`
                  : authTab === 'reset' && !user.isAuthenticated
                    ? 'Enter your email and we will send a secure reset link.'
                    : authTab === 'signup' && !user.isAuthenticated
                      ? 'Verified land, homes, hostels, shortlets & Smart Coins rewards.'
                      : 'Access your verified profile, wallet, bookings & portals.'}
            </p>
          </div>

          {/* MANDATORY EMAIL VERIFICATION OR 2FA GATE */}
          {needsVerificationOr2fa ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-[#F5A800]/50 bg-black/48 p-3.5 text-xs text-amber-100">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FDE047]" />
                  <div>
                    <p className="font-bold text-[#FDE047]">
                      {pending2fa ? '2FA Sign-In Challenge' : 'Verification Required'}
                    </p>
                    <p className="mt-1 leading-relaxed text-white/95">
                      Enter the 6-digit code or open the link sent to <span className="font-semibold text-white">{user.email}</span>.
                    </p>
                    {otpHint && <p className="mt-1.5 text-white/90">{otpHint}</p>}
                  </div>
                </div>
              </div>

              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <input
                  id="auth-otp-input"
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full rounded-xl border border-white/40 bg-black/45 px-4 py-3 text-center font-mono text-xl font-bold tracking-[0.4em] text-white placeholder:text-white/55 focus:border-[#FDE047] focus:bg-black/60 focus:outline-none"
                />
                {errorMsg && <p className="text-center text-xs font-semibold text-rose-200">{errorMsg}</p>}
                <button
                  type="submit"
                  disabled={isBusy || otpCode.length !== 6}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-3 text-sm font-bold text-white shadow-lg transition-all hover:bg-emerald-500 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isBusy ? 'Verifying...' : 'Verify 6-Digit Code'}</span>
                </button>
              </form>

              <div className="grid gap-2 sm:grid-cols-2">
                {!pending2fa && (
                  <button
                    type="button"
                    onClick={handleCheckEmailLinkStatus}
                    disabled={isBusy}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-950/60 px-3 py-2.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-900/75"
                  >
                    <MailCheck className="h-4 w-4" />
                    <span>Check Email Link</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={isBusy || cooldownSec > 0}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/35 bg-black/42 px-3 py-2.5 text-xs font-semibold text-white hover:bg-black/60 disabled:opacity-50 ${
                    pending2fa ? 'sm:col-span-2' : ''
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{cooldownSec > 0 ? `Resend in ${cooldownSec}s` : 'Resend Code'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-white/25 pt-3">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Switch account
                </button>
                {!pending2fa && (
                  <button
                    type="button"
                    onClick={closeAuthModal}
                    className="text-xs font-semibold text-white/90 hover:text-white"
                  >
                    Browse first
                  </button>
                )}
              </div>
            </div>
          ) : user.isAuthenticated ? (
            /* SIGNED IN SESSION VIEW */
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-emerald-400/45 bg-black/48 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {user.fullName}
                    </p>
                    <p className="text-xs text-white/85 truncate">
                      {user.email}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-[#FDE047]">
                      {user.preferredPortalRole} · {user.role === 'ADMIN' ? 'Super Admin' : user.verificationStatus}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2 py-0.5 text-[10px] font-bold uppercase text-white shrink-0">
                    <ShieldCheck className="h-3 w-3" />
                    Verified
                  </span>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {canAccessWebAdminPortal() && user.role === 'ADMIN' ? (
                  <button
                    type="button"
                    onClick={() => {
                      closeAuthModal();
                      navigate('/admin');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5A800]/60 bg-black/45 px-4 py-2.5 text-xs font-bold text-[#FDE047] hover:bg-black/65"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Open Admin Portal</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      closeAuthModal();
                      navigate('/account?tab=profile');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/35 bg-black/42 px-4 py-2.5 text-xs font-semibold text-white hover:bg-black/60"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Profile &amp; KYC</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={isBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-950/55 px-4 py-2.5 text-xs font-semibold text-rose-100 hover:bg-rose-900/70"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <button
                type="button"
                onClick={closeAuthModal}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/30 bg-[#3E0A6E]/90 px-4 py-3 text-sm font-bold text-white shadow-lg transition-colors hover:bg-[#5B21B6]"
              >
                Continue
                <ArrowRight className="h-4 w-4 text-[#FDE047]" />
              </button>
            </div>
          ) : (
            /* CRYSTAL-CLEAR TRANSPARENT GLASS SIGN UP / SIGN IN */
            <div className="mt-5">
              {biometricReady && rememberedAccount && (
                <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-white/35 bg-black/45 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {rememberedAccount.fullName}
                    </p>
                    <p className="truncate text-[10px] text-white/80">
                      Face ID / Thumbprint ready
                    </p>
                    <button
                      type="button"
                      onClick={clearRememberedDevice}
                      className="text-[11px] font-medium text-white/75 hover:text-rose-300"
                    >
                      Use another account
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleBiometricSignIn}
                    disabled={isBusy}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#5B21B6] px-3 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    <Fingerprint className="h-4 w-4" />
                    <span>Face / Thumb</span>
                  </button>
                </div>
              )}

              {authTab !== 'reset' && (
                <>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={isBusy}
                      className="flex h-12 flex-1 items-center justify-center gap-2.5 rounded-xl border border-white/40 bg-white/95 px-3.5 text-sm font-semibold text-slate-900 shadow-md transition-colors hover:bg-white disabled:opacity-60 whitespace-nowrap"
                    >
                      <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      </svg>
                      <span className="truncate">
                        {isBusy
                          ? 'Connecting...'
                          : authTab === 'signup'
                            ? 'Sign up with Google'
                            : 'Sign in with Google'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleAppleSignIn}
                      disabled={isBusy}
                      aria-label="Continue with Apple"
                      title="Continue with Apple"
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/40 bg-black/40 text-white transition-colors hover:bg-black/60 disabled:opacity-60"
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                        <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      onClick={handleFacebookSignIn}
                      disabled={isBusy}
                      aria-label="Continue with Facebook"
                      title="Continue with Facebook"
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/40 bg-black/40 transition-colors hover:bg-black/60 disabled:opacity-60"
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                        <circle cx="12" cy="12" r="11" fill="#1877F2" />
                        <path
                          fill="#FFFFFF"
                          d="M15.12 12.77l.45-2.9h-2.78V7.99c0-.8.39-1.57 1.64-1.57h1.27V3.95s-1.15-.2-2.25-.2c-2.3 0-3.8 1.39-3.8 3.91v2.21H7.1v2.9h2.55v7.02c.51.08 1.04.12 1.57.12s1.06-.04 1.57-.12v-7.02h2.33z"
                        />
                      </svg>
                    </button>
                  </div>

                  {/* Subtle Centered Divider */}
                  <div className="my-4 flex items-center gap-3">
                    <div className="h-px flex-1 bg-white/30" />
                    <span className="text-xs font-semibold text-white drop-shadow-xs">
                      {authTab === 'signup'
                        ? 'Or, sign up with your email & password'
                        : 'Or, sign in with your email & password'}
                    </span>
                    <div className="h-px flex-1 bg-white/30" />
                  </div>
                </>
              )}

              {authTab === 'reset' ? (
                <form onSubmit={handleRequestPasswordReset} className="space-y-3.5">
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full rounded-xl border border-white/40 bg-black/42 px-4 py-3 text-sm font-medium text-white placeholder:text-white/75 focus:border-[#FDE047] focus:bg-black/58 focus:outline-none"
                  />
                  {resetSentMsg && (
                    <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/65 p-3 text-xs font-medium text-emerald-100">
                      {resetSentMsg}
                    </div>
                  )}
                  {errorMsg && <p className="text-xs font-semibold text-rose-200 drop-shadow-xs">{errorMsg}</p>}
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/25 bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] px-4 py-3 text-sm font-bold text-white shadow-lg transition-all hover:brightness-110 disabled:opacity-60"
                  >
                    <MailCheck className="h-4 w-4 text-[#FDE047]" />
                    <span>{isBusy ? 'Sending Link...' : 'Send Reset Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('signin');
                      setErrorMsg('');
                      setResetSentMsg('');
                    }}
                    className="w-full text-center text-xs font-semibold text-[#FDE047] hover:underline"
                  >
                    Back to Sign In
                  </button>
                </form>
              ) : authTab === 'signin' ? (
                <form onSubmit={handleEmailSignIn} className="space-y-3">
                  <input
                    id="signin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full rounded-xl border border-white/40 bg-black/42 px-4 py-3 text-sm font-medium text-white placeholder:text-white/75 focus:border-[#FDE047] focus:bg-black/58 focus:outline-none"
                  />
                  <div className="relative">
                    <input
                      id="signin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full rounded-xl border border-white/40 bg-black/42 px-4 py-3 pr-11 text-sm font-medium text-white placeholder:text-white/75 focus:border-[#FDE047] focus:bg-black/58 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3.5 text-white/80 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <label className="flex items-center gap-2 font-medium text-white cursor-pointer drop-shadow-xs">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-white/40 text-[#5B21B6]"
                      />
                      <span>Remember me</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('reset');
                        setErrorMsg('');
                        setResetSentMsg('');
                      }}
                      className="font-semibold text-[#FDE047] hover:underline drop-shadow-xs"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {errorMsg && <p className="text-xs font-semibold text-rose-200 drop-shadow-xs">{errorMsg}</p>}

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl border border-white/25 bg-gradient-to-r from-[#5B21B6] via-[#6D28D9] to-[#7C3AED] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-purple-950/40 transition-all hover:brightness-110 disabled:opacity-60"
                  >
                    <span>{isBusy ? 'Signing In...' : 'Sign in'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleEmailSignUp} className="space-y-2.5">
                  <input
                    id="signup-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-xl border border-white/40 bg-black/42 px-4 py-3 text-sm font-medium text-white placeholder:text-white/75 focus:border-[#FDE047] focus:bg-black/58 focus:outline-none"
                  />

                  <input
                    id="signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full rounded-xl border border-white/40 bg-black/42 px-4 py-3 text-sm font-medium text-white placeholder:text-white/75 focus:border-[#FDE047] focus:bg-black/58 focus:outline-none"
                  />

                  {/* Password Field with Eye Toggle */}
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create password (8+ chars, Aa & 123)"
                      className="w-full rounded-xl border border-white/40 bg-black/42 px-4 py-3 pr-11 text-sm font-medium text-white placeholder:text-white/75 focus:border-[#FDE047] focus:bg-black/58 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3.5 text-white/80 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  {/* Compact Real-Time Password Check (Appears smoothly as user types — symbols optional) */}
                  {password.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-white/25 bg-black/45 px-3 py-2 text-[11px] font-semibold">
                      <span className={passwordChecks.minLength ? 'text-emerald-300' : 'text-white/70'}>
                        {passwordChecks.minLength ? '✓' : '○'} 8+ chars
                      </span>
                      <span className={passwordChecks.hasUpper ? 'text-emerald-300' : 'text-white/70'}>
                        {passwordChecks.hasUpper ? '✓' : '○'} 1 Capital
                      </span>
                      <span className={passwordChecks.hasLower ? 'text-emerald-300' : 'text-white/70'}>
                        {passwordChecks.hasLower ? '✓' : '○'} 1 Small
                      </span>
                      <span className={passwordChecks.hasNumber ? 'text-emerald-300' : 'text-white/70'}>
                        {passwordChecks.hasNumber ? '✓' : '○'} 1 Number
                      </span>
                      <span className="text-[#FDE047]">Symbols optional</span>
                    </div>
                  )}

                  {/* Confirm Password Field with Independent Eye Toggle */}
                  <div className="space-y-1">
                    <div className="relative">
                      <input
                        id="signup-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm password"
                        className={`w-full rounded-xl border bg-black/42 px-4 py-3 pr-11 text-sm font-medium text-white placeholder:text-white/75 focus:bg-black/58 focus:outline-none ${
                          confirmPassword.length > 0
                            ? passwordsMatch
                              ? 'border-emerald-400/80 focus:border-emerald-300'
                              : 'border-rose-400/80 focus:border-rose-300'
                            : 'border-white/40 focus:border-[#FDE047]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute inset-y-0 right-0 flex items-center px-3.5 text-white/80 hover:text-white"
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {confirmPassword.length > 0 && (
                      <p
                        className={`px-1 text-[11px] font-semibold drop-shadow-xs ${
                          passwordsMatch ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {passwordsMatch ? '✓ Passwords match' : 'Passwords do not match yet'}
                      </p>
                    )}
                  </div>

                  {showReferralInput ? (
                    <div className="relative">
                      <Coins className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#FDE047]" />
                      <input
                        id="signup-referral"
                        type="text"
                        value={referralCodeInput}
                        onChange={(e) => setReferralCodeInput(e.target.value.toUpperCase())}
                        placeholder={`Invite code (+${welcomeCoins} Smart Coins)`}
                        maxLength={24}
                        className="w-full rounded-xl border border-[#F5A800]/60 bg-black/48 pl-10 pr-4 py-2.5 text-sm font-semibold uppercase tracking-wide text-[#FDE047] placeholder:normal-case placeholder:font-normal placeholder:text-amber-100/70 focus:border-[#FDE047] focus:outline-none"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowReferralInput(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE047] hover:underline drop-shadow-xs"
                    >
                      <Coins className="h-3.5 w-3.5" />
                      <span>Have a referral code? Unlock +{welcomeCoins} Smart Coins</span>
                    </button>
                  )}

                  {errorMsg && <p className="text-xs font-semibold text-rose-200 drop-shadow-xs">{errorMsg}</p>}

                  <button
                    type="submit"
                    disabled={isBusy || (password.length > 0 && (!passwordValid || (confirmPassword.length > 0 && !passwordsMatch)))}
                    className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#059669] to-emerald-500 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-950/35 transition-all hover:brightness-110 disabled:opacity-60"
                  >
                    <span>{isBusy ? 'Creating account...' : 'Create an account'}</span>
                  </button>
                </form>
              )}

              {/* Switch Sign Up <-> Sign In */}
              {authTab !== 'reset' && (
                <p className="mt-4 text-center text-xs font-medium text-white drop-shadow-xs">
                  {authTab === 'signup' ? 'Already have an account?' : 'New to Smart Assetz?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab(authTab === 'signup' ? 'signin' : 'signup');
                      setConfirmPassword('');
                      setErrorMsg('');
                    }}
                    className="font-bold text-[#FDE047] hover:underline"
                  >
                    {authTab === 'signup' ? 'Sign in' : 'Create an account'}
                  </button>
                </p>
              )}

              {/* Subtle Terms & Privacy Footer */}
              <p className="mt-4 text-center text-[11px] leading-relaxed text-white/70">
                By joining, you agree to our{' '}
                <button
                  type="button"
                  onClick={() => {
                    closeAuthModal();
                    navigate('/terms');
                  }}
                  className="underline hover:text-white"
                >
                  Terms of Service
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => {
                    closeAuthModal();
                    navigate('/privacy');
                  }}
                  className="underline hover:text-white"
                >
                  Privacy Policy
                </button>
                .
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
