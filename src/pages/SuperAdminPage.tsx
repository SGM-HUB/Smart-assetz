import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  Gift,
  Globe,
  KeyRound,
  MapPin,
  Megaphone,
  Pencil,
  Percent,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { getAuthBearerHeaders } from '../services/firebase';
import { formatNaira } from '../utils/marketplace';
import {
  AccountKycVerificationStatus,
  Listing,
  PartnerRole,
  PartnerSubscriptionTier,
  SectorType,
  SubscriptionStatus,
  SystemUserRole,
} from '../types/marketplace';
import { VerificationBadge } from '../components/VerificationBadge';
import { StayCountdownTimer } from '../components/StayCountdownTimer';
import { EditListingModal } from '../components/EditListingModal';
import { AdminReferralsPanel } from '../components/AdminReferralsPanel';
import { AdminFirebaseSetupWizard } from '../components/AdminFirebaseSetupWizard';
import { AdminPlayStorePackPanel } from '../components/AdminPlayStorePackPanel';
import { saveCompanyConfig, useCompanyConfig } from '../config/company';

type AdminTab = 'verification' | 'media' | 'boosts' | 'bookings' | 'commissions' | 'referrals' | 'governance' | 'playstore' | 'setup';
type GovernanceSubTab = 'users' | 'partners' | 'staff' | 'disputes' | 'locations' | 'company';

export const SuperAdminPage: React.FC = () => {
  const {
    listings,
    bookings,
    confirmKeyHandover,
    allUsers,
    adminUpdateUserRecord,
    partners,
    verificationDocs,
    reviewVerificationDoc,
    updateListingVerification,
    imageSubmissions,
    reviewImageSubmission,
    commissionConfigs,
    updateCommissionConfig,
    updatePartnerKycStatus,
    staffPermissions,
    addStaffMember,
    updateStaffPermission,
    reports,
    resolveReport,
    locationRegistry,
    addLocationEntry,
    addLandmarkToLocation,
    toggleLocationActive,
    clearDemoListings,
    promoBoosts,
    reviewPromoBoost,
    activityFeed,
    deleteActivityEvent,
    publishAdminBroadcast,
    openCreateListingModal,
    navigate,
    showToast,
  } = useMarketplace();

  const companyConfig = useCompanyConfig();
  const [companyDraft, setCompanyDraft] = useState(companyConfig);
  const [confirmClearDemos, setConfirmClearDemos] = useState(false);

  const [adminTab, setAdminTab] = useState<AdminTab>('verification');
  const [listingQueueFilter, setListingQueueFilter] = useState<'all' | 'pending' | 'verified'>('all');
  const [govTab, setGovTab] = useState<GovernanceSubTab>('users');
  const [rejectingListingId, setRejectingListingId] = useState<string | null>(null);
  const [listingRejectNote, setListingRejectNote] = useState('');
  const [editingListing, setEditingListing] = useState<Listing | null>(null);

  // Verification split-screen state
  const [docStatusFilter, setDocStatusFilter] = useState<
    'All' | 'Pending Review' | 'Approved' | 'Rejected'
  >('All');
  const [selectedDocId, setSelectedDocId] = useState<string>(verificationDocs[0]?.id || '');
  const [rejectionReason, setRejectionReason] = useState('');

  // Image Verification Gate split-screen state
  const [imgStatusFilter, setImgStatusFilter] = useState<
    'All' | 'Pending Admin Verification' | 'Approved' | 'Rejected'
  >('All');
  const [imgSectorFilter, setImgSectorFilter] = useState<SectorType | 'All'>('All');
  const [selectedImgId, setSelectedImgId] = useState<string>(imageSubmissions[0]?.id || '');
  const [imgReviewNote, setImgReviewNote] = useState('');

  // Ribbon Boost & Live Activity Banner moderation state
  const [boostFilter, setBoostFilter] = useState<
    'All' | 'Pending Admin Approval' | 'Approved & Live' | 'Rejected'
  >('All');
  const [boostNotesById, setBoostNotesById] = useState<Record<string, string>>({});
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastTargetPath, setBroadcastTargetPath] = useState('/search');
  const [broadcastSector, setBroadcastSector] = useState<SectorType>('properties');
  const [publishingBroadcast, setPublishingBroadcast] = useState(false);
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);

  const handlePublishBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMessage.trim()) {
      showToast('Enter a short official message to broadcast on the live scrolling banner.', 'error');
      return;
    }
    setPublishingBroadcast(true);
    try {
      await publishAdminBroadcast(broadcastMessage.trim(), broadcastTargetPath, broadcastSector);
      setBroadcastMessage('');
    } finally {
      setPublishingBroadcast(false);
    }
  };

  const handleDeleteTickerEvent = async (eventId: string) => {
    setDeletingEventId(eventId);
    try {
      await deleteActivityEvent(eventId);
    } finally {
      setDeletingEventId(null);
    }
  };

  const pendingBoostsCount = useMemo(
    () => promoBoosts.filter((b) => b.status === 'Pending Admin Approval').length,
    [promoBoosts]
  );

  const filteredBoosts = useMemo(
    () =>
      promoBoosts.filter((b) => (boostFilter === 'All' ? true : b.status === boostFilter)),
    [promoBoosts, boostFilter]
  );

  const filteredDocs = useMemo(
    () =>
      verificationDocs.filter((d) =>
        docStatusFilter === 'All' ? true : d.status === docStatusFilter
      ),
    [verificationDocs, docStatusFilter]
  );

  const selectedDoc =
    filteredDocs.find((d) => d.id === selectedDocId) || filteredDocs[0] || verificationDocs[0];
  const linkedListing = listings.find((l) => l.id === selectedDoc?.listingId);
  const linkedPartner = partners.find((p) => p.id === selectedDoc?.partnerId);

  const filteredImages = useMemo(
    () =>
      imageSubmissions.filter((item) => {
        if (imgStatusFilter !== 'All' && item.status !== imgStatusFilter) return false;
        if (imgSectorFilter !== 'All' && item.sector !== imgSectorFilter) return false;
        return true;
      }),
    [imageSubmissions, imgStatusFilter, imgSectorFilter]
  );

  const selectedImg =
    filteredImages.find((i) => i.id === selectedImgId) || filteredImages[0] || imageSubmissions[0];
  const linkedImgListing = listings.find((l) => l.id === selectedImg?.listingId);
  const linkedImgPartner = partners.find((p) => p.id === selectedImg?.partnerId);

  const queuedListings = useMemo(() => {
    const rank = { pending: 0, unverified: 1, verified: 2 };
    return [...listings]
      .filter((item) => {
        const live = isListingApprovedPublic(item);
        if (listingQueueFilter === 'pending') return !live;
        if (listingQueueFilter === 'verified') return live;
        return true;
      })
      .sort((a, b) => rank[a.verificationStatus] - rank[b.verificationStatus]);
  }, [listings, listingQueueFilter]);

  const pendingListingsCount = useMemo(
    () => listings.filter((l) => !isListingApprovedPublic(l)).length,
    [listings]
  );

  const shortletBookings = useMemo(
    () => bookings.filter((b) => b.sector === 'shortlets' || b.category === 'SHORTLET'),
    [bookings]
  );

  const shortletLedgerMetrics = useMemo(() => {
    const active = shortletBookings.filter((b) => b.status !== 'Cancelled');
    const grossVolume = active.reduce((sum, b) => sum + b.totalAmount, 0);
    const cautionHeld = active.reduce((sum, b) => sum + (b.cautionDeposit || 0), 0);
    const escrowHeldCount = active.filter((b) => b.payoutStatus !== 'SETTLED').length;
    return {
      totalCount: shortletBookings.length,
      activeCount: active.length,
      grossVolume,
      cautionHeld,
      escrowHeldCount,
    };
  }, [shortletBookings]);

  const handleListingReviewDecision = async (
    listingId: string,
    title: string,
    sector: SectorType,
    imageCount: number,
    decision: 'APPROVED' | 'REJECTED',
    note: string
  ) => {
    if (decision === 'APPROVED' && sector === 'shortlets' && imageCount < 5) {
      showToast('Shortlets must have at least 5 uploaded photos before Admin approval.', 'error');
      return;
    }
    const targetVerification = decision === 'APPROVED' ? 'verified' : 'unverified';
    updateListingVerification(listingId, targetVerification, note);
    try {
      const headers = await getAuthBearerHeaders();
      await fetch(`/api/admin/listings/${encodeURIComponent(listingId)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ status: decision, note }),
      });
    } catch {
      // Client Firestore persistence already triggered in updateListingVerification
    }
    showToast(
      decision === 'APPROVED'
        ? `"${title}" approved & live on Consumer Marketplace!`
        : `"${title}" marked rejected with compliance note.`,
      decision === 'APPROVED' ? 'success' : 'info'
    );
  };

  // Split Calculator preview state
  const [calcSector, setCalcSector] = useState<SectorType>('shortlets');
  const [calcAmount, setCalcAmount] = useState<number>(500_000);
  const [calcGateway, setCalcGateway] = useState<'Paystack' | 'Flutterwave'>('Paystack');

  const splitBreakdown = useMemo(() => {
    const cfg = commissionConfigs.find((c) => c.sector === calcSector) || commissionConfigs[0];
    const gross = Math.max(0, calcAmount);
    const gatewayFee =
      calcGateway === 'Paystack'
        ? Math.min(2000, Math.round(gross * 0.015) + (gross >= 2500 ? 100 : 0))
        : Math.round(gross * 0.014);
    const platformPctFee = Math.round((gross * cfg.commissionPct) / 100);
    const totalAysmartTake = platformPctFee + cfg.flatServiceFeeNaira;
    const netPartnerPayout = Math.max(0, gross - gatewayFee - totalAysmartTake);
    return {
      cfg,
      gross,
      gatewayFee,
      platformPctFee,
      totalAysmartTake,
      netPartnerPayout,
    };
  }, [commissionConfigs, calcSector, calcAmount, calcGateway]);

  // Invite Staff form
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<PartnerRole>('Land Manager');

  // New Location Hub form
  const [newState, setNewState] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newLga, setNewLga] = useState('');
  const [newLandmark, setNewLandmark] = useState('');
  const [appendLandmarkId, setAppendLandmarkId] = useState<string>(locationRegistry[0]?.id || '');
  const [appendLandmarkText, setAppendLandmarkText] = useState('');

  const handleInviteStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffEmail.trim()) return;
    const sectorMap: Record<PartnerRole, SectorType[]> = {
      'Land Manager': ['land'],
      'Property Manager': ['properties'],
      'Hostel Manager': ['hostels'],
      'Shortlet Host': ['shortlets'],
      'Hotel Admin': ['hotels'],
      Tenants: ['properties'],
      'Landlord / Landlady': ['properties', 'land'],
      Agent: ['land', 'properties'],
      Seller: ['land', 'properties'],
      Students: ['hostels'],
      'AYSMART Super Admin': ['land', 'properties', 'hostels', 'shortlets', 'hotels'],
    };
    addStaffMember({
      staffName: newStaffName.trim(),
      email: newStaffEmail.trim(),
      role: newStaffRole,
      assignedSectors: sectorMap[newStaffRole],
      canApproveVerification: newStaffRole === 'AYSMART Super Admin' || newStaffRole === 'Land Manager',
      canEditCommissions: newStaffRole === 'AYSMART Super Admin',
      canManageUsers: newStaffRole === 'AYSMART Super Admin',
      canManageLocations: newStaffRole === 'AYSMART Super Admin',
      status: 'Active',
    });
    setNewStaffName('');
    setNewStaffEmail('');
  };

  const handleAddLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newState.trim() || !newCity.trim()) return;
    addLocationEntry({
      state: newState.trim(),
      city: newCity.trim(),
      lgas: newLga.trim() ? [newLga.trim()] : ['Central LGA'],
      universityLandmarks: newLandmark.trim() ? [newLandmark.trim()] : [],
      active: true,
    });
    setNewState('');
    setNewCity('');
    setNewLga('');
    setNewLandmark('');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            SMART ASSETZ · Central Governance
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
            SMART ASSETZ Super Admin Command Center
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Inspect land & CAC documents, calibrate Paystack/Flutterwave split commissions, and govern platform roles & Nigerian cities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <button
            type="button"
            onClick={() => openCreateListingModal('shortlets')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 py-2 font-bold text-white shadow-sm transition hover:bg-[#5B21B6]"
          >
            <Plus className="h-4 w-4 text-[#F5A800]" />
            <span>Upload Property</span>
          </button>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-slate-500">Pending Listings: </span>
            <strong className="font-mono text-amber-600">{pendingListingsCount}</strong>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-slate-500">Pending Docs: </span>
            <strong className="font-mono text-amber-600">
              {verificationDocs.filter((d) => d.status === 'Pending Review').length}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-slate-500">Pending Photos: </span>
            <strong className="font-mono text-amber-600">
              {imageSubmissions.filter((i) => i.status === 'Pending Admin Verification').length}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-slate-500">Pending Boosts: </span>
            <strong className="font-mono text-violet-700 dark:text-violet-400">
              {pendingBoostsCount}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-slate-500">Open Disputes: </span>
            <strong className="font-mono text-red-600">
              {reports.filter((r) => r.status === 'Open').length}
            </strong>
          </div>
        </div>
      </div>

      {/* Admin Direct Partner & Sector Portal Entry */}
      <section className="rounded-2xl border border-violet-200/80 bg-violet-50/50 p-4 dark:border-violet-800/40 dark:bg-violet-950/20">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center mb-3">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5B21B6] dark:text-violet-300">
              Admin Direct Portal Entry &amp; Sector Upload Suites
            </h2>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Open any Landlord, Partner, or Sector suite directly with Super Admin privileges to upload properties, review inventory, or inspect payouts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/partner-overview')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Unified Partner Overview</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'Landlord Portal', route: '/landlord-portal' },
            { label: 'Property Manager', route: '/property-manager' },
            { label: 'Hostel Manager', route: '/hostel-manager' },
            { label: 'Shortlet Host', route: '/shortlet-host' },
            { label: 'Land Manager', route: '/land-manager' },
            { label: 'Hotel Admin', route: '/hotel-admin' },
            { label: 'Agent Portal', route: '/agent-portal' },
            { label: 'Seller Portal', route: '/seller-portal' },
          ].map((portal) => (
            <button
              key={portal.route}
              type="button"
              onClick={() => navigate(portal.route)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <span>{portal.label}</span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </button>
          ))}
        </div>
      </section>

      {/* Primary Command Center Tabs */}
      <div
        role="tablist"
        aria-label="Super Admin Sections"
        className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-slate-200 pb-3 sm:flex-wrap dark:border-slate-800"
      >
        {(
          [
            {
              id: 'verification',
              label: 'Document & Listing Approvals',
              icon: FileCheck2,
            },
            {
              id: 'media',
              label: `Image Pre-Live Verification (${
                imageSubmissions.filter((i) => i.status === 'Pending Admin Verification').length
              })`,
              icon: Camera,
            },
            {
              id: 'boosts',
              label: `Live Banner & Boosts (${activityFeed.length + pendingBoostsCount})`,
              icon: Megaphone,
            },
            {
              id: 'bookings',
              label: `Shortlet Bookings & Revenue (${shortletBookings.length})`,
              icon: Calendar,
            },
            {
              id: 'commissions',
              label: 'Commissions & Split Calculator',
              icon: Percent,
            },
            {
              id: 'referrals',
              label: 'Smart Coins & Referrals',
              icon: Gift,
            },
            {
              id: 'governance',
              label: `Users, KYC & City Hubs (${allUsers.length + partners.length})`,
              icon: Users,
            },
            {
              id: 'playstore',
              label: 'Play Store Pack (8 PNGs)',
              icon: Smartphone,
            },
            {
              id: 'setup',
              label: 'Billing & Setup Wizard',
              icon: ShieldCheck,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = adminTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setAdminTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#5B21B6] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================= TAB: GOOGLE PLAY STORE ASSET PACK ================= */}
      {adminTab === 'playstore' && <AdminPlayStorePackPanel />}

      {/* ================= TAB: LIVE SCROLLING BANNER & RIBBON BOOSTS ================= */}
      {adminTab === 'boosts' && (
        <div className="space-y-6">
          {/* Official Live Scrolling Banner Broadcast & Moderation Studio */}
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-violet-500/20 dark:bg-[#160728]/90">
            <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center dark:border-violet-500/15">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Real-Time Scrolling Banner Control ({activityFeed.length} Live Events)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-violet-200/65">
                  The homepage &amp; marketplace ticker strictly streams live Firestore events (onboarding, new members, Smart Coins rewards, verified deals, and your official announcements).
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-[#059669] dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                100% Real Firestore Stream
              </span>
            </div>

            <form onSubmit={handlePublishBroadcast} className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-violet-200">
                  Publish Official Announcement to Live Scrolling Banner
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="e.g. Invite friends today & earn 500 Smart Coins instantly on sign-up!"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-violet-500/30 dark:bg-[#0E031D] dark:text-white"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-violet-200">
                  Destination Tap Route
                </label>
                <select
                  value={broadcastTargetPath}
                  onChange={(e) => setBroadcastTargetPath(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-violet-500/30 dark:bg-[#0E031D] dark:text-white"
                >
                  <option value="/wallet">Smart Coins &amp; Referrals (/wallet)</option>
                  <option value="/search">Marketplace Explore (/search)</option>
                  <option value="/shortlets">Shortlets Portal (/shortlets)</option>
                  <option value="/land">Land Portal (/land)</option>
                  <option value="/properties">Properties Portal (/properties)</option>
                  <option value="/hostels">Hostels Portal (/hostels)</option>
                  <option value="/hotels">Hotels Portal (/hotels)</option>
                </select>
              </div>
              <div className="sm:col-span-3 flex items-end gap-2">
                <select
                  aria-label="Broadcast sector"
                  value={broadcastSector}
                  onChange={(e) => setBroadcastSector(e.target.value as SectorType)}
                  className="h-10 w-24 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold capitalize text-slate-900 dark:border-violet-500/30 dark:bg-[#0E031D] dark:text-white"
                >
                  <option value="properties">Properties</option>
                  <option value="shortlets">Shortlets</option>
                  <option value="land">Land</option>
                  <option value="hostels">Hostels</option>
                  <option value="hotels">Hotels</option>
                </select>
                <button
                  type="submit"
                  disabled={publishingBroadcast}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A800] to-[#FDE047] px-3 text-xs font-extrabold text-[#160529] shadow-sm hover:opacity-95 disabled:opacity-60"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <span>{publishingBroadcast ? 'Sending...' : 'Broadcast Live'}</span>
                </button>
              </div>
            </form>

            {/* Live Activity Feed Moderation List */}
            {activityFeed.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-violet-500/20 dark:text-violet-200/60">
                No live Firestore activity events yet. New sign-ups, completed onboarding tours, Smart Coins rewards, transactions, or your broadcasts above will appear here instantly.
              </div>
            ) : (
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200/80 dark:divide-violet-500/15 dark:border-violet-500/20">
                {activityFeed.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase text-[#5B21B6] dark:bg-violet-500/20 dark:text-[#FDE047]">
                          {ev.eventType.replace(/_/g, ' ')}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {ev.actorFirstName}
                        </span>
                        <span className="text-slate-500 dark:text-violet-200/75">
                          {ev.actionLabel}
                        </span>
                        <span className="truncate font-semibold text-slate-800 dark:text-white">
                          {ev.assetTitle}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10.5px] text-slate-400">
                        {ev.city} · {ev.createdAt ? ev.createdAt.slice(0, 16).replace('T', ' ') : 'Live'} · target: {ev.targetPath || '/search'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTickerEvent(ev.id)}
                      disabled={deletingEventId === ev.id}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10.5px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                      {deletingEventId === ev.id ? 'Removing...' : 'Remove'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-violet-500/20 dark:bg-[#160728]/90">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center dark:border-violet-500/15">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Partner Live Ribbon Boost Approval Queue ({filteredBoosts.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-violet-200/65">
                Approve partner advert requests to publish them immediately to the scrolling live marketplace ribbon.
              </p>
            </div>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {(
                ['All', 'Pending Admin Approval', 'Approved & Live', 'Rejected'] as const
              ).map((flt) => (
                <button
                  key={flt}
                  type="button"
                  onClick={() => setBoostFilter(flt)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    boostFilter === flt
                      ? 'bg-[#5B21B6] text-white'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {flt === 'Pending Admin Approval' ? `Pending (${pendingBoostsCount})` : flt}
                </button>
              ))}
            </div>
          </div>

          {filteredBoosts.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No ribbon boost requests match this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBoosts.map((boost) => {
                const noteDraft = boostNotesById[boost.id] ?? boost.reviewerNote ?? '';
                const isLive = boost.status === 'Approved & Live';
                const isRejected = boost.status === 'Rejected';
                return (
                  <div
                    key={boost.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10px] font-extrabold text-violet-800 dark:bg-violet-950 dark:text-violet-300">
                            {boost.badgeLabel}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              isLive
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : isRejected
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {boost.status}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                            {boost.durationDays} Days · {formatNaira(boost.budgetNaira)}
                          </span>
                        </div>

                        {/* Live Ribbon Appearance Preview */}
                        <div className="flex items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#14082E] via-[#2E1065] to-[#14082E] px-3 py-1.5 text-[11px] text-white">
                          <Sparkles className="h-3 w-3 shrink-0 text-amber-300" />
                          <span className="shrink-0 text-[10px] font-extrabold text-amber-300 uppercase">
                            {boost.badgeLabel}
                          </span>
                          <span className="truncate font-semibold">{boost.headline}</span>
                          <span className="shrink-0 text-emerald-300">({boost.city})</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                          <span>
                            Partner: <strong className="text-slate-900 dark:text-white">{boost.partnerName}</strong>
                          </span>
                          <span>·</span>
                          <span>
                            Listing:{' '}
                            <button
                              type="button"
                              onClick={() => navigate(`/listing/${boost.listingId}`)}
                              className="font-semibold text-violet-700 hover:underline dark:text-violet-400"
                            >
                              {boost.listingTitle}
                            </button>
                          </span>
                          <span>·</span>
                          <span className="capitalize">{boost.sector}</span>
                        </div>
                      </div>

                      <div className="flex w-full flex-col gap-2 sm:w-72 shrink-0">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) =>
                            setBoostNotesById((prev) => ({ ...prev, [boost.id]: e.target.value }))
                          }
                          placeholder="Optional compliance / reviewer note..."
                          aria-label={`Reviewer note for ${boost.listingTitle}`}
                          className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void reviewPromoBoost(
                                boost.id,
                                'Approved & Live',
                                noteDraft.trim() || 'Approved for Live Marketplace Ribbon.'
                              )
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve Live
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void reviewPromoBoost(
                                boost.id,
                                'Rejected',
                                noteDraft.trim() || 'Please align pricing and verified title proof before boosting.'
                              )
                            }
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        </div>
      )}

      {/* ================= TAB 1: SPLIT-SCREEN VERIFICATION QUEUE ================= */}
      {adminTab === 'verification' && (
        <div className="space-y-6">
          {/* Direct Listings Live Publish & Verification Gate */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Listings Verification & Consumer Frontend Publish Queue ({queuedListings.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Verify any newly added listing to publish it immediately to the Consumer Marketplace & Sector Portals.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: `All (${listings.length})` },
                    { id: 'pending', label: `Awaiting Publish (${pendingListingsCount})` },
                    {
                      id: 'verified',
                      label: `Live (${listings.length - pendingListingsCount})`,
                    },
                  ] as const
                ).map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => setListingQueueFilter(flt.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      listingQueueFilter === flt.id
                        ? 'bg-[#5B21B6] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    {flt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => openCreateListingModal('shortlets')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Upload Property</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/marketplace')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-[#5B21B6] hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Open Consumer Frontend</span>
                </button>
                {!confirmClearDemos ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearDemos(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear Starter Catalog</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void clearDemoListings();
                        setConfirmClearDemos(false);
                      }}
                      className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      Confirm Clear Catalog
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearDemos(false)}
                      className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {queuedListings.map((item) => {
                const isLive = isListingApprovedPublic(item);
                const photoCount = item.images.length;
                const meetsShortletPhotoRule = item.sector !== 'shortlets' || photoCount >= 5;
                const isRejectingThis = rejectingListingId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 ${
                      isLive
                        ? 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/50'
                        : 'border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={item.images[0]}
                        alt={item.title}
                        className="h-14 w-16 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-800"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase text-[#5B21B6] dark:text-violet-400">
                            {item.category || item.sector}
                          </span>
                          <VerificationBadge status={item.verificationStatus} />
                        </div>
                        <div className="mt-1 truncate text-xs font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.location.neighbourhood}, {item.location.city} ·{' '}
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {formatNaira(item.price)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold">
                          <span
                            className={`font-mono ${
                              meetsShortletPhotoRule ? 'text-[#059669]' : 'text-red-600'
                            }`}
                          >
                            {photoCount} photo{photoCount === 1 ? '' : 's'}
                            {item.sector === 'shortlets' ? ' (5+ req)' : ''}
                          </span>
                          {item.status && (
                            <span className="font-mono text-slate-500 dark:text-slate-400">
                              · {item.status}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isRejectingThis && (
                      <div className="space-y-2 rounded-lg border border-red-200 bg-white p-2.5 dark:border-red-900/50 dark:bg-slate-950">
                        <input
                          type="text"
                          value={listingRejectNote}
                          onChange={(e) => setListingRejectNote(e.target.value)}
                          placeholder="Rejection reason for partner..."
                          className="h-8 w-full rounded-md border border-slate-200 px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (!listingRejectNote.trim()) {
                                showToast('Provide a brief rejection reason.', 'error');
                                return;
                              }
                              void handleListingReviewDecision(
                                item.id,
                                item.title,
                                item.sector,
                                photoCount,
                                'REJECTED',
                                listingRejectNote.trim()
                              );
                              setRejectingListingId(null);
                              setListingRejectNote('');
                            }}
                            className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                          >
                            Confirm Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingListingId(null);
                              setListingRejectNote('');
                            }}
                            className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                      <div className="flex items-center gap-1.5">
                        {!isLive ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void handleListingReviewDecision(
                                  item.id,
                                  item.title,
                                  item.sector,
                                  photoCount,
                                  'APPROVED',
                                  'Approved & published live to Consumer Marketplace by AYSMART Super Admin.'
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Approve Live</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingListingId(item.id);
                                setListingRejectNote(item.verificationNote || '');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              updateListingVerification(
                                item.id,
                                'pending',
                                'Temporarily pulled back for compliance re-check.'
                              );
                              showToast(`Moved "${item.title}" back to pending review.`, 'info');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                          >
                            Unpublish
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingListing(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/listing/${item.id}`)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B21B6] hover:underline dark:text-violet-400"
                        >
                          <span>View Live</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Queue Pane */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Submitted Dossiers ({filteredDocs.length})
              </h2>
              <select
                aria-label="Filter verification documents by status"
                value={docStatusFilter}
                onChange={(e) =>
                  setDocStatusFilter(e.target.value as typeof docStatusFilter)
                }
                className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="All">All Submissions</option>
                <option value="Pending Review">Pending Review</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDocs.map((doc) => {
                const active = selectedDoc?.id === doc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      setSelectedDocId(doc.id);
                      setRejectionReason(doc.reviewerNote || '');
                    }}
                    className={`w-full py-3.5 text-left transition-colors ${
                      active
                        ? 'bg-violet-50/70 -mx-2 px-2 rounded-xl dark:bg-violet-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#5B21B6] dark:text-violet-400">
                        {doc.documentType}
                      </span>
                      <span
                        className={`font-semibold ${
                          doc.status === 'Approved'
                            ? 'text-[#059669]'
                            : doc.status === 'Rejected'
                            ? 'text-red-600'
                            : 'text-amber-600'
                        }`}
                      >
                        {doc.status}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                      {doc.listingTitle}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {doc.partnerName} · <span className="font-mono">{doc.referenceCode}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right Split-Screen Document + Listing Inspection Console */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            {selectedDoc ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Verification Officer Desk · {selectedDoc.uploadedAt}
                    </div>
                    <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                      {selectedDoc.documentType} — {selectedDoc.fileName}
                    </h2>
                  </div>
                  {linkedListing && <VerificationBadge status={linkedListing.verificationStatus} />}
                </div>

                {/* Side-by-Side Document vs Listing Details */}
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Document & Partner Metadata */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2.5 dark:border-slate-800 dark:bg-slate-950">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Document & CAC Inspection
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">File Name</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {selectedDoc.fileName}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Registry Ref</span>
                      <span className="font-mono font-semibold text-[#5B21B6] dark:text-violet-400">
                        {selectedDoc.referenceCode}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">File Size</span>
                      <span className="font-mono">{selectedDoc.fileSizeLabel}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Partner CAC</span>
                      <span className="font-mono font-semibold">
                        {linkedPartner?.cacNumber || 'RC-VERIFIED'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">NUBAN Settlement</span>
                      <span className="font-mono">
                        {linkedPartner?.nubanAccount || 'Active'} ({linkedPartner?.subaccountStatus || 'Active'})
                      </span>
                    </div>
                  </div>

                  {/* Listing Details Side-by-Side */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2.5 dark:border-slate-800 dark:bg-slate-950">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Linked Listing Details
                    </div>
                    {linkedListing ? (
                      <>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {linkedListing.title}
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {linkedListing.location.address}, {linkedListing.location.city}
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Listed Price</span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums dark:text-white">
                            {formatNaira(linkedListing.price)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Coordinates</span>
                          <span className="font-mono tabular-nums">
                            {linkedListing.location.coordinates.lat.toFixed(4)}°N,{' '}
                            {linkedListing.location.coordinates.lng.toFixed(4)}°E
                          </span>
                        </div>
                        {linkedListing.landDetails && (
                          <div className="text-slate-600 dark:text-slate-300">
                            Titles: {linkedListing.landDetails.titleDocuments.join(', ')}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-slate-600 dark:text-slate-400">
                        Partner Onboarding KYC Dossier ({selectedDoc.partnerName})
                      </p>
                    )}
                  </div>
                </div>

                {/* Reviewer Note & Decision Actions */}
                <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <label
                    htmlFor="admin-reviewer-note"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Compliance Note / Rejection Reason
                  </label>
                  <textarea
                    id="admin-reviewer-note"
                    rows={2}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g., Survey Plan beacon coordinates confirmed at AGIS / Missing red-copy seal..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        reviewVerificationDoc(
                          selectedDoc.id,
                          'Approved',
                          rejectionReason.trim() ||
                            'Title & CAC dossier audited and verified by AYSMART Compliance Desk.'
                        )
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Approve & Grant Verified Badge</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!rejectionReason.trim()) {
                          showToast('Enter a rejection reason for the partner.', 'error');
                          return;
                        }
                        reviewVerificationDoc(
                          selectedDoc.id,
                          'Rejected',
                          rejectionReason.trim()
                        );
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/60"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Reject with Reason</span>
                    </button>

                    {linkedListing && (
                      <button
                        type="button"
                        onClick={() => navigate(`/listing/${linkedListing.id}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs font-semibold text-[#5B21B6] hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300"
                      >
                        <span>View Live on Frontend</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Select a verification document to inspect.</p>
            )}
          </section>
        </div>
        </div>
      )}

      {/* ================= TAB 1B: IMAGE PRE-LIVE VERIFICATION GATE ================= */}
      {adminTab === 'media' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Image Submissions List */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Submitted Photos ({filteredImages.length})
              </h2>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Filter media submissions by category"
                  value={imgSectorFilter}
                  onChange={(e) => setImgSectorFilter(e.target.value as SectorType | 'All')}
                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold capitalize dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="All">All Sectors</option>
                  <option value="land">Land</option>
                  <option value="properties">Properties</option>
                  <option value="hostels">Hostels</option>
                  <option value="shortlets">Shortlets</option>
                  <option value="hotels">Hotels</option>
                </select>
                <select
                  aria-label="Filter media submissions by status"
                  value={imgStatusFilter}
                  onChange={(e) =>
                    setImgStatusFilter(e.target.value as typeof imgStatusFilter)
                  }
                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="All">All Statuses</option>
                  <option value="Pending Admin Verification">Pending Review</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>

            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredImages.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No photo submissions match these filters.
                </p>
              ) : (
                filteredImages.map((img) => {
                  const active = selectedImg?.id === img.id;
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => {
                        setSelectedImgId(img.id);
                        setImgReviewNote(img.reviewerNote || '');
                      }}
                      className={`flex w-full items-center gap-3 py-3 text-left transition-colors ${
                        active
                          ? 'bg-violet-50/70 -mx-2 px-2 rounded-xl dark:bg-violet-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <img
                        src={img.imageUrl}
                        alt={img.fileName}
                        className="h-12 w-16 shrink-0 rounded-lg object-cover border border-slate-200 dark:border-slate-800"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold uppercase text-[#5B21B6] dark:text-violet-400">
                            {img.sector} · {img.categoryTag}
                          </span>
                          <span
                            className={`font-semibold shrink-0 ${
                              img.status === 'Approved'
                                ? 'text-[#059669]'
                                : img.status === 'Rejected'
                                ? 'text-red-600'
                                : 'text-amber-600'
                            }`}
                          >
                            {img.status === 'Pending Admin Verification' ? 'Pending' : img.status}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs font-bold text-slate-900 dark:text-white">
                          {img.listingTitle}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {img.partnerName} · {img.fileName}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Split-Screen Photo Inspection & Live Publish Gate */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            {selectedImg ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Pre-Live Photo Inspection · Uploaded {selectedImg.uploadedAt}
                    </div>
                    <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                      {selectedImg.categoryTag} — {selectedImg.fileName}
                    </h2>
                  </div>
                  {linkedImgListing && (
                    <VerificationBadge status={linkedImgListing.verificationStatus} />
                  )}
                </div>

                {/* Large Image Preview */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                  <img
                    src={selectedImg.imageUrl}
                    alt={selectedImg.caption}
                    className="aspect-[16/9] w-full object-cover"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-950">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Media Submission Metadata
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Category</span>
                      <span className="font-semibold uppercase text-[#5B21B6] dark:text-violet-400">
                        {selectedImg.sector}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Photo Tag</span>
                      <span className="font-semibold">{selectedImg.categoryTag}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Partner</span>
                      <span className="font-semibold">{selectedImg.partnerName}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Plan / CAC</span>
                      <span className="font-mono">
                        {linkedImgPartner?.subscriptionTier || 'STANDARD'} ·{' '}
                        {linkedImgPartner?.cacNumber || 'VERIFIED'}
                      </span>
                    </div>
                    <div className="pt-1 text-slate-600 dark:text-slate-300">
                      Caption: {selectedImg.caption}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-950">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Target Consumer Listing
                    </div>
                    {linkedImgListing ? (
                      <>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {linkedImgListing.title}
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {linkedImgListing.location.address}, {linkedImgListing.location.city}
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Listed Rate</span>
                          <span className="font-mono font-bold tabular-nums">
                            {formatNaira(linkedImgListing.price)} {linkedImgListing.priceUnit}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Live Gallery Count</span>
                          <span className="font-mono font-semibold">
                            {linkedImgListing.images.length} image(s)
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="text-slate-500">Listing metadata attached to partner profile.</p>
                    )}
                  </div>
                </div>

                {/* Reviewer Note & Decision Actions */}
                <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <label
                    htmlFor="admin-img-note"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Visual Compliance Note / Rejection Feedback
                  </label>
                  <textarea
                    id="admin-img-note"
                    rows={2}
                    value={imgReviewNote}
                    onChange={(e) => setImgReviewNote(e.target.value)}
                    placeholder="e.g., Matches geotagged field inspection / Blurry photo or watermarked stock image..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        reviewImageSubmission(
                          selectedImg.id,
                          'Approved',
                          imgReviewNote.trim() ||
                            'Photo inspected & verified by AYSMART Admin — Published Live.',
                          true
                        )
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Approve Image & Publish Live</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!imgReviewNote.trim()) {
                          showToast('Enter a rejection reason for the partner.', 'error');
                          return;
                        }
                        reviewImageSubmission(selectedImg.id, 'Rejected', imgReviewNote.trim(), false);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/60"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Reject Image</span>
                    </button>

                    {linkedImgListing && (
                      <button
                        type="button"
                        onClick={() => navigate(`/listing/${linkedImgListing.id}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs font-semibold text-[#5B21B6] hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300"
                      >
                        <span>View Live on Frontend</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Select an uploaded photo to inspect before going live.</p>
            )}
          </section>
        </div>
      )}

      {/* ================= TAB 1C: SHORTLET BOOKINGS & REVENUE LEDGER ================= */}
      {adminTab === 'bookings' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500">Shortlet Reservations</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                {shortletLedgerMetrics.activeCount}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({shortletLedgerMetrics.totalCount} total)
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500">Gross Shortlet Volume</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#5B21B6] dark:text-violet-400">
                {formatNaira(shortletLedgerMetrics.grossVolume)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500">Caution Deposits Logged</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#059669]">
                {formatNaira(shortletLedgerMetrics.cautionHeld)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500">Escrow Held Payouts</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-amber-600">
                {shortletLedgerMetrics.escrowHeldCount}
              </div>
            </div>
          </div>

          <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Live Shortlet Bookings & Escrow Ledger
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Confirmed Shortlet reservations with escrow protection and locked calendar dates.
            </p>

            {shortletBookings.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No Shortlet reservations recorded yet.
              </p>
            ) : (
              <table className="mt-4 w-full min-w-[920px] text-left text-xs tabular-nums">
                <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">Apartment & City</th>
                    <th className="py-2.5 pr-4">Guest</th>
                    <th className="py-2.5 pr-4">Stay Dates</th>
                    <th className="py-2.5 pr-4">Total Paid (₦)</th>
                    <th className="py-2.5 pr-4">Caution (₦)</th>
                    <th className="py-2.5 pr-4">Escrow / Gateway</th>
                    <th className="py-2.5 pr-4">Stay Status</th>
                    <th className="py-2.5 text-right">Key Handover & Countdown</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {shortletBookings.map((bk) => (
                    <tr key={bk.id}>
                      <td className="py-3 pr-4 font-mono font-bold text-[#5B21B6] dark:text-violet-400">
                        {bk.reference}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {bk.listingTitle}
                        </div>
                        <div className="text-slate-500">{bk.city}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {bk.guestName || 'Verified Guest'}
                        </div>
                        <div className="text-slate-500">{bk.guestEmail || bk.guestPhone || '—'}</div>
                      </td>
                      <td className="py-3 pr-4 font-mono">
                        {bk.checkIn || '—'} → {bk.checkOut || '—'}
                      </td>
                      <td className="py-3 pr-4 font-mono font-bold text-slate-900 dark:text-white">
                        {formatNaira(bk.totalAmount)}
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-700 dark:text-slate-300">
                        {formatNaira(bk.cautionDeposit || 0)}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {bk.payoutStatus === 'SETTLED' ? 'Settled' : 'Escrow Held'}
                        </span>
                        <div className="text-[11px] text-slate-500">{bk.paymentProvider}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`font-semibold ${
                            bk.status === 'Cancelled' || bk.stayStatus === 'Cancelled'
                              ? 'text-red-600'
                              : bk.stayStatus === 'Checked In'
                              ? 'text-[#059669]'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {bk.stayStatus || bk.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {bk.keyHandedOver ? (
                          <div className="inline-flex justify-end">
                            <StayCountdownTimer booking={bk} compact />
                          </div>
                        ) : bk.status === 'Cancelled' || bk.stayStatus === 'Cancelled' ? (
                          <span className="text-[11px] text-slate-400">Cancelled</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void confirmKeyHandover(bk.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>Confirm Key Handover & Start Countdown</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}

      {/* ================= TAB 2: SECTOR COMMISSION & SPLIT CALCULATOR ================= */}
      {adminTab === 'commissions' && (
        <div className="space-y-6">
          <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-1">
              Sector Commission & Split Revenue Configurator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Edit per-sector commission %, flat service fees, deposit rules, featured ad pricing, and partner subscription tiers.
            </p>

            <table className="w-full min-w-[820px] text-left text-xs tabular-nums">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 pr-4">Sector</th>
                  <th className="py-2.5 pr-4">Commission (%)</th>
                  <th className="py-2.5 pr-4">Flat Service Fee (₦)</th>
                  <th className="py-2.5 pr-4">Deposit Booking (%)</th>
                  <th className="py-2.5 pr-4">Featured Ad Rate (₦)</th>
                  <th className="py-2.5 pr-4">Subscription Tier</th>
                  <th className="py-2.5">Gateway Routing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {commissionConfigs.map((cfg) => (
                  <tr key={cfg.sector}>
                    <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white">
                      {cfg.label}
                    </td>
                    <td className="py-3 pr-4">
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={35}
                        aria-label={`${cfg.label} commission percentage`}
                        value={cfg.commissionPct}
                        onChange={(e) =>
                          updateCommissionConfig(cfg.sector, {
                            commissionPct: Number(e.target.value),
                          })
                        }
                        className="h-9 w-20 rounded-lg border border-slate-200 px-2 font-mono font-bold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </td>
                    <td className="py-3 pr-4">
                      <input
                        type="number"
                        step={500}
                        min={0}
                        aria-label={`${cfg.label} flat service fee`}
                        value={cfg.flatServiceFeeNaira}
                        onChange={(e) =>
                          updateCommissionConfig(cfg.sector, {
                            flatServiceFeeNaira: Number(e.target.value),
                          })
                        }
                        className="h-9 w-28 rounded-lg border border-slate-200 px-2 font-mono font-bold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </td>
                    <td className="py-3 pr-4">
                      <input
                        type="number"
                        min={5}
                        max={100}
                        aria-label={`${cfg.label} deposit percentage`}
                        value={cfg.depositBookingPct}
                        onChange={(e) =>
                          updateCommissionConfig(cfg.sector, {
                            depositBookingPct: Number(e.target.value),
                          })
                        }
                        className="h-9 w-20 rounded-lg border border-slate-200 px-2 font-mono font-bold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </td>
                    <td className="py-3 pr-4">
                      <input
                        type="number"
                        step={1000}
                        min={0}
                        aria-label={`${cfg.label} featured ad rate`}
                        value={cfg.featuredAdRateNaira}
                        onChange={(e) =>
                          updateCommissionConfig(cfg.sector, {
                            featuredAdRateNaira: Number(e.target.value),
                          })
                        }
                        className="h-9 w-28 rounded-lg border border-slate-200 px-2 font-mono font-bold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={cfg.subscriptionTier}
                        onChange={(e) =>
                          updateCommissionConfig(cfg.sector, {
                            subscriptionTier: e.target.value as PartnerSubscriptionTier,
                          })
                        }
                        className="h-9 rounded-lg border border-slate-200 px-2 font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="BASIC">BASIC (₦2,000/mo)</option>
                        <option value="STANDARD">STANDARD (₦3,500/mo)</option>
                        <option value="PREMIUM">PREMIUM (₦5,000/mo)</option>
                      </select>
                    </td>
                    <td className="py-3">
                      <select
                        value={cfg.gatewayRouting}
                        onChange={(e) =>
                          updateCommissionConfig(cfg.sector, {
                            gatewayRouting: e.target.value as
                              | 'Paystack Split'
                              | 'Flutterwave Subaccount'
                              | 'Dual Gateway',
                          })
                        }
                        className="h-9 rounded-lg border border-slate-200 px-2 font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="Paystack Split">Paystack Split</option>
                        <option value="Flutterwave Subaccount">Flutterwave Subaccount</option>
                        <option value="Dual Gateway">Dual Gateway</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Live Paystack / Flutterwave Split Calculator */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
              Live Paystack / Flutterwave Split Calculator Preview
            </h3>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="grid gap-4 sm:grid-cols-3 lg:col-span-6">
                <div>
                  <label htmlFor="calc-sector" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Sector
                  </label>
                  <select
                    id="calc-sector"
                    value={calcSector}
                    onChange={(e) => setCalcSector(e.target.value as SectorType)}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {commissionConfigs.map((c) => (
                      <option key={c.sector} value={c.sector}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="calc-amount" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Transaction Amount (₦)
                  </label>
                  <input
                    id="calc-amount"
                    type="number"
                    min={1000}
                    value={calcAmount}
                    onChange={(e) => setCalcAmount(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs font-bold tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label htmlFor="calc-gateway" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Payment Gateway
                  </label>
                  <select
                    id="calc-gateway"
                    value={calcGateway}
                    onChange={(e) => setCalcGateway(e.target.value as 'Paystack' | 'Flutterwave')}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="Paystack">Paystack Split (1.5% + ₦100, cap ₦2k)</option>
                    <option value="Flutterwave">Flutterwave Subaccount (1.4%)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-6 tabular-nums">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <div className="text-[11px] text-slate-500">Gross Paid</div>
                  <div className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {formatNaira(splitBreakdown.gross)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <div className="text-[11px] text-slate-500">{calcGateway} Fee</div>
                  <div className="mt-1 font-mono text-sm font-bold text-slate-700 dark:text-slate-300">
                    {formatNaira(splitBreakdown.gatewayFee)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <div className="text-[11px] text-slate-500">
                    AYSMART ({splitBreakdown.cfg.commissionPct}% + flat)
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-[#5B21B6] dark:text-violet-400">
                    {formatNaira(splitBreakdown.totalAysmartTake)}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <div className="text-[11px] text-[#059669]">Net Partner NUBAN</div>
                  <div className="mt-1 font-mono text-sm font-extrabold text-[#059669]">
                    {formatNaira(splitBreakdown.netPartnerPayout)}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ================= TAB 3: PLATFORM GOVERNANCE & CITY EXPANSION ================= */}
      {adminTab === 'referrals' && <AdminReferralsPanel />}

      {adminTab === 'setup' && <AdminFirebaseSetupWizard />}

      {adminTab === 'governance' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'users', label: `Registered Accounts (${allUsers.length})` },
                { id: 'partners', label: `Partner KYC Directory (${partners.length})` },
                { id: 'staff', label: `Staff Role Permissions (${staffPermissions.length})` },
                { id: 'disputes', label: `Fraud & Dispute Resolution (${reports.length})` },
                { id: 'locations', label: `Location Manager (${locationRegistry.length})` },
                { id: 'company', label: 'Company Contact & Play Store' },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setGovTab(sub.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  govTab === sub.id
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {/* Live Registered Accounts Management */}
          {govTab === 'users' && (
            <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#5B21B6]" />
                    Live Registered Accounts
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Full Name and Email are strictly immutable after signup. Admins manage role, KYC verification, and account standing.
                  </p>
                </div>
              </div>

              {allUsers.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No registered accounts loaded yet. Sign in with your Admin account to manage member profiles.
                </p>
              ) : (
                <table className="w-full min-w-[860px] text-left text-xs tabular-nums">
                  <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 pr-4">Account Holder (Locked)</th>
                      <th className="py-2.5 pr-4">Auth & Email/OTP</th>
                      <th className="py-2.5 pr-4">Partner Categories</th>
                      <th className="py-2.5 pr-4">System Role</th>
                      <th className="py-2.5 pr-4">KYC Verification</th>
                      <th className="py-2.5 pr-4">Paystack Plan</th>
                      <th className="py-2.5">Account Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {allUsers.map((usr) => (
                      <tr key={usr.uid}>
                        <td className="py-3 pr-4">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {usr.fullName}
                          </div>
                          <div className="text-slate-500">{usr.email}</div>
                          {usr.businessName && (
                            <div className="text-[11px] font-medium text-[#5B21B6] dark:text-violet-400">
                              {usr.businessName} · {usr.cacNumber || 'Pending CAC'}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-mono text-[11px] uppercase text-slate-700 dark:text-slate-300">
                            {usr.authProvider}
                          </div>
                          <div
                            className={`text-[11px] font-semibold ${
                              usr.emailVerified || usr.emailOtpVerified
                                ? 'text-[#059669]'
                                : 'text-amber-600'
                            }`}
                          >
                            {usr.emailVerified || usr.emailOtpVerified
                              ? 'Email / OTP Verified'
                              : 'Verification Pending'}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="text-slate-700 dark:text-slate-300">
                            {usr.preferredPortalRole || '—'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {usr.partnerCategories?.length
                              ? usr.partnerCategories.join(', ')
                              : 'Consumer only'}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            aria-label={`System role for ${usr.email}`}
                            value={usr.role}
                            onChange={(e) =>
                              void adminUpdateUserRecord(usr.uid, {
                                role: e.target.value as SystemUserRole,
                              })
                            }
                            className="h-8 rounded-lg border border-slate-200 px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          >
                            {(
                              [
                                'TENANT',
                                'PARTNER',
                                'LANDLORD',
                                'AGENT',
                                'SELLER',
                                'STUDENT',
                                'TRAVELLER',
                                'ADMIN',
                              ] as SystemUserRole[]
                            ).map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            aria-label={`KYC verification for ${usr.email}`}
                            value={usr.verificationStatus}
                            onChange={(e) =>
                              void adminUpdateUserRecord(usr.uid, {
                                verificationStatus: e.target.value as AccountKycVerificationStatus,
                              })
                            }
                            className="h-8 rounded-lg border border-slate-200 px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          >
                            {(
                              [
                                'UNVERIFIED',
                                'PENDING_KYC',
                                'VERIFIED',
                                'REJECTED',
                              ] as AccountKycVerificationStatus[]
                            ).map((v) => (
                              <option key={v} value={v}>
                                {v === 'PENDING_KYC'
                                  ? 'Pending Review'
                                  : v === 'UNVERIFIED'
                                  ? 'Unverified'
                                  : v === 'VERIFIED'
                                  ? 'Verified'
                                  : 'Rejected'}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Subscription status for ${usr.email}`}
                              value={usr.subscriptionStatus || 'NONE'}
                              onChange={(e) =>
                                void adminUpdateUserRecord(usr.uid, {
                                  subscriptionStatus: e.target.value as SubscriptionStatus,
                                  subscriptionTier: usr.subscriptionTier || 'STANDARD',
                                })
                              }
                              className="h-8 rounded-lg border border-slate-200 px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            >
                              <option value="NONE">NONE</option>
                              <option value="ACTIVE">ACTIVE</option>
                              <option value="EXPIRED">EXPIRED</option>
                            </select>
                            <span className="font-mono text-[10px] text-slate-500">
                              {usr.subscriptionTier || '—'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3">
                          <select
                            aria-label={`Account status for ${usr.email}`}
                            value={usr.status || 'ACTIVE'}
                            onChange={(e) =>
                              void adminUpdateUserRecord(usr.uid, {
                                status: e.target.value as 'ACTIVE' | 'SUSPENDED',
                              })
                            }
                            className={`h-8 rounded-lg border px-2 text-xs font-semibold dark:bg-slate-950 ${
                              usr.status === 'SUSPENDED'
                                ? 'border-red-300 text-red-600 dark:border-red-900'
                                : 'border-emerald-300 text-[#059669] dark:border-emerald-900'
                            }`}
                          >
                            <option value="ACTIVE">ACTIVE</option>
                            <option value="SUSPENDED">SUSPENDED</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {/* 3A: All Users & Partners */}
          {govTab === 'partners' && (
            <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full min-w-[780px] text-left text-xs tabular-nums">
                <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Partner Organization</th>
                    <th className="py-2.5 pr-4">Subscription Plan</th>
                    <th className="py-2.5 pr-4">CAC & City</th>
                    <th className="py-2.5 pr-4">Bank & NUBAN</th>
                    <th className="py-2.5 pr-4">KYC Status</th>
                    <th className="py-2.5 pr-4">Split Subaccount</th>
                    <th className="py-2.5 text-right">Governance Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {partners.map((prt) => (
                    <tr key={prt.id}>
                      <td className="py-3.5 pr-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {prt.businessName}
                        </div>
                        <div className="text-slate-500">
                          {prt.contactName} · {prt.email}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="font-mono font-bold text-[#5B21B6] dark:text-violet-400">
                          {prt.subscriptionTier}
                        </div>
                        <div className="text-slate-500">
                          {prt.subscriptionTier === 'BASIC'
                            ? '₦2,000/mo'
                            : prt.subscriptionTier === 'STANDARD'
                            ? '₦3,500/mo'
                            : '₦5,000/mo'}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="font-mono font-semibold">{prt.cacNumber}</div>
                        <div className="text-slate-500">{prt.city}</div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="font-medium">{prt.bankName}</div>
                        <div className="font-mono text-slate-500">{prt.nubanAccount}</div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <VerificationBadge
                          status={
                            prt.kycStatus === 'Verified'
                              ? 'verified'
                              : prt.kycStatus === 'In Review'
                              ? 'pending'
                              : 'unverified'
                          }
                        />
                      </td>
                      <td className="py-3.5 pr-4 font-semibold">
                        <span
                          className={
                            prt.subaccountStatus === 'Active'
                              ? 'text-[#059669]'
                              : prt.subaccountStatus === 'Suspended'
                              ? 'text-red-600'
                              : 'text-amber-600'
                          }
                        >
                          {prt.subaccountStatus}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updatePartnerKycStatus(prt.id, 'Verified', 'Active')}
                            className="rounded-lg bg-[#059669] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => updatePartnerKycStatus(prt.id, 'Unverified', 'Suspended')}
                            className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            Suspend
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* 3B: Staff Role Permissions */}
          {govTab === 'staff' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
                  Sector Manager & Admin Permissions
                </h3>
                <table className="w-full min-w-[620px] text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <tr>
                      <th className="py-2 pr-3">Staff Member</th>
                      <th className="py-2 pr-3">Assigned Role</th>
                      <th className="py-2 pr-3 text-center">Verify Docs</th>
                      <th className="py-2 pr-3 text-center">Commissions</th>
                      <th className="py-2 pr-3 text-center">Users</th>
                      <th className="py-2 text-center">Locations</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {staffPermissions.map((stf) => (
                      <tr key={stf.id}>
                        <td className="py-3 pr-3">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {stf.staffName}
                          </div>
                          <div className="text-slate-500">{stf.email}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            aria-label={`Role for ${stf.staffName}`}
                            value={stf.role}
                            onChange={(e) =>
                              updateStaffPermission(stf.id, {
                                role: e.target.value as PartnerRole,
                              })
                            }
                            className="h-8 rounded-lg border border-slate-200 px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          >
                            {(
                              [
                                'Land Manager',
                                'Property Manager',
                                'Hostel Manager',
                                'Shortlet Host',
                                'Hotel Admin',
                                'AYSMART Super Admin',
                              ] as PartnerRole[]
                            ).map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 pr-3 text-center">
                          <input
                            type="checkbox"
                            checked={stf.canApproveVerification}
                            onChange={(e) =>
                              updateStaffPermission(stf.id, {
                                canApproveVerification: e.target.checked,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#5B21B6]"
                          />
                        </td>
                        <td className="py-3 pr-3 text-center">
                          <input
                            type="checkbox"
                            checked={stf.canEditCommissions}
                            onChange={(e) =>
                              updateStaffPermission(stf.id, {
                                canEditCommissions: e.target.checked,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#5B21B6]"
                          />
                        </td>
                        <td className="py-3 pr-3 text-center">
                          <input
                            type="checkbox"
                            checked={stf.canManageUsers}
                            onChange={(e) =>
                              updateStaffPermission(stf.id, {
                                canManageUsers: e.target.checked,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#5B21B6]"
                          />
                        </td>
                        <td className="py-3 text-center">
                          <input
                            type="checkbox"
                            checked={stf.canManageLocations}
                            onChange={(e) =>
                              updateStaffPermission(stf.id, {
                                canManageLocations: e.target.checked,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#5B21B6]"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <form
                onSubmit={handleInviteStaff}
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#5B21B6]" />
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Assign Sector Manager
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Grant scoped sector access without full Super Admin privileges.
                </p>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="Staff Full Name"
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <input
                  type="email"
                  required
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder="staff@smartassetz.com"
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as PartnerRole)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Land Manager">Land Manager</option>
                  <option value="Property Manager">Property Manager</option>
                  <option value="Hostel Manager">Hostel Manager</option>
                  <option value="Shortlet Host">Shortlet Host</option>
                  <option value="Hotel Admin">Hotel Admin</option>
                  <option value="AYSMART Super Admin">AYSMART Super Admin</option>
                </select>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  Assign Role & Permissions
                </button>
              </form>
            </div>
          )}

          {/* 3C: Fraud & Dispute Resolution */}
          {govTab === 'disputes' && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Fraud & Dispute Resolution Desk
                </h3>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {rep.id.toUpperCase()}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-500">{rep.createdAt}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            rep.status === 'Open'
                              ? 'text-red-600'
                              : rep.status === 'Resolved'
                              ? 'text-[#059669]'
                              : 'text-slate-500'
                          }`}
                        >
                          {rep.status}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                        {rep.listingTitle}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {rep.reason} (Reporter: {rep.reporterEmail})
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => resolveReport(rep.id, 'Resolved', true)}
                        className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        Revoke Badge & Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveReport(rep.id, 'Resolved', false)}
                        className="rounded-xl bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Mark Resolved
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveReport(rep.id, 'Dismissed', false)}
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 3D: Location Manager (Nigerian States, Cities, LGAs & University Landmarks) */}
          {govTab === 'locations' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 mb-4">
                  <MapPin className="h-4 w-4 text-[#5B21B6]" />
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Nigerian States, LGAs & University Landmarks
                  </h3>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {locationRegistry.map((loc) => (
                    <div key={loc.id} className="py-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {loc.city}, {loc.state} State
                          </span>
                          <span className="ml-2 text-xs font-semibold text-[#059669]">
                            {loc.active ? 'Active Hub' : 'Paused'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleLocationActive(loc.id)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                        >
                          {loc.active ? 'Pause Hub' : 'Activate Hub'}
                        </button>
                      </div>
                      <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                        LGAs: {loc.lgas.join(', ')}
                      </div>
                      <div className="mt-1 text-xs text-[#5B21B6] dark:text-violet-400">
                        University Landmarks:{' '}
                        {loc.universityLandmarks.length > 0
                          ? loc.universityLandmarks.join(' · ')
                          : 'None added'}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <div className="space-y-6 lg:col-span-4">
                <form
                  onSubmit={handleAddLocation}
                  className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Add New Expansion City
                  </h3>
                  <input
                    type="text"
                    required
                    value={newState}
                    onChange={(e) => setNewState(e.target.value)}
                    placeholder="State (e.g., Ogun)"
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <input
                    type="text"
                    required
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder="City (e.g., Abeokuta)"
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <input
                    type="text"
                    value={newLga}
                    onChange={(e) => setNewLga(e.target.value)}
                    placeholder="Primary LGA (e.g., Abeokuta South)"
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <input
                    type="text"
                    value={newLandmark}
                    onChange={(e) => setNewLandmark(e.target.value)}
                    placeholder="University Landmark (e.g., FUNAAB)"
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    Launch City Hub
                  </button>
                </form>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Add Campus Landmark to Existing Hub
                  </h3>
                  <select
                    value={appendLandmarkId}
                    onChange={(e) => setAppendLandmarkId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {locationRegistry.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.city}, {l.state}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={appendLandmarkText}
                    onChange={(e) => setAppendLandmarkText(e.target.value)}
                    placeholder="Campus / Landmark Name"
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (appendLandmarkText.trim()) {
                        addLandmarkToLocation(appendLandmarkId, appendLandmarkText);
                        setAppendLandmarkText('');
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Add Landmark
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3E: Official Company Contact & Play Store Metadata */}
          {govTab === 'company' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveCompanyConfig(companyDraft);
                  showToast('Official SMART ASSETZ company contact & Play Store metadata updated.');
                }}
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <Building2 className="h-4 w-4 text-[#5B21B6]" />
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Official Company Contact &amp; Google Play Store Settings
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Update your official corporate office address, CAC registration number, phone, WhatsApp desk, and support email.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Legal Entity Name
                    </label>
                    <input
                      type="text"
                      value={companyDraft.legalEntityName}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({ ...p, legalEntityName: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      CAC RC Number
                    </label>
                    <input
                      type="text"
                      value={companyDraft.cacRcNumber}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({ ...p, cacRcNumber: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Official Office Address
                    </label>
                    <input
                      type="text"
                      value={companyDraft.headOfficeAddress}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({ ...p, headOfficeAddress: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Official Phone Number
                    </label>
                    <input
                      type="text"
                      value={companyDraft.phoneDisplay}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({ ...p, phoneDisplay: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      WhatsApp Digits (with country code, e.g. 234803...)
                    </label>
                    <input
                      type="text"
                      value={companyDraft.whatsappNumber}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({ ...p, whatsappNumber: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Support Email Address
                    </label>
                    <input
                      type="email"
                      value={companyDraft.supportEmail}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({ ...p, supportEmail: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Secondary Support Email
                    </label>
                    <input
                      type="email"
                      value={companyDraft.secondaryEmail}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({ ...p, secondaryEmail: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Android Play Package ID
                    </label>
                    <input
                      type="text"
                      value={companyDraft.playPackageName}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({ ...p, playPackageName: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Connected Smart Ride App URL (Subdomain or /ride Path)
                    </label>
                    <input
                      type="text"
                      value={companyDraft.smartRideUrl}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({ ...p, smartRideUrl: e.target.value }))
                      }
                      placeholder="https://ride.aysmartinvestmentltd.com or /ride"
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    Save Company Contact Profile
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-[#5B21B6]" />
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Google Play Store Graphics &amp; Screenshot Kit
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Download each ready-made Google Play Store screenshot, feature graphic, and 512x512 app icon below to save into your Google Drive.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {[
                    {
                      slot: 'Phone Screenshot 1 (9:16)',
                      title: 'OPay-Style Super Home',
                      src: '/playstore/screenshot-1-home.png',
                      filename: 'smart-assetz-playstore-01-home-1080x1920.png',
                    },
                    {
                      slot: 'Phone Screenshot 2 (9:16)',
                      title: 'Anti-Fraud Verification',
                      src: '/playstore/screenshot-2-verification.png',
                      filename: 'smart-assetz-playstore-02-verification-1080x1920.png',
                    },
                    {
                      slot: 'Phone Screenshot 3 (9:16)',
                      title: 'Escrow & Inspection Booking',
                      src: '/playstore/screenshot-3-booking.png',
                      filename: 'smart-assetz-playstore-03-booking-1080x1920.png',
                    },
                    {
                      slot: 'Phone Screenshot 4 (9:16)',
                      title: '360° Tours & FX Calculator',
                      src: '/playstore/screenshot-4-tour.png',
                      filename: 'smart-assetz-playstore-04-tour-1080x1920.png',
                    },
                    {
                      slot: 'Phone Screenshot 5 (9:16)',
                      title: 'Partner Suite & Plans',
                      src: '/playstore/screenshot-5-partner.png',
                      filename: 'smart-assetz-playstore-05-partner-1080x1920.png',
                    },
                  ].map((asset) => (
                    <div
                      key={asset.filename}
                      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="aspect-[9/16] w-full overflow-hidden bg-slate-200 dark:bg-slate-900">
                        <img
                          src={asset.src}
                          alt={`${asset.slot} - ${asset.title}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-3 space-y-2">
                        <div className="text-[11px] font-semibold text-violet-700 dark:text-violet-400">
                          {asset.slot}
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {asset.title}
                        </div>
                        <a
                          href={asset.src}
                          download={asset.filename}
                          className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#3E0A6E] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#5B21B6]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download PNG
                        </a>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                    <div className="aspect-[1024/500] w-full overflow-hidden bg-[#16042B]">
                      <img
                        src="/playstore/feature-graphic-1024x500.png"
                        alt="Google Play Store Feature Graphic (1024x500)"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                      <div>
                        <div className="text-[11px] font-semibold text-violet-700 dark:text-violet-400">
                          Play Store Feature Graphic (1024×500 PNG)
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          Store Header Banner (Original AY-SMART Logo)
                        </div>
                      </div>
                      <a
                        href="/playstore/feature-graphic-1024x500.png"
                        download="smart-assetz-feature-graphic-1024x500.png"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#3E0A6E] px-3.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#5B21B6]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download Feature Graphic
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                    <div className="space-y-3">
                      <div className="text-[11px] font-semibold text-violet-700 dark:text-violet-400">
                        Play Store App Icon (512×512 PNG)
                      </div>
                      <img
                        src="/playstore/playstore-icon-512x512.png"
                        alt="SMART ASSETZ 512x512 App Icon"
                        className="h-24 w-24 rounded-2xl border border-slate-200 object-cover shadow-xs dark:border-slate-800"
                      />
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Exact original AY-SMART emblem synced to Web App Manifest &amp; TWA Android package.
                      </p>
                    </div>
                    <a
                      href="/playstore/playstore-icon-512x512.png"
                      download="smart-assetz-playstore-icon-512x512.png"
                      className="mt-4 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download 512px PNG
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <EditListingModal listing={editingListing} onClose={() => setEditingListing(null)} />
    </div>
  );
};
