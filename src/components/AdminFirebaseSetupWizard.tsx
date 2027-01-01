import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Database,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { getAuthBearerHeaders } from '../services/firebase';
import { HAS_GOOGLE_MAPS_KEY } from '../utils/mapsQuota';
import { useMarketplace } from '../context/MarketplaceContext';

interface SetupStatusPayload {
  ok: boolean;
  bootstrapAdminEmail: string;
  firebaseProjectId: string;
  firestoreDatabaseId: string;
  firestoreAdminOk: boolean;
  firestoreAdminNote: string;
  resendConfigured: boolean;
  emailFrom: string;
  appPublicUrl: string;
  paystackConfigured: boolean;
  paystackMode: 'live' | 'test' | 'unconfigured';
  paystackWebhookPath?: string;
  vtuConfigured: boolean;
  vtuMode: 'live' | 'sandbox' | 'unconfigured';
  fxConfigured: boolean;
  assetlinksConfigured?: boolean;
  checkedAt: string;
}

const PROGRESS_STORAGE_KEY = 'sa_admin_setup_wizard_v1';
const TOTAL_STEPS = 6;

export const AdminFirebaseSetupWizard: React.FC = () => {
  const { showToast } = useMarketplace();
  const [step, setStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
    } catch {
      return [];
    }
  });
  const [status, setStatus] = useState<SetupStatusPayload | null>(null);
  const [checking, setChecking] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [emailPreviewMode, setEmailPreviewMode] = useState<'verify' | 'reset'>('verify');

  const projectId = status?.firebaseProjectId || firebaseConfig.projectId || '';
  const dbId = status?.firestoreDatabaseId || firebaseConfig.firestoreDatabaseId || '';
  const adminEmail = status?.bootstrapAdminEmail || 'supportgroupmobilization@gmail.com';
  const bimiRecordValue = 'v=BIMI1; l=https://app.aysmartinvestmentltd.com/brand/smart-assetz-bimi.svg;';

  const buildCopyableEmailHtml = (mode: 'verify' | 'reset') => {
    const title = mode === 'verify' ? 'Nearly there' : 'Reset password';
    const copy =
      mode === 'verify'
        ? "Thanks for signing up to Smart Assetz. Confirm your email now to activate your account, and you'll be all set."
        : 'We received a request to reset your Smart Assetz password. Tap the button below to choose a new password and get right back in.';
    const ctaLabel = mode === 'verify' ? 'CONFIRM EMAIL' : 'RESET PASSWORD';
    const ctaUrl =
      mode === 'verify'
        ? 'https://app.aysmartinvestmentltd.com/auth/action?mode=verifyEmail'
        : 'https://app.aysmartinvestmentltd.com/auth/action?mode=resetPassword';

    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${title}</title></head><body style="margin:0;padding:0;background-color:#F8F7FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#140424;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8F7FC;padding:24px 12px 32px;"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;overflow:hidden;border-radius:4px;"><tr><td align="center" bgcolor="#EBD8FF" style="background-color:#EBD8FF;background:linear-gradient(180deg,#EBD8FF 0%,#E3C6FF 50%,#49AC8B 83%,#3C9B7D 100%);padding:36px 28px 30px;"><img src="https://app.aysmartinvestmentltd.com/brand/ay-smart-icon-circle-1024.png" alt="SMART ASSETZ" width="40" height="40" style="display:block;width:40px;height:40px;border-radius:50%;border:0;"/><h1 style="margin:18px 0 14px;font-size:36px;line-height:1.12;font-weight:900;letter-spacing:-0.9px;color:#0E021C;text-align:center;">${title}</h1><p style="margin:0 auto;max-width:400px;text-align:center;color:#140424;font-size:14px;line-height:1.58;font-weight:700;">${copy}</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:26px auto 8px;"><tr><td align="center" bgcolor="#0D0218" style="border-radius:999px;background-color:#0D0218;"><a href="${ctaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:15px 46px;font-size:13px;font-weight:800;color:#FFFFFF;text-decoration:none;border-radius:999px;letter-spacing:1.1px;text-transform:uppercase;">${ctaLabel}</a></td></tr></table><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:34px;"><tr><td align="center" style="padding:0 6px;"><img src="https://app.aysmartinvestmentltd.com/playstore/feature-graphic-1024x500.png" alt="SMART ASSETZ" width="480" style="display:block;width:100%;max-width:480px;height:auto;border-radius:6px;border:0;box-shadow:0 12px 28px rgba(14,2,28,0.24);"/></td></tr></table></td></tr><tr><td align="center" bgcolor="#EBD8FF" style="background-color:#EBD8FF;padding:18px 24px 20px;"><p style="margin:0;font-size:12px;line-height:1.5;color:#1A082E;">If you're having trouble viewing the button above, <a href="${ctaUrl}" target="_blank" rel="noopener noreferrer" style="color:#4C1D95;font-weight:700;text-decoration:underline;">please click this link instead.</a></p></td></tr></table></td></tr></table></body></html>`;
  };

  const saveCompleted = (next: number[]) => {
    setCompletedSteps(next);
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const toggleStepDone = (idx: number) => {
    const next = completedSteps.includes(idx)
      ? completedSteps.filter((n) => n !== idx)
      : [...completedSteps, idx].sort((a, b) => a - b);
    saveCompleted(next);
  };

  const checkLiveStatus = useCallback(async () => {
    setChecking(true);
    setStatusError('');
    try {
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/admin/setup-status', { headers });
      if (!resp.ok) {
        const err = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Could not check server readiness.');
      }
      const data = (await resp.json()) as SetupStatusPayload;
      setStatus(data);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to reach status endpoint.');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkLiveStatus();
  }, [checkLiveStatus]);

  const copyValue = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast(`${label} copied.`);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      showToast('Copy failed — please select manually.', 'error');
    }
  };

  const CopyChip: React.FC<{ id: string; label: string; value: string }> = ({
    id,
    label,
    value,
  }) => (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950/70">
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</div>
        <div className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-purple-100">
          {value}
        </div>
      </div>
      <button
        type="button"
        onClick={() => void copyValue(id, value, label)}
        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#3E0A6E] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#5B21B6]"
      >
        {copiedKey === id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
        {copiedKey === id ? 'Copied' : 'Copy'}
      </button>
    </div>
  );

  const StatusPill: React.FC<{ ok: boolean; okLabel: string; warnLabel: string }> = ({
    ok,
    okLabel,
    warnLabel,
  }) => (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
        ok
          ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300'
          : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
      }`}
    >
      {ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
      {ok ? okLabel : warnLabel}
    </span>
  );

  const stepsMeta = [
    { title: 'Owner & Billing', icon: CreditCard },
    { title: 'Auth Domains', icon: UserCheck },
    { title: 'Firestore Rules', icon: ShieldCheck },
    { title: 'Server IAM', icon: Database },
    { title: 'Domain & Resend', icon: Mail },
    { title: 'Live Keys & Play Store', icon: Smartphone },
  ];

  const progressPct = Math.round((completedSteps.length / TOTAL_STEPS) * 100);

  return (
    <div className="space-y-5">
      {/* Header & Live Readiness Bar */}
      <div className="rounded-2xl border border-[#3E0A6E]/20 bg-gradient-to-br from-[#2B064E] via-[#3E0A6E] to-[#5B21B6] p-5 text-white shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A800]/20 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#FDE047]">
              <ShieldCheck className="h-3 w-3" />
              ADMIN ONLY · NOT PUBLIC
            </div>
            <h2 className="mt-2 font-display text-xl font-extrabold">
              Firebase Billing &amp; Console Setup Wizard
            </h2>
            <p className="mt-1 text-xs text-purple-100/85">
              Connect <strong>{adminEmail}</strong> cleanly to project{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">{projectId}</code>{' '}
              for Blaze billing, automated payouts, custom domain, and Play Store launch.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void checkLiveStatus()}
            disabled={checking}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-60"
          >
            {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Run Live Check
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px] font-semibold text-purple-100/90">
            <span>
              Checklist progress: {completedSteps.length} of {TOTAL_STEPS} steps marked done
            </span>
            <span className="font-extrabold text-[#FDE047]">{progressPct}%</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-[#F5A800] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Compact Live Diagnostics Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-purple-200/80">Server IAM</div>
            <div className="mt-1">
              <StatusPill ok={Boolean(status?.firestoreAdminOk)} okLabel="Connected" warnLabel="Needs Role" />
            </div>
          </div>
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-purple-200/80">Resend Email</div>
            <div className="mt-1">
              <StatusPill ok={Boolean(status?.resendConfigured)} okLabel="Active" warnLabel="Key Missing" />
            </div>
          </div>
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-purple-200/80">Paystack</div>
            <div className="mt-1">
              <StatusPill
                ok={status?.paystackMode === 'live'}
                okLabel="Live"
                warnLabel={status?.paystackMode === 'test' ? 'Pre-Live Key' : 'Missing'}
              />
            </div>
          </div>
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-purple-200/80">VTU Airtime/Data</div>
            <div className="mt-1">
              <StatusPill
                ok={Boolean(status?.vtuConfigured)}
                okLabel={status?.vtuMode === 'live' ? 'Live' : 'Pre-Live'}
                warnLabel="Pending Keys"
              />
            </div>
          </div>
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-purple-200/80">FX Live Feed</div>
            <div className="mt-1">
              <StatusPill ok={Boolean(status?.fxConfigured)} okLabel="Key Set" warnLabel="Fallback" />
            </div>
          </div>
          <div className="rounded-xl bg-black/20 p-2.5">
            <div className="text-[10px] text-purple-200/80">Google Maps</div>
            <div className="mt-1">
              <StatusPill ok={HAS_GOOGLE_MAPS_KEY} okLabel="Key Set" warnLabel="Missing" />
            </div>
          </div>
        </div>
        {statusError && (
          <p className="mt-3 rounded-lg bg-red-500/20 px-3 py-1.5 text-xs text-red-100">{statusError}</p>
        )}
      </div>

      {/* Step Selector Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {stepsMeta.map((meta, idx) => {
          const Icon = meta.icon;
          const active = step === idx;
          const done = completedSteps.includes(idx);
          return (
            <button
              key={meta.title}
              type="button"
              onClick={() => setStep(idx)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                active
                  ? 'border-[#3E0A6E] bg-[#3E0A6E] text-white'
                  : done
                    ? 'border-emerald-200 bg-emerald-50 text-[#059669] dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
              <span>
                {idx + 1}. {meta.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Step Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        {step === 0 && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Step 1 · Verify Project Owner &amp; Attach Blaze Billing
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Make sure <strong>{adminEmail}</strong> owns the Firebase &amp; Google Cloud project and is linked to
              your active billing account so live outbound APIs (Resend, Paystack, VTpass) and Cloud Run run without limits.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <CopyChip id="proj" label="Firebase / Cloud Project ID" value={projectId} />
              <CopyChip id="admin-email" label="Single Admin Owner Email" value={adminEmail} />
            </div>
            <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li>
                Open Firebase Console signed in as <strong>{adminEmail}</strong> and verify you have the{' '}
                <strong>Owner</strong> role under Project Settings → Users and permissions.
              </li>
              <li>
                Upgrade the project plan to <strong>Blaze (Pay as you go)</strong> linked to your billing account.
              </li>
              <li>
                Set a monthly <strong>Budget Alert</strong> in Google Cloud Billing (for example ₦25,000 / $15) so you
                get emailed before unexpected spikes.
              </li>
            </ol>
            <div className="flex flex-wrap gap-2">
              <a
                href={`https://console.firebase.google.com/project/${projectId}/settings/iam`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 py-2 text-xs font-bold text-white hover:bg-[#5B21B6]"
              >
                Open Project IAM <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={`https://console.cloud.google.com/billing/linkedaccount?project=${projectId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Open Billing Console <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Step 2 · Add Authorized Domains &amp; Sign-In Providers
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Google Sign-In and Email OTP links will fail on your custom domain unless it is allowlisted in Firebase
              Authentication.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <CopyChip
                id="cur-host"
                label="Current Web Address (Add This Now)"
                value={typeof window !== 'undefined' ? window.location.hostname : 'smart-assetz-partners.ai.studio'}
              />
              <CopyChip id="auth-dom" label="Production App Subdomain" value="app.aysmartinvestmentltd.com" />
              <CopyChip id="auth-ride" label="Smart Ride Subdomain" value="ride.aysmartinvestmentltd.com" />
              <CopyChip id="auth-root" label="Root Company Domain" value="aysmartinvestmentltd.com" />
            </div>
            <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li>Open Firebase Authentication → <strong>Settings → Authorized domains</strong>.</li>
              <li>Add the <strong>Current Web Address</strong> above (this fixes <em>Sign-in is temporarily unavailable on this web address</em>) plus <code>app.aysmartinvestmentltd.com</code> and <code>ride.aysmartinvestmentltd.com</code>.</li>
              <li>Under <strong>Sign-in method</strong>, verify <strong>Email/Password</strong> and <strong>Google</strong> are enabled.</li>
              <li>Make sure <strong>{adminEmail}</strong> has a verified Firebase Auth account so it matches the admin rule.</li>
            </ol>
            <a
              href={`https://console.firebase.google.com/project/${projectId}/authentication/settings`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 py-2 text-xs font-bold text-white hover:bg-[#5B21B6]"
            >
              Open Auth Settings <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Step 3 · Deploy Hardened Firestore Security Rules
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Deploy the latest <code>firestore.rules</code> so your new admin email (<strong>{adminEmail}</strong>)
              and the Wallet / Refer &amp; Earn protections go live on your exact database ID.
            </p>
            <div className="grid gap-2.5">
              <CopyChip id="db-id" label="Named Firestore Database ID" value={dbId} />
              <CopyChip id="deploy-cmd" label="Firebase CLI Command" value="firebase deploy --only firestore:rules" />
            </div>
            <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li>In Firebase Console, open <strong>Firestore Database</strong> and select database <code>{dbId}</code>.</li>
              <li>Go to the <strong>Rules</strong> tab, paste the contents of <code>firestore.rules</code> (or run the CLI command above), and click <strong>Publish</strong>.</li>
              <li>Verify only <strong>{adminEmail}</strong> appears as bootstrap admin.</li>
            </ol>
            <a
              href={`https://console.firebase.google.com/project/${projectId}/firestore/databases/${dbId}/security/rules`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 py-2 text-xs font-bold text-white hover:bg-[#5B21B6]"
            >
              Open Firestore Rules <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Step 4 · Grant Server IAM Access for Wallet &amp; OTP Automation
              </h3>
              <StatusPill
                ok={Boolean(status?.firestoreAdminOk)}
                okLabel="Admin SDK Connected"
                warnLabel="Action Required"
              />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Your Express backend needs the <strong>Cloud Datastore User</strong> role to automatically credit
              referral rewards, process airtime/data debits &amp; refunds, and persist hashed email OTPs securely.
            </p>
            {status?.firestoreAdminNote && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100">
                <strong>Live check message:</strong> {status.firestoreAdminNote}
              </div>
            )}
            <CopyChip id="iam-role" label="Required IAM Role" value="roles/datastore.user" />
            <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li>Open <strong>Google Cloud Console → IAM &amp; Admin → IAM</strong> for project <code>{projectId}</code>.</li>
              <li>Find the runtime service account used by your deployed server (Cloud Run default compute service account).</li>
              <li>Click <strong>Edit principal → Add another role</strong>, pick <strong>Cloud Datastore User</strong> (<code>roles/datastore.user</code>), and save.</li>
              <li>Return here and tap <strong>Run Live Check</strong> above until <strong>Server IAM</strong> turns green.</li>
            </ol>
            <a
              href={`https://console.cloud.google.com/iam-admin/iam?project=${projectId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 py-2 text-xs font-bold text-white hover:bg-[#5B21B6]"
            >
              Open Google Cloud IAM <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Step 5 · Link Root Domain, App Subdomain &amp; Resend Email
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Map <strong>both</strong> your root website domain and your app subdomain in <strong>Cloudflare DNS</strong> +{' '}
              <strong>Cloud Run Domain Mappings</strong> to this single server. Visitors opening the root domain see the company website automatically, while the subdomain launches the web app.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <CopyChip id="root-dom" label="Root Website Domain" value="aysmartinvestmentltd.com" />
              <CopyChip id="app-url" label="App Subdomain (APP_URL)" value="https://app.aysmartinvestmentltd.com" />
              <CopyChip
                id="auth-action-url"
                label="Firebase Auth Action URL"
                value="https://app.aysmartinvestmentltd.com/auth/action"
              />
              <CopyChip
                id="email-from"
                label="EMAIL_FROM"
                value="SMART ASSETZ <noreply@aysmartinvestmentltd.com>"
              />
              <CopyChip
                id="bimi-host"
                label="Cloudflare BIMI TXT Host (Sender Logo)"
                value="default._bimi.aysmartinvestmentltd.com"
              />
              <CopyChip
                id="bimi-value"
                label="Cloudflare BIMI TXT Value (Circular Emblem SVG)"
                value={bimiRecordValue}
              />
            </div>

            {/* Live Branded Email Template Preview (Spotify-Style Centered Emblem + Pill CTA + Framed Artwork) */}
            <div className="rounded-2xl border border-violet-200/80 bg-slate-50/90 p-4 dark:border-violet-800/60 dark:bg-slate-950/60">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Live Branded Email Template Preview
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Used automatically by SMART ASSETZ verification, password reset, and booking emails.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEmailPreviewMode('verify')}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      emailPreviewMode === 'verify'
                        ? 'bg-[#3E0A6E] text-white'
                        : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    Confirm Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmailPreviewMode('reset')}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      emailPreviewMode === 'reset'
                        ? 'bg-[#3E0A6E] text-white'
                        : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    Reset Password
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copyValue(
                        'email-html',
                        buildCopyableEmailHtml(emailPreviewMode),
                        'Branded Email HTML'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-violet-300 bg-violet-50 px-2.5 py-1.5 text-[11px] font-bold text-[#3E0A6E] hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200"
                  >
                    {copiedKey === 'email-html' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>Copy HTML</span>
                  </button>
                </div>
              </div>

              {/* Realistic Gmail Mobile Frame */}
              <div className="mx-auto max-w-[390px] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-lg">
                {/* Gmail Subject & Sender Bar with Circular Logo */}
                <div className="border-b border-slate-100 px-4 pt-3.5 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[14px] font-semibold text-slate-900">
                      {emailPreviewMode === 'verify'
                        ? 'Last step—confirm your SMART ASSETZ email'
                        : 'Reset your SMART ASSETZ password'}
                    </span>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      Inbox
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-2.5">
                    <img
                      src="/brand/ay-smart-icon-circle-1024.png"
                      alt="SMART ASSETZ Circular Sender Logo"
                      className="h-9 w-9 shrink-0 rounded-full object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-bold text-slate-900">SMART ASSETZ</span>
                        <CheckCircle2 className="h-3.5 w-3.5 fill-blue-600 text-white" />
                        <span className="text-[10px] text-slate-500">Just now</span>
                      </div>
                      <div className="text-[11px] text-slate-500">to me ▾</div>
                    </div>
                  </div>
                </div>

                {/* Email Body Matching Attached Layout */}
                <div className="p-3">
                  <div className="overflow-hidden rounded-[4px]">
                    <div className="bg-gradient-to-b from-[#EBD8FF] via-[#E3C6FF] via-55% to-[#3C9B7D] px-5 pt-7 pb-6 text-center">
                      <img
                        src="/brand/ay-smart-icon-circle-1024.png"
                        alt="SMART ASSETZ Emblem"
                        className="mx-auto h-9 w-9 rounded-full object-cover"
                      />
                      <div className="mt-3.5 font-display text-[28px] leading-tight font-black tracking-tight text-[#0E021C]">
                        {emailPreviewMode === 'verify' ? 'Nearly there' : 'Reset password'}
                      </div>
                      <p className="mx-auto mt-2.5 max-w-[280px] text-[12px] leading-relaxed font-bold text-[#140424]">
                        {emailPreviewMode === 'verify'
                          ? "Thanks for signing up to Smart Assetz. Confirm your email now to activate your account, and you'll be all set."
                          : 'We received a request to reset your Smart Assetz password. Tap the button below to choose a new password.'}
                      </p>

                      {emailPreviewMode === 'verify' && (
                        <div className="mx-auto mt-3 inline-block rounded-xl border border-[#3E0A6E] bg-white/75 px-4 py-1.5 font-mono text-base font-black tracking-[0.35em] text-[#1B0436]">
                          482915
                        </div>
                      )}

                      <div className="mt-5">
                        <span className="inline-block rounded-full bg-[#0D0218] px-8 py-3 text-[11px] font-extrabold tracking-[0.12em] text-white uppercase shadow-md">
                          {emailPreviewMode === 'verify' ? 'CONFIRM EMAIL' : 'RESET PASSWORD'}
                        </span>
                      </div>

                      <div className="mt-7 px-1">
                        <img
                          src="/playstore/feature-graphic-1024x500.png"
                          alt="SMART ASSETZ Feature Artwork"
                          className="w-full rounded-md object-cover shadow-lg"
                        />
                      </div>
                    </div>

                    <div className="bg-[#EBD8FF] px-4 py-3.5 text-center text-[10.5px] leading-snug text-[#1A082E]">
                      If you&apos;re having trouble viewing the button above,{' '}
                      <span className="font-bold text-[#4C1D95] underline">
                        please click this link instead.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <ol className="list-decimal space-y-1.5 pl-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li>Publish this app to Google Cloud Run (top-right <strong>Publish</strong> button).</li>
              <li>In Cloud Run → <strong>Integrations / Manage Custom Domains</strong>, add mappings for <code>aysmartinvestmentltd.com</code>, <code>www.aysmartinvestmentltd.com</code>, and <code>app.aysmartinvestmentltd.com</code>, then copy the DNS A/AAAA/CNAME records into Cloudflare DNS.</li>
              <li>Add the <strong>BIMI TXT</strong> record above in Cloudflare DNS (alongside SPF, DKIM, and DMARC <code>p=quarantine</code> or <code>p=reject</code>) so Gmail displays your circular SMART ASSETZ emblem beside your sender name.</li>
              <li>In <strong>Firebase Authentication → Templates</strong>, edit <em>Password reset</em> and <em>Email address verification</em> Action URLs to <code>https://app.aysmartinvestmentltd.com/auth/action</code> and verify your domain in Resend so reset and verification emails send using this branded layout.</li>
            </ol>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
              <div className="font-bold text-slate-900 dark:text-white mb-1">Current Server Readings</div>
              <div>APP_PUBLIC_URL: <code>{status?.appPublicUrl || 'Checking...'}</code></div>
              <div>EMAIL_FROM: <code>{status?.emailFrom || 'Checking...'}</code></div>
              <div className="mt-1">
                Resend API Key:{' '}
                <StatusPill ok={Boolean(status?.resendConfigured)} okLabel="Configured" warnLabel="Missing" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="https://dash.cloudflare.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 py-2 text-xs font-bold text-white hover:bg-[#5B21B6]"
              >
                Open Cloudflare DNS <Globe className="h-3.5 w-3.5" />
              </a>
              <a
                href={`https://console.firebase.google.com/project/${projectId}/authentication/emails`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Firebase Email Templates <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://resend.com/domains"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Open Resend Domains <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Step 6 · Live Payment/VTU Keys &amp; Google Play Launch
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Switch Paystack from test to live keys when ready, add VTpass keys to activate real airtime &amp; data
              delivery from the Reward Wallet, and finalize your Google Play Console listing.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <CopyChip id="pkg-id" label="Android Package Name" value="com.smartassetz.app" />
              <CopyChip
                id="assetlinks"
                label="Asset Links URL"
                value="https://app.aysmartinvestmentltd.com/.well-known/assetlinks.json"
              />
              <CopyChip
                id="paystack-webhook"
                label="Paystack Webhook URL"
                value={`https://app.aysmartinvestmentltd.com${status?.paystackWebhookPath || '/api/paystack/webhook'}`}
              />
              <CopyChip
                id="play-sha-env"
                label="Server Env Key for Play SHA-256"
                value="ANDROID_PLAY_SHA256_FINGERPRINTS"
              />
            </div>
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <KeyRound className="h-3.5 w-3.5 text-[#5B21B6]" /> Paystack Keys
                </span>
                <StatusPill
                  ok={status?.paystackMode === 'live'}
                  okLabel="Live Keys"
                  warnLabel={status?.paystackMode === 'test' ? 'Pre-Live Key Set' : 'Not Set'}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <KeyRound className="h-3.5 w-3.5 text-[#5B21B6]" /> VTpass Keys (Airtime/Data)
                </span>
                <StatusPill
                  ok={Boolean(status?.vtuConfigured)}
                  okLabel={status?.vtuMode === 'live' ? 'Live' : 'Pre-Live'}
                  warnLabel="Add VTPASS_* Keys"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <KeyRound className="h-3.5 w-3.5 text-[#5B21B6]" /> ExchangeRate API Key
                </span>
                <StatusPill ok={Boolean(status?.fxConfigured)} okLabel="Live Feed" warnLabel="Using Open/Fallback" />
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <KeyRound className="h-3.5 w-3.5 text-[#5B21B6]" /> Google Maps API Key
                </span>
                <StatusPill ok={HAS_GOOGLE_MAPS_KEY} okLabel="Configured" warnLabel="Missing" />
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Smartphone className="h-3.5 w-3.5 text-[#5B21B6]" /> Android TWA Verification
                </span>
                <StatusPill
                  ok={Boolean(status?.assetlinksConfigured)}
                  okLabel="Verified"
                  warnLabel="Needs Play SHA-256"
                />
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Once deployed on HTTPS, paste your Paystack Webhook URL into Paystack Dashboard → Settings → API Keys &amp; Webhooks. Package <code>https://app.aysmartinvestmentltd.com</code> as an Android TWA (<code>.aab</code>) using PWABuilder/Bubblewrap, set your Play App Signing SHA-256 in <code>ANDROID_PLAY_SHA256_FINGERPRINTS</code> (served dynamically at <code>/.well-known/assetlinks.json</code>), and complete Data Safety + Content Rating in Google Play Console.
            </p>
            <a
              href="https://play.google.com/console"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Open Google Play Console <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* Footer Controls */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => toggleStepDone(step)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              completedSteps.includes(step)
                ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {completedSteps.includes(step) ? 'Step Completed' : 'Mark Step Done'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
              disabled={step === TOTAL_STEPS - 1}
              className="inline-flex items-center gap-1 rounded-xl bg-[#3E0A6E] px-4 py-2 text-xs font-bold text-white hover:bg-[#5B21B6] disabled:opacity-40"
            >
              Next <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
