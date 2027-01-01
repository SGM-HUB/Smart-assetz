import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  GraduationCap,
  Home,
  Hotel,
  KeyRound,
  Landmark,
  Megaphone,
  MessageSquare,
  Plus,
  ShieldCheck,
  Tag,
  Users,
} from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { PartnerRole, SectorType } from '../types/marketplace';
import { isListingOwnedByUser } from '../utils/marketplace';
import { VerificationBadge } from '../components/VerificationBadge';
import { AutofestStyleBanner } from '../components/AutofestStyleBanner';
import { PartnerSubscriptionPlans } from '../components/PartnerSubscriptionPlans';
import { RequestBoostModal } from '../components/RequestBoostModal';
import { PartnerAccessGate } from '../components/PartnerAccessGate';

const STAKEHOLDER_PORTALS: {
  role: PartnerRole;
  label: string;
  desc: string;
  route: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { role: 'Tenants', label: 'Tenants Portal', desc: 'Rent, caution & repairs', route: '/tenant-portal', icon: Users },
  { role: 'Landlord / Landlady', label: 'Landlord / Landlady', desc: 'Tenants & payouts', route: '/landlord-portal', icon: Home },
  { role: 'Agent', label: 'Agent Portal', desc: 'Pipeline & 5-10% fees', route: '/agent-portal', icon: Briefcase },
  { role: 'Seller', label: 'Seller Portal', desc: 'Offers & title deeds', route: '/seller-portal', icon: Tag },
  { role: 'Students', label: 'Students Portal', desc: 'Campus hostels', route: '/student-portal', icon: BookOpen },
];

const SECTOR_META: {
  sector: SectorType;
  label: string;
  route: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { sector: 'land', label: 'Land & Acreage', route: '/land-manager', icon: Landmark },
  { sector: 'properties', label: 'Property Sales & Rentals', route: '/property-manager', icon: Building2 },
  { sector: 'hostels', label: 'Student Hostels', route: '/hostel-manager', icon: GraduationCap },
  { sector: 'shortlets', label: 'Shortlets & Serviced Stays', route: '/shortlet-host', icon: KeyRound },
  { sector: 'hotels', label: 'Hotels & Suites', route: '/hotel-admin', icon: Hotel },
];

export const PartnerOverviewPage: React.FC = () => {
  const {
    user,
    listings,
    bookings,
    inspections,
    offers,
    commissionConfigs,
    activePartner,
    activeRole,
    openCreateListingModal,
    currency,
    formatPrice,
    promoBoosts,
    unreadChatCount,
    openChatDrawer,
    navigate,
  } = useMarketplace();

  const [activityFilter, setActivityFilter] = useState<'all' | 'bookings' | 'offers' | 'inspections'>('all');
  const [boostModalOpen, setBoostModalOpen] = useState(false);
  const isAdmin = user.role === 'ADMIN';

  const ownedListings = useMemo(
    () => listings.filter((l) => isListingOwnedByUser(l, user.id, activePartner.id, isAdmin)),
    [listings, user.id, activePartner.id, isAdmin]
  );

  const ownedListingIds = useMemo(
    () => new Set(ownedListings.map((l) => l.id)),
    [ownedListings]
  );

  const scopedBookings = useMemo(
    () =>
      isAdmin
        ? bookings
        : bookings.filter((b) => b.hostId === user.id || ownedListingIds.has(b.listingId)),
    [isAdmin, bookings, user.id, ownedListingIds]
  );

  const scopedInspections = useMemo(
    () =>
      isAdmin
        ? inspections
        : inspections.filter((i) => i.hostId === user.id || ownedListingIds.has(i.listingId)),
    [isAdmin, inspections, user.id, ownedListingIds]
  );

  const scopedOffers = useMemo(
    () =>
      isAdmin
        ? offers
        : offers.filter((o) => o.hostId === user.id || ownedListingIds.has(o.listingId)),
    [isAdmin, offers, user.id, ownedListingIds]
  );

  const visibleBoosts = useMemo(() => {
    if (isAdmin) return promoBoosts;
    return promoBoosts.filter(
      (b) => b.ownerId === user.id || b.partnerName === activePartner.businessName
    );
  }, [promoBoosts, isAdmin, user.id, activePartner.businessName]);

  const kpis = useMemo(() => {
    const activeListings = ownedListings.length;
    const verifiedListings = ownedListings.filter((l) => isListingApprovedPublic(l)).length;

    const pendingInspections = scopedInspections.filter((i) => i.status === 'Scheduled').length;
    const activeBookings = scopedBookings.filter((b) => b.status !== 'Cancelled');
    const pendingApprovals = scopedBookings.filter(
      (b) => b.status === 'Pending Inspection' || b.approvalStatus === 'Pending Approval'
    ).length;

    const grossBookingRevenue = activeBookings.reduce((sum, b) => sum + b.totalAmount, 0);
    const acceptedOffersRevenue = scopedOffers
      .filter((o) => o.status === 'Accepted')
      .reduce((sum, o) => sum + o.offeredAmount, 0);
    const grossRevenue = grossBookingRevenue + acceptedOffersRevenue;

    let totalPlatformFee = 0;
    for (const b of activeBookings) {
      const cfg = commissionConfigs.find((c) => c.sector === b.sector);
      const pct = cfg ? cfg.commissionPct : 5;
      const flat = cfg ? cfg.flatServiceFeeNaira : 0;
      totalPlatformFee += Math.round((b.totalAmount * pct) / 100) + flat;
    }
    for (const off of scopedOffers.filter((o) => o.status === 'Accepted')) {
      const listing = ownedListings.find((l) => l.id === off.listingId);
      const cfg = commissionConfigs.find((c) => c.sector === (listing?.sector || 'land'));
      const pct = cfg ? cfg.commissionPct : 3.5;
      const flat = cfg ? cfg.flatServiceFeeNaira : 0;
      totalPlatformFee += Math.round((off.offeredAmount * pct) / 100) + flat;
    }

    const netPartnerPayouts = Math.max(0, grossRevenue - totalPlatformFee);

    return {
      activeListings,
      verifiedListings,
      pendingCount: pendingInspections + pendingApprovals,
      pendingInspections,
      pendingApprovals,
      grossRevenue,
      netPartnerPayouts,
      totalPlatformFee,
    };
  }, [ownedListings, scopedBookings, scopedInspections, scopedOffers, commissionConfigs]);

  const activityFeed = useMemo(() => {
    type FeedItem = {
      id: string;
      kind: 'booking' | 'offer' | 'inspection';
      title: string;
      subtitle: string;
      amount?: number;
      date: string;
      status: string;
      route: string;
    };

    const items: FeedItem[] = [];

    if (activityFilter === 'all' || activityFilter === 'bookings') {
      for (const b of scopedBookings) {
        const route =
          SECTOR_META.find((s) => s.sector === b.sector)?.route || '/partner-overview';
        items.push({
          id: `feed-${b.id}`,
          kind: 'booking',
          title: `${b.reference} · ${b.listingTitle}`,
          subtitle: `${b.guestName || 'Guest'} · ${b.roomSummary || b.sector} · ${b.paymentProvider}`,
          amount: b.totalAmount,
          date: b.createdAt,
          status: b.approvalStatus || b.stayStatus || b.status,
          route,
        });
      }
    }

    if (activityFilter === 'all' || activityFilter === 'offers') {
      for (const o of scopedOffers) {
        const listing = ownedListings.find((l) => l.id === o.listingId);
        const route =
          SECTOR_META.find((s) => s.sector === (listing?.sector || 'land'))?.route || '/land-manager';
        items.push({
          id: `feed-${o.id}`,
          kind: 'offer',
          title: `Acquisition Offer · ${o.listingTitle}`,
          subtitle: `${o.buyerName} · ${o.paymentTerms}`,
          amount: o.offeredAmount,
          date: o.createdAt,
          status: o.status,
          route,
        });
      }
    }

    if (activityFilter === 'all' || activityFilter === 'inspections') {
      for (const insp of scopedInspections) {
        const route =
          SECTOR_META.find((s) => s.sector === insp.sector)?.route || '/land-manager';
        items.push({
          id: `feed-${insp.id}`,
          kind: 'inspection',
          title: `Site Inspection · ${insp.listingTitle}`,
          subtitle: `${insp.visitorName} · ${insp.preferredDate} at ${insp.preferredTime} WAT`,
          date: insp.createdAt,
          status: insp.status,
          route,
        });
      }
    }

    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [activityFilter, scopedBookings, scopedOffers, scopedInspections, ownedListings]);

  return (
    <PartnerAccessGate
      portalName="Unified Partner Overview"
      portalSummary="View your verified asset inventory, guest bookings, site inspections, buyer offers, and Naira payouts."
    >
    <div className="mx-auto max-w-7xl space-y-6 sm:space-y-8 px-3.5 py-5 sm:px-6 sm:py-6">
      {/* Autofest-Inspired Corporate Banner */}
      <AutofestStyleBanner />

      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            {activeRole} · {activePartner.businessName}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Unified Partner Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Cross-portal inventory, scheduled inspections, guest bookings, and Naira settlement payouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setBoostModalOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-violet-200 bg-violet-50/80 px-3.5 sm:px-4 text-xs font-bold text-[#5B21B6] transition-colors hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300 dark:hover:bg-violet-950 whitespace-nowrap"
          >
            <Megaphone className="h-4 w-4" />
            <span>Boost on Live Ribbon</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/onboarding')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 sm:px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <ShieldCheck className="h-4 w-4 text-[#059669]" />
            <span>KYC & Bank Settlement</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateListingModal()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Create New Listing</span>
          </button>
        </div>
      </div>

      {/* Stakeholder Role Portals (Tenants, Landlord/Landlady, Agent, Seller, Students) */}
      <section aria-label="Stakeholder Portals">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Stakeholder Portals
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Dedicated views for every property role
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {STAKEHOLDER_PORTALS.map((portal) => {
            const Icon = portal.icon;
            return (
              <button
                key={portal.route}
                type="button"
                onClick={() => navigate(portal.route)}
                className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-[#5B21B6] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-500"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-[#5B21B6] dark:bg-violet-950/60 dark:text-violet-400">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {portal.label}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {portal.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4 Cross-Portal KPI Cards */}
      <section aria-label="Cross-Portal Key Metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Listings</div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {kpis.activeListings}
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums dark:text-slate-400">
            <span className="font-semibold text-[#059669]">{kpis.verifiedListings} Verified</span>
            {' · '}
            <span>{kpis.activeListings - kpis.verifiedListings} Pending/Audit</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Inspections / Bookings
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {kpis.pendingCount}
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums dark:text-slate-400">
            {kpis.pendingInspections} Site Visits · {kpis.pendingApprovals} Approvals
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Gross Revenue ({currency})
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatPrice(kpis.grossRevenue)}
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums dark:text-slate-400">
            Paystack & Flutterwave split-enabled
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Net Partner Payouts ({currency})
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-[#5B21B6] tabular-nums dark:text-violet-400">
            {formatPrice(kpis.netPartnerPayouts)}
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums dark:text-slate-400">
            After {formatPrice(kpis.totalPlatformFee)} platform commission
          </div>
        </div>
      </section>

      {/* Main Split: Activity Feed + Sector Portfolio Table */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Booking, Offer & Inspection Feed */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Recent Booking & Offer Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live operational feed wired across all five SMART ASSETZ portals
              </p>
            </div>

            <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(['all', 'bookings', 'offers', 'inspections'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActivityFilter(tab)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 ${
                    activityFilter === tab
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activityFeed.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No activity recorded for this filter yet.
              </div>
            ) : (
              activityFeed.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold capitalize text-[#5B21B6] dark:text-violet-400">
                        {item.kind}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.date}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          item.status === 'Confirmed' ||
                          item.status === 'Accepted' ||
                          item.status === 'Approved' ||
                          item.status === 'Checked In'
                            ? 'text-[#059669]'
                            : item.status === 'Declined' || item.status === 'Cancelled'
                            ? 'text-red-600'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                      {item.subtitle}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {item.amount !== undefined && (
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                        {formatPrice(item.amount)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate(item.route)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <span>Manage</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Five Sector Suites Quick Matrix + Settlement Card */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Five Sector Portals
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Jump straight to inventory, calendar, or offer management
            </p>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {SECTOR_META.map((sec) => {
                const Icon = sec.icon;
                const count = ownedListings.filter((l) => l.sector === sec.sector).length;
                const verified = ownedListings.filter(
                  (l) => l.sector === sec.sector && isListingApprovedPublic(l)
                ).length;
                const cfg = commissionConfigs.find((c) => c.sector === sec.sector);
                return (
                  <div key={sec.sector} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#5B21B6] dark:bg-slate-800 dark:text-violet-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {sec.label}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {count} listings · {verified} verified · {cfg?.commissionPct ?? 5}% fee
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(sec.route)}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      Open Suite
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Settlement Account Summary */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Settlement & Subaccount Status
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {activePartner.bankName} · <span className="font-mono">{activePartner.nubanAccount}</span>
                </p>
              </div>
              <VerificationBadge
                status={
                  activePartner.kycStatus === 'Verified'
                    ? 'verified'
                    : activePartner.kycStatus === 'In Review'
                    ? 'pending'
                    : 'unverified'
                }
              />
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">CAC Registration</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {activePartner.cacNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Account Holder</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {activePartner.accountName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Paystack Split Code</span>
                <span className="font-mono font-semibold text-[#059669]">
                  {activePartner.paystackSubaccountCode || 'Pending Activation'}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/onboarding')}
                className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Update KYC / Bank
              </button>
              {user.role === 'ADMIN' ? (
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="flex-1 rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
                >
                  Super Admin Queue
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/subscriptions')}
                  className="flex-1 rounded-xl bg-[#5B21B6] py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  Manage Subscription
                </button>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Upcoming Schedule Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Scheduled Inspections Requiring Field Agents
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/land-manager')}
            className="text-xs font-semibold text-[#5B21B6] hover:underline dark:text-violet-400"
          >
            View Land & Property Schedules →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs tabular-nums">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Property</th>
                <th className="py-2.5 pr-4 font-semibold">City / Sector</th>
                <th className="py-2.5 pr-4 font-semibold">Visitor</th>
                <th className="py-2.5 pr-4 font-semibold">Date & Time</th>
                <th className="py-2.5 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedInspections.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No scheduled inspections on your listings yet.
                  </td>
                </tr>
              ) : (
                scopedInspections.map((insp) => (
                  <tr key={insp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                      {insp.listingTitle}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 capitalize dark:text-slate-300">
                      {insp.city} · {insp.sector} ·{' '}
                      <span className="font-semibold text-[#5B21B6] dark:text-violet-400">
                        {insp.inspectionMode === 'virtual'
                          ? `Virtual (${insp.virtualPlatform || 'Video'})`
                          : 'Physical'}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {insp.visitorName} ({insp.visitorPhone})
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-700 dark:text-slate-200">
                      {insp.preferredDate} · {insp.preferredTime} WAT
                    </td>
                    <td className="py-3 text-right font-semibold text-[#059669]">{insp.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Partner Self-Serve Ribbon Spotlight Boosts & Buyer Inbox */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
              <Megaphone className="h-3.5 w-3.5" />
              Live Ribbon Promotions
            </div>
            <h2 className="mt-0.5 font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Ribbon Spotlight Boost Requests
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Feature verified listings in the live top ticker across SMART ASSETZ once approved by Admin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openChatDrawer()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#059669]" />
              Buyer Inbox{unreadChatCount > 0 ? ` (${unreadChatCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setBoostModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-bold text-white hover:bg-[#7C3AED]"
            >
              <Megaphone className="h-3.5 w-3.5" />
              Request Ribbon Boost
            </button>
          </div>
        </div>

        {visibleBoosts.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              No spotlight boosts submitted yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Boost a verified plot, apartment, hostel, or hotel suite onto the scrolling live ribbon for 3 to 30 days.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {visibleBoosts.slice(0, 6).map((boost) => {
              const statusTone =
                boost.status === 'Approved & Live'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : boost.status === 'Rejected'
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
              return (
                <div
                  key={boost.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10px] font-extrabold text-violet-800 dark:bg-violet-950 dark:text-violet-300">
                        {boost.badgeLabel}
                      </span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${statusTone}`}>
                        {boost.status}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {boost.durationDays}d · {formatPrice(boost.budgetNaira)}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                      {boost.headline}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {boost.listingTitle} · {boost.city}
                      {boost.reviewerNote ? ` · Admin Note: ${boost.reviewerNote}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/listing/${boost.listingId}`)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:text-slate-200 shrink-0 self-start sm:self-center"
                  >
                    View Listing
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Partner Subscription Packages (BASIC ₦2,000, STANDARD ₦3,500, PREMIUM ₦5,000) */}
      <PartnerSubscriptionPlans compactHeader />

      <RequestBoostModal open={boostModalOpen} onClose={() => setBoostModalOpen(false)} />
    </div>
    </PartnerAccessGate>
  );
};
