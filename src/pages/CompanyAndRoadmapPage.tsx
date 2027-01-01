import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Coins,
  Compass,
  FileText,
  GraduationCap,
  Hotel,
  KeyRound,
  LandPlot,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { useCompanyConfig } from '../config/company';
import { APP_ICON_SRC, BrandLogo } from '../components/BrandLogo';

interface PortalDetail {
  id: string;
  title: string;
  route: string;
  tagline: string;
  summary: string;
  highlights: string[];
  roadmapNext: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PORTAL_DETAILS: PortalDetail[] = [
  {
    id: 'land',
    title: 'Land Marketplace',
    route: '/land',
    tagline: 'Surveyed plots, C of O estates & agricultural acreage',
    summary:
      'Every estate parcel is screened against survey coordinates, Google Maps Street View audits, state registry references, and physical boundary verification before going live.',
    highlights: [
      'Title proof dossier review (C of O, Governor’s Consent, Gazette, Registered Survey)',
      'Escrow-backed site inspection scheduling with GPS check-in coordinates',
      'Direct verified estate partner chat with full audit trail',
    ],
    roadmapNext: 'Automated State Land Registry verification & drone boundary overlays.',
    icon: LandPlot,
  },
  {
    id: 'properties',
    title: 'Property Sales & Rentals',
    route: '/properties',
    tagline: 'Duplexes, terraces, flats & commercial spaces',
    summary:
      'Buy or lease inspected residential and commercial spaces across Nigeria with transparent breakdowns of base rent, agency, legal, service charge, and caution deposits.',
    highlights: [
      'Pre-live Admin photo & ownership verification gate on every listing',
      'Multi-currency calculator (NGN, USD, GBP, EUR) for local & diaspora buyers',
      'Direct landlord, agent & seller portals with KYC and NUBAN settlement',
    ],
    roadmapNext: 'Digital tenancy agreements, rent-split scheduling & Smart Care maintenance plans.',
    icon: Building2,
  },
  {
    id: 'hostels',
    title: 'Student Hostels',
    route: '/hostels',
    tagline: 'Verified campus lodges around top Nigerian universities',
    summary:
      'Purpose-built accommodation directory around KWASU Malete, Unilorin, UI Ibadan, UNIOSUN, and Lagos campuses with live remaining room counts and solar/water utility checks.',
    highlights: [
      'Exact campus distance & walking/shuttle landmark tags',
      'Verified room availability counters updated by hostel managers in real time',
      'Student-safe escrow reservations and transparent session fee breakdowns',
    ],
    roadmapNext: 'Verified roommate matching & parent-sponsored installment fee plans.',
    icon: GraduationCap,
  },
  {
    id: 'shortlets',
    title: 'Shortlets & Serviced Stays',
    route: '/shortlets',
    tagline: 'Nightly, weekly, monthly & yearly serviced apartments',
    summary:
      'Book furnished serviced apartments with 24/7 power confirmation, 5+ verified photo checks, refundable caution deposit protection, and real-time stay countdown timers.',
    highlights: [
      'Flexible nightly, weekly, monthly, and yearly rate schedules',
      'Escrow-held payout released after verified key handover confirmation',
      'Live guest check-in countdown and instant WhatsApp concierge desk',
    ],
    roadmapNext: 'Smart lock keyless check-in codes & automated caution refund settlement.',
    icon: KeyRound,
  },
  {
    id: 'hotels',
    title: 'Hotels & Executive Suites',
    route: '/hotels',
    tagline: 'Multi-room hospitality for business & leisure stays',
    summary:
      'Reserve vetted executive suites, conference rooms, and corporate monthly hotel stays across Ilorin, Ibadan, Osogbo, Lagos, and Abuja with instant booking confirmations.',
    highlights: [
      'Per-night and discounted monthly corporate reservation tiers',
      'Verified partner hotel desks with live room category inventory',
      'Instant digital receipts & calendar sync for business travelers',
    ],
    roadmapNext: 'Corporate travel accounts, airport pickup via Smart Ride & loyalty coin redemption.',
    icon: Hotel,
  },
];

const ROADMAP_PHASES = [
  {
    phase: 'Phase 1 · Live Now',
    status: 'Active',
    title: 'Unified 5-Portal Marketplace & Smart Coins Core',
    items: [
      'Five verified portals (Land, Properties, Hostels, Shortlets, Hotels) with live instant availability',
      'Admin verification gate for documents, listing photos, partner KYC, and live market broadcasts',
      'Smart Coins Refer & Earn wallet (500 referrer / 250 welcome coins) with instant balance settlement',
      'Seamless full-screen mobile experience designed for fast everyday browsing across Nigeria',
    ],
  },
  {
    phase: 'Phase 2 · Q2–Q3 2026',
    status: 'In Progress',
    title: 'Direct Smart Coins Emitting & Instant Utility Payouts',
    items: [
      'Convert earned Smart Coins directly to Naira wallet balances and instant MTN, Airtel, Glo & 9mobile airtime/data',
      'Automated BVN/NIN identity checks and instant bank settlement for verified partners',
      'Multi-currency diaspora checkout & verified escrow milestone releases for land purchases',
    ],
  },
  {
    phase: 'Phase 3 · Q4 2026',
    status: 'Planned',
    title: 'Smart Ride Chauffeur & Smart Care Expansion',
    items: [
      'Dedicated nationwide Smart Ride verified inspection chauffeur fleet directly from any listing page',
      'Smart Care facility management & scheduled maintenance subscriptions for landlords and hosts',
      'Expanded multi-city hospitality & executive accommodation corridors across West Africa',
    ],
  },
  {
    phase: 'Phase 4 · 2027',
    status: 'Vision',
    title: 'Institutional Estates & Fractional Co-Ownership',
    items: [
      'Fractional verified real estate co-ownership vaults backed by registered estate titles',
      'Enterprise estate inventory feeds for residential developments across West Africa',
      'Smart Assetz verified digital property passport for seamless secondary transfers',
    ],
  },
];

const NIGERIAN_HUBS = [
  { label: 'Hostels around KWASU Malete', city: 'Ilorin', path: '/locations/hostels-around-kwasu-malete' },
  { label: 'Land for sale in Ilorin', city: 'Kwara State', path: '/locations/land-for-sale-in-ilorin' },
  { label: 'Shortlet apartments in Ibadan', city: 'Oyo State', path: '/locations/shortlet-apartments-in-ibadan' },
  { label: 'Properties in Lagos', city: 'Lagos State', path: '/locations/properties-in-lagos' },
  { label: 'Hotels in Abuja', city: 'FCT Abuja', path: '/locations/hotels-in-abuja' },
  { label: 'Land & Homes in Osogbo', city: 'Osun State', path: '/locations/land-and-homes-in-osogbo' },
];

export const CompanyAndRoadmapPage: React.FC = () => {
  const { navigate, openOnboardingTour, referralConfig } = useMarketplace();
  const company = useCompanyConfig();
  const [selectedPortalId, setSelectedPortalId] = useState<string>('land');

  const selectedPortal =
    PORTAL_DETAILS.find((p) => p.id === selectedPortalId) || PORTAL_DETAILS[0];

  const whatsappUrl = `https://wa.me/${company.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${company.brandName} Desk, I would like to learn more about your company and property portals.`
  )}`;

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-6 pb-24 sm:px-6 sm:py-10 md:pb-14">
      {/* 1. Official Company Profile Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-200/80 bg-gradient-to-br from-[#1C0536] via-[#2F0A59] to-[#130425] p-6 text-white shadow-xl sm:p-10 dark:border-violet-500/25">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#F5A800]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#7C3AED]/25 blur-3xl"
        />

        <div className="relative z-10 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center gap-3">
              <img
                src={APP_ICON_SRC}
                alt="Smart Assetz App Icon"
                className="h-14 w-14 rounded-2xl object-cover shadow-lg ring-2 ring-[#F5A800]/75"
              />
              <div>
                <BrandLogo size="sm" inverted />
                <p className="mt-1 text-xs font-medium text-violet-200/85">
                  {company.legalEntityName} · {company.cacRcNumber}
                </p>
              </div>
            </div>

            <h1 className="max-w-2xl font-display text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl [text-wrap:balance]">
              One Verified Real Estate &amp; Hospitality Super-App for Nigeria.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-violet-100/85">
              Smart Assetz unites verified land allocations, residential &amp; commercial homes,
              campus student hostels, serviced shortlets, executive hotels, and Smart Coins rewards
              inside one transparent, escrow-protected platform operated by{' '}
              <strong className="text-white">{company.legalEntityName}</strong>.
            </p>

            {/* Clean In-App Action Triggers */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/search')}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-2xl bg-[#059669] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-emerald-600"
              >
                <Compass className="h-4 w-4 text-[#FDE047]" />
                <span>Explore Verified Assets</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/onboarding')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-[#F5A800]/45 bg-gradient-to-r from-[#3E0A6E] to-[#5B21B6] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-110"
              >
                <ShieldCheck className="h-4 w-4 text-[#FDE047]" />
                <span>Partner Portal</span>
              </button>

              <button
                type="button"
                onClick={openOnboardingTour}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-[#FDE047] transition hover:bg-white/15"
              >
                <Sparkles className="h-4 w-4" />
                <span>Replay App Tour</span>
              </button>
            </div>
          </div>

          {/* Right Corporate Credentials & Compliance Summary */}
          <div className="space-y-3 rounded-2xl border border-white/12 bg-white/[0.05] p-5 backdrop-blur-md lg:col-span-5">
            <div className="text-xs font-bold tracking-wide text-[#FDE047]">
              Corporate Identity &amp; Support Desk
            </div>
            <div className="divide-y divide-white/10 text-xs">
              <div className="flex items-start justify-between gap-3 py-2.5">
                <span className="text-violet-200/75">Legal Entity</span>
                <span className="text-right font-semibold text-white">{company.legalEntityName}</span>
              </div>
              <div className="flex items-start justify-between gap-3 py-2.5">
                <span className="text-violet-200/75">CAC Registration</span>
                <span className="font-mono font-bold text-[#FDE047]">{company.cacRcNumber}</span>
              </div>
              <div className="flex items-start justify-between gap-3 py-2.5">
                <span className="text-violet-200/75">Operations Desk</span>
                <span className="text-right text-white">{company.headOfficeAddress}</span>
              </div>
              <div className="flex items-start justify-between gap-3 py-2.5">
                <span className="text-violet-200/75">Support Email</span>
                <a
                  href={`mailto:${company.supportEmail}`}
                  className="font-mono text-right text-emerald-300 hover:underline break-all"
                >
                  {company.supportEmail}
                </a>
              </div>
              <div className="flex items-start justify-between gap-3 py-2.5">
                <span className="text-violet-200/75">Hotline / WhatsApp</span>
                <a
                  href={company.phoneHref}
                  className="font-mono font-semibold text-white hover:text-[#FDE047]"
                >
                  {company.phoneDisplay}
                </a>
              </div>
            </div>

            {/* Direct Policy, Terms & Data Deletion Links */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-3 text-xs font-semibold text-violet-100">
              <button
                type="button"
                onClick={() => navigate('/privacy')}
                className="inline-flex items-center gap-1.5 hover:text-[#FDE047]"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>Privacy Policy</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/terms')}
                className="inline-flex items-center gap-1.5 hover:text-[#FDE047]"
              >
                <Scale className="h-3.5 w-3.5 text-[#FDE047]" />
                <span>Terms of Service</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/delete-account')}
                className="inline-flex items-center gap-1.5 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-300" />
                <span>Data Deletion</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Detailed Breakdown of All Five Portals */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#5B21B6] dark:text-[#FDE047]">
              Platform Architecture · Five Portals
            </p>
            <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">
              How Every Smart Assetz Portal Works
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/wallet')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5B21B6] hover:underline dark:text-[#FDE047]"
          >
            <Coins className="h-4 w-4" />
            <span>
              Earn {referralConfig.referrerRewardCoins.toLocaleString()} Smart Coins per invite
            </span>
          </button>
        </div>

        {/* Interactive Portal Selector */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {PORTAL_DETAILS.map((portal) => {
            const Icon = portal.icon;
            const active = portal.id === selectedPortal.id;
            return (
              <button
                key={portal.id}
                type="button"
                onClick={() => setSelectedPortalId(portal.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#3E0A6E] text-white shadow-sm dark:bg-[#F5A800] dark:text-[#160529]'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-[#5B21B6]/50 dark:border-violet-500/20 dark:bg-[#160728]/90 dark:text-violet-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{portal.title}</span>
              </button>
            );
          })}
        </div>

        {/* Active Portal Deep-Dive Card */}
        <div className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-6 lg:grid-cols-12 dark:border-violet-500/20 dark:bg-[#160728]/90">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-[#5B21B6] dark:bg-violet-500/20 dark:text-[#FDE047]">
                <selectedPortal.icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  {selectedPortal.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-violet-200/70">
                  {selectedPortal.tagline}
                </p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-violet-100/85">
              {selectedPortal.summary}
            </p>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-violet-100/90">
              {selectedPortal.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50 p-5 lg:col-span-5 dark:border-violet-500/20 dark:bg-[#0E031D]/80">
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#5B21B6] dark:text-[#FDE047]">
                Portal Roadmap Milestone
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-violet-200/80">
                {selectedPortal.roadmapNext}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate(selectedPortal.route)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#3E0A6E] px-4 text-xs font-bold text-white transition hover:bg-[#5B21B6] dark:bg-gradient-to-r dark:from-[#F5A800] dark:to-[#FDE047] dark:text-[#160529]"
              >
                <span>Open {selectedPortal.title}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/onboarding')}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-violet-500/25 dark:bg-white/[0.04] dark:text-violet-100 dark:hover:bg-white/10"
              >
                List as Partner
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Product & Ecosystem Roadmap */}
      <section className="space-y-5">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-[#FDE047]">
            Strategic Rollout · 2026–2027
          </p>
          <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">
            Smart Assetz Product &amp; Coin Emitting Roadmap
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {ROADMAP_PHASES.map((step, idx) => (
            <div
              key={step.phase}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-violet-500/20 dark:bg-[#160728]/90"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-[#5B21B6] dark:text-[#FDE047]">
                    0{idx + 1}. {step.phase}
                  </span>
                  <span
                    className={`font-semibold ${
                      step.status === 'Active'
                        ? 'text-[#059669] dark:text-emerald-400'
                        : 'text-slate-500 dark:text-violet-200/65'
                    }`}
                  >
                    {step.status}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-base font-extrabold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-violet-100/80">
                  {step.items.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5A800]" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Active Nigerian City Hubs (Moved cleanly out of Footer) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#5B21B6] dark:text-[#FDE047]">
              Verified Regional Operations
            </p>
            <h2 className="mt-1 font-display text-lg font-extrabold text-slate-900 sm:text-xl dark:text-white">
              Popular Nigerian Property &amp; Campus Hubs
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/search')}
            className="text-xs font-bold text-[#5B21B6] hover:underline dark:text-[#FDE047]"
          >
            Explore All Cities
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {NIGERIAN_HUBS.map((hub) => (
            <button
              key={hub.path}
              type="button"
              onClick={() => navigate(hub.path)}
              className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-[#5B21B6] dark:border-violet-500/20 dark:bg-[#160728]/90 dark:hover:border-[#F5A800]/60"
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {hub.label}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-violet-200/65">
                  <MapPin className="h-3 w-3 shrink-0 text-[#F5A800]" />
                  <span>{hub.city}</span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 dark:text-violet-300" />
            </button>
          ))}
        </div>
      </section>

      {/* 5. Legal, Trust & Direct Concierge Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => navigate('/privacy')}
          className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#5B21B6] dark:border-violet-500/20 dark:bg-[#160728]/90 dark:hover:border-[#F5A800]/50"
        >
          <ShieldCheck className="h-5 w-5 text-[#059669]" />
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">Privacy Policy</div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-violet-200/65">
              NDPA data protection &amp; Google Sign-In safety disclosures
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/terms')}
          className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#5B21B6] dark:border-violet-500/20 dark:bg-[#160728]/90 dark:hover:border-[#F5A800]/50"
        >
          <FileText className="h-5 w-5 text-[#5B21B6] dark:text-[#FDE047]" />
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">Terms of Service</div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-violet-200/65">
              Escrow bookings, partner verification &amp; UGC standards
            </p>
          </div>
        </button>

        <a
          href={`mailto:${company.supportEmail}`}
          className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#5B21B6] dark:border-violet-500/20 dark:bg-[#160728]/90 dark:hover:border-[#F5A800]/50"
        >
          <Mail className="h-5 w-5 text-[#5B21B6] dark:text-[#FDE047]" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white">Official Support Email</div>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-violet-200/65">
              {company.supportEmail}
            </p>
          </div>
        </a>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-left transition hover:border-[#059669] dark:border-emerald-500/30 dark:bg-emerald-950/25"
        >
          <MessageCircle className="h-5 w-5 text-[#059669] dark:text-emerald-400" />
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">WhatsApp Concierge</div>
            <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
              <Phone className="h-3 w-3" />
              <span>{company.phoneDisplay}</span>
            </p>
          </div>
        </a>
      </section>
    </div>
  );
};
