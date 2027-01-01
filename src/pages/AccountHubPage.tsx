import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  Building2,
  Calendar,
  Camera,
  Car,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Fingerprint,
  FolderOpen,
  Heart,
  KeyRound,
  Landmark,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Video,
  Wallet,
} from 'lucide-react';
import { isPartnerAccountRole, ROLE_TO_ROUTE, useMarketplace } from '../context/MarketplaceContext';
import { formatNaira } from '../utils/marketplace';
import { isBiometricSupported } from '../utils/biometrics';
import { AVATAR_PRESETS } from '../data/avatarPresets';
import { ListingCard } from '../components/ListingCard';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { PartnerSubscriptionPlans } from '../components/PartnerSubscriptionPlans';
import { StayCountdownTimer } from '../components/StayCountdownTimer';
import { WalletAndRewardsPanel } from '../components/WalletAndRewardsPanel';
import {
  createWorkspaceCalendarEvent,
  createWorkspaceDocument,
  deleteWorkspaceCalendarEvent,
  deleteWorkspaceDriveFile,
  listWorkspaceCalendarEvents,
  listWorkspaceDriveFiles,
  saveDossierToGoogleDrive,
  WorkspaceCalendarEvent,
  WorkspaceDriveFile,
} from '../services/googleWorkspace';
import { UserIntent } from '../types/marketplace';

type AccountTab =
  | 'profile'
  | 'wallet'
  | 'saved'
  | 'bookings'
  | 'messages'
  | 'inspections'
  | 'payments'
  | 'workspace'
  | 'notifications'
  | 'security';

const PROFILE_CONSUMER_ROLES: { value: UserIntent; label: string; desc: string }[] = [
  { value: 'Buyer/Tenant', label: 'Tenant / Buyer', desc: 'Rent apartments, buy homes or verified land' },
  { value: 'Student', label: 'Student', desc: 'Reserve campus hostels & shared lodges' },
  { value: 'Traveller', label: 'Guest / Traveller', desc: 'Book serviced shortlets & verified hotels' },
];

const PROFILE_PARTNER_ROLES: { value: UserIntent; label: string; desc: string }[] = [
  { value: 'Landlord / Landlady', label: 'Landlord / Landlady', desc: 'List owned properties & manage tenants' },
  { value: 'Agent', label: 'Real Estate Agent', desc: 'Publish mandated properties & land deals' },
  { value: 'Seller', label: 'Estate / Land Seller', desc: 'List C of O plots & developments' },
  { value: 'Shortlet Host', label: 'Shortlet Host', desc: 'Manage serviced apartments & calendars' },
  { value: 'Hotel Admin', label: 'Hotel Owner / Admin', desc: 'Manage multi-room hotel suites' },
];

export const AccountHubPage: React.FC = () => {
  const {
    listings,
    savedIds,
    bookings,
    cancelBooking,
    smartRides,
    updateSmartRideStatus,
    inspections,
    updateInspectionStatus,
    offers,
    user,
    workspaceToken,
    connectGoogleWorkspace,
    changeAccountPassword,
    deleteUserAccount,
    updateUserAvatar,
    toggleTwoFactor,
    enableBiometricUnlock,
    clearRememberedDevice,
    rememberedAccount,
    refreshEmailVerificationStatus,
    logoutUser,
    openAuthModal,
    updateUserIntent,
    validateBvn,
    currentPath,
    updateNotifications,
    notificationsList,
    unreadNotificationCount,
    pushStatus,
    enablePushNotifications,
    disablePushNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    chatThreads,
    unreadChatCount,
    openChatDrawer,
    showToast,
    navigate,
    formatPrice,
  } = useMarketplace();

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [secActionBusy, setSecActionBusy] = useState(false);
  const [quickBvn, setQuickBvn] = useState(() => user.bvn || '');
  const [quickBvnBusy, setQuickBvnBusy] = useState(false);
  const [quickBvnMsg, setQuickBvnMsg] = useState('');

  const [activeTab, setActiveTab] = useState<AccountTab>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('tab');
      if (
        p === 'profile' ||
        p === 'wallet' ||
        p === 'saved' ||
        p === 'bookings' ||
        p === 'messages' ||
        p === 'inspections' ||
        p === 'payments' ||
        p === 'workspace' ||
        p === 'notifications' ||
        p === 'security'
      ) {
        return p;
      }
    }
    return 'profile';
  });

  useEffect(() => {
    const qs = currentPath.includes('?') ? currentPath.split('?')[1] : '';
    const p = new URLSearchParams(qs).get('tab');
    if (
      p === 'profile' ||
      p === 'wallet' ||
      p === 'saved' ||
      p === 'bookings' ||
      p === 'messages' ||
      p === 'inspections' ||
      p === 'payments' ||
      p === 'workspace' ||
      p === 'notifications' ||
      p === 'security'
    ) {
      setActiveTab(p);
    }
  }, [currentPath]);

  // Account security form state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const [deletePw, setDeletePw] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Google Workspace live state
  const [driveFiles, setDriveFiles] = useState<WorkspaceDriveFile[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<WorkspaceCalendarEvent[]>([]);
  const [wsLoading, setWsLoading] = useState(false);
  const [wsError, setWsError] = useState('');

  // Quick Workspace Doc creator
  const [docTitle, setDocTitle] = useState('SMART ASSETZ Acquisition Summary');
  const [docBody, setDocBody] = useState(
    'Property summary and due diligence checklist prepared via SMART ASSETZ.'
  );

  // Confirmation modal state (for destructive / mutating actions)
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Confirm',
    onConfirm: () => {},
  });

  const savedListings = listings.filter((l) => savedIds.includes(l.id));

  const loadWorkspaceData = async (token: string) => {
    setWsLoading(true);
    setWsError('');
    try {
      const [files, events] = await Promise.all([
        listWorkspaceDriveFiles(token),
        listWorkspaceCalendarEvents(token),
      ]);
      setDriveFiles(files);
      setCalendarEvents(events);
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Unable to sync Google Workspace data.');
    } finally {
      setWsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'workspace' && workspaceToken) {
      loadWorkspaceData(workspaceToken);
    }
  }, [activeTab, workspaceToken]);

  const handleDownloadReceipt = (bookingId: string) => {
    const b = bookings.find((item) => item.id === bookingId);
    if (!b) return;
    const text = [
      'SMART ASSETZ — OFFICIAL BOOKING RECEIPT',
      'Operated by AYSMART INVESTMENT LIMITED',
      '========================================',
      `Booking Reference : ${b.reference}`,
      `Listing           : ${b.listingTitle}`,
      `Sector / City     : ${b.sector.toUpperCase()} · ${b.city}`,
      b.roomSummary ? `Reservation       : ${b.roomSummary}` : '',
      b.checkIn && b.checkOut ? `Dates             : ${b.checkIn} to ${b.checkOut}` : '',
      `Amount Paid       : ${formatNaira(b.totalAmount)}`,
      `Payment Gateway   : ${b.paymentProvider}`,
      `Status            : ${b.status}`,
      `Issued Date       : ${b.createdAt}`,
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${b.reference}_Receipt.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Downloaded receipt ${b.reference}_Receipt.txt`);
  };

  const handleSaveBookingToDocs = async (bookingId: string) => {
    const b = bookings.find((item) => item.id === bookingId);
    if (!b) return;
    const token = workspaceToken || (await connectGoogleWorkspace());
    if (!token) return;
    try {
      await createWorkspaceDocument(
        token,
        `SMART ASSETZ Receipt — ${b.reference}`,
        `OFFICIAL BOOKING RECEIPT\nReference: ${b.reference}\nProperty: ${b.listingTitle}\nCity: ${b.city}\nSummary: ${b.roomSummary || b.sector}\nTotal Paid: ${formatNaira(b.totalAmount)} via ${b.paymentProvider}\nStatus: ${b.status}`
      );
      showToast(`Receipt ${b.reference} saved to Google Docs!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Google Docs export failed.', 'error');
    }
  };

  const handleAddStayToCalendar = async (bookingId: string) => {
    const b = bookings.find((item) => item.id === bookingId);
    if (!b) return;
    const token = workspaceToken || (await connectGoogleWorkspace());
    if (!token) return;
    try {
      const startDate = b.checkIn || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      await createWorkspaceCalendarEvent(token, {
        summary: `SMART ASSETZ Stay Check-In (${b.reference})`,
        location: `${b.listingTitle}, ${b.city}`,
        description: `Reservation: ${b.roomSummary || b.sector}\nAmount Paid: ${formatNaira(b.totalAmount)}`,
        startIso: `${startDate}T14:00:00+01:00`,
        endIso: `${startDate}T15:00:00+01:00`,
      });
      showToast(`Added check-in reminder for ${b.reference} to Google Calendar.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Calendar sync failed.', 'error');
    }
  };

  const isEmailVerified = user.emailVerified || user.emailOtpVerified;

  const tabs: { id: AccountTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'profile', label: 'Role, KYC & Plans', icon: UserCheck },
    { id: 'wallet', label: 'Wallet & Rewards', icon: Wallet },
    { id: 'bookings', label: 'Bookings & Stays', icon: Calendar },
    {
      id: 'messages',
      label: unreadChatCount > 0 ? `Messages (${unreadChatCount})` : `Messages (${chatThreads.length})`,
      icon: MessageSquare,
    },
    { id: 'saved', label: `Saved (${savedListings.length})`, icon: Heart },
    { id: 'inspections', label: 'Inspections & Offers', icon: FileText },
    { id: 'payments', label: 'Payment History', icon: CreditCard },
    { id: 'workspace', label: 'Google Workspace', icon: FolderOpen },
    { id: 'notifications', label: 'Alerts & Preferences', icon: Bell },
    { id: 'security', label: 'Security & Password', icon: Lock },
  ];

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPw.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    setPwBusy(true);
    try {
      await changeAccountPassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setPwBusy(false);
    }
  };

  const handlePermanentDelete = async () => {
    setDeleteError('');
    setDeleteBusy(true);
    try {
      await deleteUserAccount(deletePw || undefined);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete account right now.'
      );
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleAvatarFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Select a JPG, PNG, or WebP photo from your device.', 'error');
      e.target.value = '';
      return;
    }
    setAvatarBusy(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          const maxDim = 256;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          canvas.width = Math.max(64, Math.round(img.width * scale));
          canvas.height = Math.max(64, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const compressed = canvas.toDataURL('image/jpeg', 0.85);
            await updateUserAvatar(compressed);
          }
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Unable to save profile photo right now.',
            'error'
          );
        } finally {
          setAvatarBusy(false);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-8 pb-24 md:pb-12">
      {/* Unified Consumer Header with Avatar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3.5 sm:items-center">
          <div className="relative shrink-0">
            {user.isAuthenticated && user.avatarUrl?.trim() ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-[#3E0A6E]/25 bg-gradient-to-br from-[#3E0A6E] to-[#5B1696] font-display text-lg font-black text-[#F5A800]">
                {user.isAuthenticated
                  ? (user.fullName || user.name || 'SA')
                      .trim()
                      .split(/\s+/)
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()
                  : 'SA'}
              </div>
            )}
            {user.isAuthenticated && (
              <label
                title="Upload profile photo from device"
                className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#3E0A6E] text-[#F5A800] shadow-md hover:bg-[#4A0D7A]"
              >
                <Camera className="h-3.5 w-3.5" />
                <input
                  type="file"
                  accept="image/*"
                  disabled={avatarBusy}
                  onChange={handleAvatarFileSelected}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs font-semibold text-violet-700 dark:text-violet-400">
              <span>MY ACCOUNT HUB</span>
              <span aria-hidden="true">·</span>
              <span>{user.preferredPortalRole}</span>
              {user.isAuthenticated && (
                <>
                  <span aria-hidden="true">·</span>
                  {isEmailVerified ? (
                    <span className="inline-flex items-center gap-1 text-[#059669]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={openAuthModal}
                      className="inline-flex items-center gap-1 text-amber-600 underline hover:text-amber-700"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Verify Email Required
                    </button>
                  )}
                </>
              )}
            </div>
            <h1 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white truncate">
              {user.fullName}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user.email || 'Not signed in'} {user.phone ? `· ${user.phone}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Primary Account Intent"
            value={user.intent}
            onChange={(e) => updateUserIntent(e.target.value as UserIntent)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="Buyer/Tenant">Buyer / Tenant</option>
            <option value="Landlord / Landlady">Landlord / Landlady</option>
            <option value="Agent">Agent</option>
            <option value="Seller">Seller</option>
            <option value="Student">Student</option>
            <option value="Traveller">Shortlet / Traveller</option>
          </select>

          {!user.isAuthenticated ? (
            <button
              type="button"
              onClick={openAuthModal}
              className="h-10 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED]"
            >
              Sign In / Create Account
            </button>
          ) : (
            <button
              type="button"
              onClick={logoutUser}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          )}
        </div>
      </div>

      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Account Sections"
        className="no-scrollbar mt-6 flex items-center gap-2 overflow-x-auto border-b border-slate-200 pb-3 dark:border-slate-800"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#5B21B6] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 0: PROFILE HUB — VERIFICATION GATE, AVATAR PICKER, ROLE SELECTION, KYC & PLANS */}
      {activeTab === 'profile' && (
        <div className="mt-6 space-y-6">
          {/* Quick Link to Dedicated Company Profile, 5-Portal Guide, App Downloads & Roadmap */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-violet-200/80 bg-gradient-to-r from-[#1E0638] via-[#2F0A59] to-[#1A0533] p-4 text-white sm:flex-row sm:items-center sm:p-5 dark:border-violet-500/30">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#FDE047]">
                AY SMART INVESTMENT LIMITED · Official App Profile
              </div>
              <h2 className="mt-0.5 font-display text-sm sm:text-base font-extrabold text-white">
                Company Profile, 5-Portal Guide, App Downloads &amp; Product Roadmap
              </h2>
              <p className="mt-0.5 text-xs text-violet-100/80">
                Explore how Land, Properties, Hostels, Shortlets, Hotels &amp; Smart Coins work, install on iOS/Android, or view Privacy &amp; Terms.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A800] to-[#FDE047] px-4 text-xs font-extrabold text-[#160529] shadow-sm transition hover:opacity-95"
              >
                <span>Open Company &amp; Roadmap</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/privacy')}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15"
              >
                Privacy &amp; Terms
              </button>
            </div>
          </div>

          {/* Step 1: Verification Status + Avatar Studio */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Email Verification Gate + Quick Avatar */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#5B21B6] dark:text-violet-400">
                    Step 1 · Identity &amp; Avatar
                  </span>
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Account Verification &amp; Avatar
                  </h2>
                </div>
                {user.isAuthenticated && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      isEmailVerified
                        ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/40'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                    }`}
                  >
                    {isEmailVerified ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                    {isEmailVerified ? 'Email Verified' : 'Verify First'}
                  </span>
                )}
              </div>

              {!user.isAuthenticated ? (
                <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/70 p-4 text-xs dark:border-violet-800 dark:bg-violet-950/30">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Sign up &amp; verify your account first to unlock your custom Avatar, Role Selection, KYC Verification, and Basic / Standard / Premium Plans.
                  </p>
                  <button
                    type="button"
                    onClick={openAuthModal}
                    className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 text-xs font-bold text-white hover:bg-[#7C3AED]"
                  >
                    <span>Sign Up / Sign In</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : !isEmailVerified ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <p className="font-bold">Verify your email before choosing a role</p>
                  <p className="mt-1">
                    Enter your 6-digit verification code or confirm the link sent to {user.email}.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={openAuthModal}
                      className="rounded-xl bg-[#5B21B6] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7C3AED]"
                    >
                      Verify Code Now
                    </button>
                    <button
                      type="button"
                      onClick={() => void refreshEmailVerificationStatus()}
                      className="rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
                    >
                      Check Link Status
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/25 dark:text-emerald-200">
                  <div className="flex items-center gap-2 font-bold text-[#059669] dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Verified SMART ASSETZ Account</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                    Your identity is verified. Customize your avatar, select your active role, complete KYC, and pick a subscription tier below.
                  </p>
                </div>
              )}

              {/* Avatar Picker & Upload */}
              <div className="mt-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Choose Avatar or Upload Photo
                  </span>
                  {user.isAuthenticated && (
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#5B21B6] hover:bg-violet-50 dark:border-slate-700 dark:text-violet-300">
                      <Camera className="h-3 w-3" />
                      <span>{avatarBusy ? 'Saving...' : 'Upload Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={avatarBusy}
                        onChange={handleAvatarFileSelected}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6 lg:grid-cols-3">
                  {AVATAR_PRESETS.map((preset) => {
                    const selected = user.avatarUrl === preset.dataUri;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={avatarBusy}
                        onClick={async () => {
                          if (!user.isAuthenticated) {
                            openAuthModal();
                            return;
                          }
                          setAvatarBusy(true);
                          try {
                            await updateUserAvatar(preset.dataUri);
                          } finally {
                            setAvatarBusy(false);
                          }
                        }}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition ${
                          selected
                            ? 'border-[#5B21B6] bg-violet-50 ring-2 ring-violet-500/20 dark:border-violet-400 dark:bg-violet-950/40'
                            : 'border-slate-200 hover:border-violet-300 dark:border-slate-800 dark:hover:border-slate-700'
                        }`}
                      >
                        <img
                          src={preset.dataUri}
                          alt={preset.label}
                          className="h-10 w-10 rounded-full object-cover"
                        />
                        <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 leading-tight line-clamp-1">
                          {preset.label.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Step 2: Role Selection + Step 3: KYC Check */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#5B21B6] dark:text-violet-400">
                    Step 2 · Role &amp; KYC Setup
                  </span>
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Select Your Marketplace or Partner Role
                  </h2>
                </div>
                {user.isAuthenticated && isPartnerAccountRole(user.role) && user.preferredPortalRole && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(ROLE_TO_ROUTE[user.preferredPortalRole!] || '/partner-overview')
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    <span>Open {user.preferredPortalRole} Portal</span>
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Consumer Roles (Buy, Rent &amp; Stay)
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {PROFILE_CONSUMER_ROLES.map((item) => {
                      const active = user.intent === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => updateUserIntent(item.value)}
                          className={`rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-[#5B21B6] bg-violet-50/90 text-violet-950 ring-2 ring-violet-500/20 dark:border-violet-400 dark:bg-violet-950/40 dark:text-white'
                              : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold">{item.label}</span>
                            {active && <CheckCircle2 className="h-3.5 w-3.5 text-[#5B21B6] dark:text-violet-300 shrink-0" />}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            {item.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5B21B6] dark:text-violet-400">
                    Partner Roles (List Properties &amp; Host Stays — KYC Required)
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {PROFILE_PARTNER_ROLES.map((item) => {
                      const active = user.intent === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => updateUserIntent(item.value)}
                          className={`rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-[#5B21B6] bg-violet-50/90 text-violet-950 ring-2 ring-violet-500/20 dark:border-violet-400 dark:bg-violet-950/40 dark:text-white'
                              : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold">{item.label}</span>
                            {active && <CheckCircle2 className="h-3.5 w-3.5 text-[#5B21B6] dark:text-violet-300 shrink-0" />}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            {item.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inline KYC & Quick BVN Check */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Landmark className="h-4 w-4 text-[#059669]" />
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          KYC Status:{' '}
                          <span
                            className={
                              user.verificationStatus === 'VERIFIED'
                                ? 'text-[#059669]'
                                : user.verificationStatus === 'PENDING_KYC'
                                  ? 'text-amber-600'
                                  : 'text-slate-500'
                            }
                          >
                            {user.verificationStatus === 'VERIFIED'
                              ? 'Verified & Approved'
                              : user.verificationStatus === 'PENDING_KYC'
                                ? 'Under Admin Review'
                                : 'Not Submitted Yet'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          BVN Check: {user.bvnVerified ? 'BVN Validated' : 'Pending 11-digit BVN verification'} · Onboarding: {user.onboardingCompleted ? 'Submitted' : 'Incomplete'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('/onboarding')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7C3AED]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{user.onboardingCompleted ? 'Update Full KYC' : 'Complete Full KYC'}</span>
                    </button>
                  </div>

                  {user.isAuthenticated && !user.bvnVerified && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <input
                        type="text"
                        maxLength={11}
                        value={quickBvn}
                        onChange={(e) => setQuickBvn(e.target.value.replace(/\D/g, '').slice(0, 11))}
                        placeholder="Enter 11-digit BVN for quick KYC check"
                        aria-label="11-digit BVN"
                        className="h-9 min-w-[210px] flex-1 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={quickBvnBusy || quickBvn.length !== 11 || !isEmailVerified}
                        onClick={async () => {
                          setQuickBvnBusy(true);
                          setQuickBvnMsg('');
                          try {
                            const parts = (user.fullName || '').trim().split(/\s+/);
                            const res = await validateBvn({
                              bvn: quickBvn,
                              firstName: parts[0],
                              lastName: parts.slice(1).join(' ') || undefined,
                            });
                            setQuickBvnMsg(res.message);
                            showToast('BVN verified! Complete bank & CAC details in Full KYC.', 'success');
                          } catch (err) {
                            setQuickBvnMsg(err instanceof Error ? err.message : 'BVN check failed.');
                          } finally {
                            setQuickBvnBusy(false);
                          }
                        }}
                        className="h-9 rounded-lg bg-[#059669] px-3.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {quickBvnBusy ? 'Validating...' : 'Verify BVN'}
                      </button>
                      {quickBvnMsg && (
                        <p className="w-full text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          {quickBvnMsg}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Step 3: Existing Basic, Standard & Premium Subscription Plans */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5B21B6] dark:text-violet-400">
                <Sparkles className="h-4 w-4" />
                <span>Step 3 · Subscription Plans (Basic · Standard · Premium)</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/subscriptions')}
                className="text-xs font-semibold text-slate-600 underline hover:text-[#5B21B6] dark:text-slate-300"
              >
                Open Full Billing Page →
              </button>
            </div>
            <PartnerSubscriptionPlans compactHeader />
          </div>
        </div>
      )}

      {/* TAB: LIVE MESSAGES */}
      {activeTab === 'messages' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Buyer &amp; Partner Live Chat Inbox
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Real-time conversations synced via Firestore for inspections, title verification, and stays.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openChatDrawer()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#7C3AED] shrink-0"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Open Full Live Inbox
            </button>
          </div>

          {chatThreads.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                No conversations yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Visit any property, land parcel, hostel, shortlet, or hotel listing and tap &ldquo;Live Chat&rdquo; to message the partner directly.
              </p>
              <button
                type="button"
                onClick={() => navigate('/search')}
                className="mt-4 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                Browse Verified Listings
              </button>
            </div>
          ) : (
            <div className="grid gap-3">
              {chatThreads.map((thread) => {
                const unread =
                  thread.buyerUid === user.id
                    ? thread.buyerUnreadCount
                    : thread.partnerUnreadCount;
                return (
                  <div
                    key={thread.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {thread.listingImage && (
                        <img
                          src={thread.listingImage}
                          alt={thread.listingTitle}
                          className="h-12 w-14 shrink-0 rounded-xl object-cover bg-slate-200 dark:bg-slate-800"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {thread.listingTitle}
                          </span>
                          {unread > 0 && (
                            <span className="rounded-full bg-[#059669] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                              {unread} new
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-violet-700 dark:text-violet-400">
                          {thread.partnerName} · {thread.partnerCompany} ({thread.city})
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {thread.lastMessageText || 'Conversation opened'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openChatDrawer(thread.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-800 hover:border-violet-500 hover:text-violet-700 dark:border-slate-700 dark:text-slate-100 shrink-0"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Open Chat
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: SAVED LISTINGS */}
      {activeTab === 'wallet' && (
        <section className="space-y-4">
          <WalletAndRewardsPanel />
        </section>
      )}

      {activeTab === 'saved' && (
        <div className="mt-6">
          {savedListings.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="font-display text-lg font-bold">No saved listings yet</p>
              <button
                type="button"
                onClick={() => navigate('/land')}
                className="mt-4 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white"
              >
                Explore Marketplace
              </button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {savedListings.map((item) => (
                <ListingCard key={item.id} listing={item} showCompareToggle={item.sector === 'properties'} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ACTIVE BOOKINGS & RESERVATIONS */}
      {activeTab === 'bookings' && (
        <div className="mt-6 space-y-6">
          {bookings.length === 0 && smartRides.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No active reservations or Smart Ride requests yet.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Browse verified shortlets, hotels, and student hostels to reserve your stay.
              </p>
              <button
                type="button"
                onClick={() => navigate('/shortlets')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                Explore Verified Stays
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">{b.reference}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{b.sector}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            b.status === 'Confirmed'
                              ? 'text-[#059669]'
                              : b.status === 'Cancelled'
                              ? 'text-red-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {b.status}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                        {b.listingTitle}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {b.roomSummary} {b.checkIn && b.checkOut ? `· ${b.checkIn} to ${b.checkOut}` : ''}
                      </p>
                      <p className="mt-1 font-display text-sm font-extrabold text-violet-700 tabular-nums dark:text-violet-400">
                        {formatPrice(b.totalAmount)} ({b.paymentProvider})
                      </p>

                      {b.status !== 'Cancelled' && (b.sector === 'shortlets' || b.sector === 'hotels') && (
                        <div className="mt-2.5 max-w-md">
                          <StayCountdownTimer booking={b} />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadReceipt(b.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Receipt
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveBookingToDocs(b.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <FileText className="h-3.5 w-3.5 text-violet-700" />
                        Save to Docs
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddStayToCalendar(b.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Calendar className="h-3.5 w-3.5 text-violet-700" />
                        Sync Calendar
                      </button>
                      {b.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: `Cancel Booking ${b.reference}?`,
                              description: `This will cancel your reservation for "${b.listingTitle}" and trigger refund processing per the property cancellation policy.`,
                              confirmLabel: 'Confirm Cancellation',
                              onConfirm: () => cancelBooking(b.id),
                            })
                          }
                          className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {smartRides.length > 0 && (
                <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Car className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Smart Ride Requests ({smartRides.length})
                    </h3>
                  </div>
                  <div className="space-y-3">
                    {smartRides.map((ride) => {
                      const dispatchMsg = encodeURIComponent(
                        `Hello SMART ASSETZ Dispatch, following up on Smart Ride ${ride.reference} (${ride.vehicleClass}) in ${ride.city} on ${ride.pickupDate} at ${ride.pickupTime}. Pickup: ${ride.pickupAddress} -> ${ride.dropoffDestination}.`
                      );
                      return (
                        <div
                          key={ride.id}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {ride.reference}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{ride.vehicleClass}</span>
                              <span aria-hidden="true">·</span>
                              <span>{ride.city}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-semibold ${
                                  ride.status === 'Cancelled'
                                    ? 'text-red-600'
                                    : ride.status === 'Completed' || ride.status === 'Driver Assigned'
                                      ? 'text-[#059669]'
                                      : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {ride.status}
                              </span>
                            </div>
                            <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                              {ride.pickupAddress} → {ride.dropoffDestination}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                              {ride.pickupDate} at {ride.pickupTime} · Est. {formatPrice(ride.estimatedFareNaira)}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={`https://wa.me/2348063844056?text=${dispatchMsg}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              WhatsApp Dispatch
                            </a>
                            {ride.status === 'Requested' && (
                              <button
                                type="button"
                                onClick={() => updateSmartRideStatus(ride.id, 'Cancelled')}
                                className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30"
                              >
                                Cancel Ride
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: SCHEDULED INSPECTIONS & OFFERS */}
      {activeTab === 'inspections' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              Scheduled Inspections ({inspections.length})
            </h2>
            <div className="space-y-3">
              {inspections.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  No scheduled physical or virtual inspections yet. Open any verified property or hotel to reserve a calendar slot.
                </div>
              ) : (
                inspections.map((insp) => {
                  const isVirtual = insp.inspectionMode === 'virtual';
                  return (
                    <div
                      key={insp.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <button
                            type="button"
                            onClick={() => navigate(`/listing/${insp.listingId}`)}
                            className="text-left font-bold text-slate-900 hover:text-[#5B21B6] dark:text-white dark:hover:text-violet-400"
                          >
                            {insp.listingTitle}
                          </button>
                          {insp.reference && (
                            <div className="mt-0.5 font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                              {insp.reference}
                            </div>
                          )}
                        </div>
                        <span
                          className={`font-semibold ${
                            insp.status === 'Cancelled'
                              ? 'text-red-600 dark:text-red-400'
                              : insp.status === 'Completed'
                                ? 'text-slate-600 dark:text-slate-400'
                                : 'text-[#059669]'
                          }`}
                        >
                          {insp.status}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-slate-600 tabular-nums dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#5B21B6] dark:text-violet-400">
                          {isVirtual ? (
                            <Video className="h-3.5 w-3.5" />
                          ) : (
                            <MapPin className="h-3.5 w-3.5 text-[#059669]" />
                          )}
                          {isVirtual
                            ? `Virtual (${insp.virtualPlatform || 'Live Video'})`
                            : 'Physical On-Site'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {insp.preferredDate} at {insp.preferredTime} WAT
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{insp.city}</span>
                      </div>

                      {isVirtual && insp.meetingLink && insp.status === 'Scheduled' && (
                        <div className="mt-1.5">
                          <a
                            href={insp.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#5B21B6] hover:underline dark:text-violet-400"
                          >
                            Join Virtual Walkthrough <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}

                      {!isVirtual && insp.listingAddress && (
                        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          Location: {insp.listingAddress}
                        </div>
                      )}

                      {insp.notes && (
                        <div className="mt-1.5 text-slate-600 dark:text-slate-300">{insp.notes}</div>
                      )}

                      {insp.status === 'Scheduled' && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateInspectionStatus(insp.id, 'Cancelled')}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
                          >
                            Cancel Slot
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/listing/${insp.listingId}`)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900"
                          >
                            View Property
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              Acquisition Offers ({offers.length})
            </h2>
            <div className="space-y-3">
              {offers.map((off) => (
                <div
                  key={off.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950 tabular-nums"
                >
                  <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                    <span>{off.listingTitle}</span>
                    <span className="text-violet-700 dark:text-violet-400">{off.status}</span>
                  </div>
                  <div className="mt-1 text-slate-600 dark:text-slate-300">
                    Offered: <span className="font-bold">{formatPrice(off.offeredAmount)}</span> vs Asking{' '}
                    {formatPrice(off.askingAmount)} · {off.paymentTerms}
                  </div>
                  {off.docUrl && (
                    <a
                      href={off.docUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline"
                    >
                      Open Google Docs Offer Letter <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PAYMENT HISTORY */}
      {activeTab === 'payments' && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[600px] text-left text-sm tabular-nums">
            <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3.5">Reference</th>
                <th className="px-5 py-3.5">Property / Stay</th>
                <th className="px-5 py-3.5">Gateway</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="px-5 py-3.5 font-mono text-xs font-bold">{b.reference}</td>
                  <td className="px-5 py-3.5 text-xs font-medium">{b.listingTitle}</td>
                  <td className="px-5 py-3.5 text-xs">{b.paymentProvider}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">{b.createdAt}</td>
                  <td className="px-5 py-3.5 text-right font-bold">{formatPrice(b.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: GOOGLE WORKSPACE HUB (Drive, Calendar, Docs) */}
      {activeTab === 'workspace' && (
        <div className="mt-6 space-y-6">
          {!workspaceToken ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Connect Google Drive, Calendar & Docs
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-400">
                Sign in with Google to browse and manage your SMART ASSETZ property dossiers in Drive,
                sync inspections on Google Calendar, and generate Offer Letters in Google Docs.
              </p>
              <button
                type="button"
                onClick={() => connectGoogleWorkspace()}
                className="gsi-material-button mx-auto mt-5 max-w-xs"
              >
                <div className="gsi-material-button-content-wrapper">
                  <span className="gsi-material-button-contents">Sign in with Google</span>
                </div>
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#059669]">
                  Connected to Google Workspace ({user.email})
                </p>
                <button
                  type="button"
                  onClick={() => loadWorkspaceData(workspaceToken)}
                  disabled={wsLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${wsLoading ? 'animate-spin' : ''}`} />
                  Refresh Workspace
                </button>
              </div>

              {wsError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {wsError}
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-3">
                {/* Google Drive Dossiers */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display text-base font-bold">Google Drive Files</h3>
                    <button
                      type="button"
                      onClick={async () => {
                        const f = await saveDossierToGoogleDrive(
                          workspaceToken,
                          `SMART_ASSETZ_Portfolio_Note_${Date.now()}.txt`,
                          `Saved Listings Count: ${savedListings.length}\nActive Bookings: ${bookings.length}`
                        );
                        setDriveFiles((prev) => [f, ...prev]);
                        showToast(`Created "${f.name}" in Google Drive.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800 dark:bg-violet-950/60 dark:text-violet-300"
                    >
                      <Plus className="h-3.5 w-3.5" /> Save Note
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    {driveFiles.length === 0 ? (
                      <p className="text-slate-500">No app-managed Drive files yet.</p>
                    ) : (
                      driveFiles.map((file) => (
                        <div
                          key={file.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 p-2.5 dark:border-slate-800"
                        >
                          <span className="truncate font-medium">{file.name}</span>
                          <button
                            type="button"
                            aria-label={`Delete ${file.name} from Google Drive`}
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: `Delete "${file.name}" from Google Drive?`,
                                description:
                                  'This will permanently remove the selected file from your Google Drive.',
                                confirmLabel: 'Delete File',
                                onConfirm: async () => {
                                  await deleteWorkspaceDriveFile(workspaceToken, file.id);
                                  setDriveFiles((prev) => prev.filter((x) => x.id !== file.id));
                                  showToast(`Deleted "${file.name}" from Google Drive.`, 'info');
                                },
                              })
                            }
                            className="rounded-lg p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Google Calendar Events */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="font-display text-base font-bold mb-3">Google Calendar Visits</h3>
                  <div className="space-y-2 text-xs">
                    {calendarEvents.length === 0 ? (
                      <p className="text-slate-500">No upcoming events returned.</p>
                    ) : (
                      calendarEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 p-2.5 dark:border-slate-800"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{ev.summary}</div>
                            <div className="text-[11px] text-slate-500">
                              {ev.start.dateTime || ev.start.date}
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove event ${ev.summary}`}
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: `Remove "${ev.summary}" from Google Calendar?`,
                                description:
                                  'This will delete the scheduled event from your primary Google Calendar.',
                                confirmLabel: 'Remove Event',
                                onConfirm: async () => {
                                  await deleteWorkspaceCalendarEvent(workspaceToken, ev.id);
                                  setCalendarEvents((prev) => prev.filter((x) => x.id !== ev.id));
                                  showToast('Calendar event removed.', 'info');
                                },
                              })
                            }
                            className="rounded-lg p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Google Docs Generator */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="font-display text-base font-bold mb-3">Create Google Doc</h3>
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <textarea
                      rows={3}
                      value={docBody}
                      onChange={(e) => setDocBody(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const created = await createWorkspaceDocument(
                          workspaceToken,
                          docTitle,
                          docBody
                        );
                        showToast(`Created Google Doc "${created.title}".`);
                        loadWorkspaceData(workspaceToken);
                      }}
                      className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                    >
                      Generate in Google Docs
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 7: PROFILE & SECURITY (Locked Fields, Password Change, Account Deletion) */}
      {activeTab === 'security' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Locked Identity Fields + Verification Status */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Verified Identity (Locked Fields)
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-slate-500">Immutable</span>
            </div>

            {!user.isAuthenticated ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950">
                <p className="text-slate-600 dark:text-slate-300">
                  Sign in with Email/Password, Google, or Apple to view and manage your security settings.
                </p>
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="mt-3 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  Open Sign In
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="locked-full-name"
                    className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    <Lock className="h-3 w-3 text-slate-400" />
                    Full Legal Name (Locked)
                  </label>
                  <input
                    id="locked-full-name"
                    type="text"
                    value={user.fullName}
                    disabled
                    readOnly
                    className="h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="locked-email"
                    className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    <Lock className="h-3 w-3 text-slate-400" />
                    Registered Email Address (Locked)
                  </label>
                  <input
                    id="locked-email"
                    type="email"
                    value={user.email}
                    disabled
                    readOnly
                    className="h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 font-mono text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                  />
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  For booking and escrow safety, Full Legal Name and Email remain locked after signup.
                </p>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-3 dark:border-slate-800 dark:bg-slate-950">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        Email Security Verification
                      </div>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                        {isEmailVerified
                          ? 'Verified — All bookings & features unlocked.'
                          : 'Pending — Verify via 6-digit code or confirmation email.'}
                      </div>
                    </div>
                    {isEmailVerified ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#059669]">
                        <ShieldCheck className="h-4 w-4" />
                        Verified
                      </span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={openAuthModal}
                          className="rounded-lg bg-[#5B21B6] px-3 py-1.5 font-semibold text-white"
                        >
                          Enter Code
                        </button>
                        <button
                          type="button"
                          onClick={() => void refreshEmailVerificationStatus()}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                        >
                          Refresh
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Two-Factor Authentication Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        Two-Factor Authentication (2FA)
                      </div>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                        Require a 6-digit email verification code whenever signing in.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={secActionBusy}
                      onClick={async () => {
                        setSecActionBusy(true);
                        try {
                          await toggleTwoFactor(!user.twoFactorEnabled);
                        } finally {
                          setSecActionBusy(false);
                        }
                      }}
                      className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                        user.twoFactorEnabled
                          ? 'bg-[#059669] text-white'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {user.twoFactorEnabled ? '2FA Enabled' : 'Enable 2FA'}
                    </button>
                  </div>

                  {/* Biometric Facial Recognition / Thumbprint / Passcode Unlock */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                        <Fingerprint className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                        <span>Biometric Unlock (Facial Recognition / Thumbprint)</span>
                      </div>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                        {!isBiometricSupported()
                          ? 'Biometrics is not supported by this browser.'
                          : user.biometricEnabled || rememberedAccount?.biometricReady
                            ? 'Active — Quick Face ID / Facial Scan & Fingerprint / Thumbprint unlock enabled.'
                            : 'Enable hardware Face ID, Windows Hello Facial Scan, or Thumbprint unlock on this device.'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isBiometricSupported() && (
                        <button
                          type="button"
                          disabled={secActionBusy}
                          onClick={async () => {
                            setSecActionBusy(true);
                            try {
                              await enableBiometricUnlock();
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : 'Unable to enable biometrics.',
                                'error'
                              );
                            } finally {
                              setSecActionBusy(false);
                            }
                          }}
                          className="rounded-lg bg-[#5B21B6] px-3 py-1.5 font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-60"
                        >
                          {user.biometricEnabled || rememberedAccount?.biometricReady
                            ? 'Re-Enroll Face / Thumb'
                            : 'Enable Face / Thumb'}
                        </button>
                      )}
                      {rememberedAccount && (
                        <button
                          type="button"
                          onClick={clearRememberedDevice}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-600 hover:text-red-600 dark:border-slate-700 dark:text-slate-300"
                        >
                          Forget Device
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Change Password + Permanent Account Deletion */}
          <div className="space-y-6 lg:col-span-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <KeyRound className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Change Password
                </h2>
              </div>

              {!user.isAuthenticated ? (
                <p className="mt-4 text-xs text-slate-500">Sign in to manage your password.</p>
              ) : user.authMethod !== 'password' ? (
                <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
                  Your account uses <span className="font-bold uppercase">{user.authMethod}</span> Sign-In. Password management is handled securely by your {user.authMethod === 'google' ? 'Google' : user.authMethod === 'facebook' ? 'Facebook' : 'Apple'} account provider.
                </p>
              ) : (
                <form onSubmit={handlePasswordUpdate} className="mt-4 space-y-3">
                  <div>
                    <label
                      htmlFor="sec-cur-pw"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Current Password (Re-authentication required)
                    </label>
                    <input
                      id="sec-cur-pw"
                      type="password"
                      required
                      value={currentPw}
                      onChange={(e) => setCurrentPw(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="sec-new-pw"
                        className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        New Password (8+ chars)
                      </label>
                      <input
                        id="sec-new-pw"
                        type="password"
                        required
                        minLength={8}
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="sec-conf-pw"
                        className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Confirm New Password
                      </label>
                      <input
                        id="sec-conf-pw"
                        type="password"
                        required
                        minLength={8}
                        value={confirmPw}
                        onChange={(e) => setConfirmPw(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  </div>
                  {pwError && <p className="text-xs font-semibold text-red-600">{pwError}</p>}
                  <button
                    type="submit"
                    disabled={pwBusy}
                    className="rounded-xl bg-[#5B21B6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-60"
                  >
                    {pwBusy ? 'Updating Password...' : 'Update Password'}
                  </button>
                </form>
              )}
            </section>

            {/* Permanent Account Deletion */}
            {user.isAuthenticated && (
              <section className="rounded-2xl border border-red-200 bg-red-50/40 p-6 dark:border-red-900/60 dark:bg-red-950/20">
                <div className="flex items-center gap-2 text-red-700 dark:text-red-400">
                  <AlertTriangle className="h-4 w-4" />
                  <h2 className="font-display text-base font-bold">
                    Permanent Account Deletion
                  </h2>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Deleting your account permanently removes your sign-in credentials and saved profile. Accounts with active bookings or unsettled payouts are protected until settled.
                </p>

                {user.authMethod === 'password' && (
                  <div className="mt-3">
                    <label
                      htmlFor="sec-del-pw"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Enter Current Password to Confirm Deletion
                    </label>
                    <input
                      id="sec-del-pw"
                      type="password"
                      value={deletePw}
                      onChange={(e) => setDeletePw(e.target.value)}
                      placeholder="Current password"
                      className="h-10 w-full rounded-xl border border-red-200 bg-white px-3 text-sm dark:border-red-900/60 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                )}

                {deleteError && (
                  <p className="mt-2 text-xs font-semibold text-red-600">{deleteError}</p>
                )}

                <button
                  type="button"
                  disabled={deleteBusy}
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: 'Permanently Delete Your Account?',
                      description:
                        'This action cannot be undone. Your account credentials and profile will be permanently removed if no active bookings or unsettled payouts exist.',
                      confirmLabel: 'Delete My Account',
                      onConfirm: handlePermanentDelete,
                    })
                  }
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{deleteBusy ? 'Checking & Deleting...' : 'Delete Account Permanently'}</span>
                </button>
              </section>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: NOTIFICATION PREFERENCES & WEB PUSH */}
      {activeTab === 'notifications' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            {/* Firebase Cloud Messaging Web Push Panel */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BellRing className="h-5 w-5 text-[#5B21B6] dark:text-violet-400" />
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Device Push Notifications
                  </h2>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                    pushStatus.enabled
                      ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/40'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {pushStatus.enabled ? 'Active' : pushStatus.permission === 'denied' ? 'Blocked' : 'Off'}
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                Receive instant browser and mobile alerts for listing approvals, booking confirmations, key handover countdowns, and partner enquiries.
              </p>

              {pushStatus.reason && (
                <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  {pushStatus.reason}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {pushStatus.enabled ? (
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={async () => {
                      setPushBusy(true);
                      try {
                        await disablePushNotifications();
                      } finally {
                        setPushBusy(false);
                      }
                    }}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    {pushBusy ? 'Updating...' : 'Pause Device Push'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pushBusy || !pushStatus.supported}
                    onClick={async () => {
                      setPushBusy(true);
                      try {
                        await enablePushNotifications();
                      } finally {
                        setPushBusy(false);
                      }
                    }}
                    className="rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-50"
                  >
                    {pushBusy ? 'Activating...' : 'Enable Web Push Alerts'}
                  </button>
                )}
              </div>
            </div>

            {/* Channel Checkboxes */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
                Alert Channels
              </h3>
              <div className="space-y-4 text-sm">
                {(
                  [
                    ['emailAlerts', 'Email Alerts (Receipts, Offers & Verification Updates)'],
                    ['smsAlerts', 'SMS Alerts (OTP & Inspection Reminders)'],
                    ['whatsappAlerts', 'WhatsApp Concierge Updates'],
                    ['priceDropAlerts', 'Listing Updates & New Land Allocation Alerts'],
                    ['inspectionReminders', 'Booking & 24-Hour Inspection Reminders'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-4 cursor-pointer">
                    <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(user.notifications[key])}
                      onChange={(e) =>
                        updateNotifications({
                          ...user.notifications,
                          [key]: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-violet-700"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Notification Inbox History */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Alert History ({notificationsList.length})
                </h2>
                <p className="text-xs text-slate-500">
                  {unreadNotificationCount} unread alert(s)
                </p>
              </div>
              {unreadNotificationCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#5B21B6] hover:bg-slate-50 dark:border-slate-700 dark:text-violet-400"
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark All Read
                </button>
              )}
            </div>

            {notificationsList.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                No alerts yet. Listing updates, booking confirmations, and partner enquiries will appear here.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {notificationsList.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      markNotificationRead(item.id);
                      if (item.link) navigate(item.link);
                    }}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors hover:border-violet-400 ${
                      !item.read
                        ? 'border-violet-200 bg-violet-50/40 dark:border-violet-900/50 dark:bg-violet-950/20'
                        : 'border-slate-100 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
                          {item.category.replace('_', ' ')}
                        </span>
                        {!item.read && (
                          <span className="h-2 w-2 rounded-full bg-[#5B21B6] dark:bg-violet-400" />
                        )}
                      </div>
                      <div className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {item.body}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      {item.createdAt.slice(0, 10)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmActionModal
        isOpen={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
        onConfirm={async () => {
          await confirmState.onConfirm();
          setConfirmState((prev) => ({ ...prev, open: false }));
        }}
      />
    </div>
  );
};
