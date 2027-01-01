import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Calculator,
  CarFront,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  EyeOff,
  Gift,
  GraduationCap,
  Hotel,
  KeyRound,
  LandPlot,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { CityName, Listing, SectorType } from '../types/marketplace';
import { IMAGES, TESTIMONIALS } from '../data/listings';
import { getUserInitials } from '../components/AuthAccountButton';
import { ListingCard } from '../components/ListingCard';
import { AutofestStyleBanner } from '../components/AutofestStyleBanner';
import { CurrencySwitcher } from '../components/CurrencySwitcher';
import { SmartRideModal } from '../components/SmartRideModal';
import {
  AnimatedBookVisitSvg,
  AnimatedHomesSvg,
  AnimatedLandSvg,
  AnimatedShortletsSvg,
} from '../components/AnimatedQuickActionSvgs';

interface HeroSlide {
  sector: SectorType;
  eyebrow: string;
  headline: string;
  subcopy: string;
  ctaLabel: string;
  image: string;
  alt: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    sector: 'land',
    eyebrow: 'VERIFIED LAND ALLOCATIONS · NIGERIA',
    headline: 'Own Dry Table Land With Verified Titles Across Nigeria.',
    subcopy:
      'Every estate plot and acreage is vetted against state survey plans, C of O records, and physical boundary inspections.',
    ctaLabel: 'Explore Verified Land',
    image: IMAGES.land,
    alt: 'Surveyed dry table land estate ready for investment',
  },
  {
    sector: 'properties',
    eyebrow: 'RESIDENTIAL & COMMERCIAL PROPERTIES',
    headline: 'Buy or Rent Inspected Homes With Clear Escrow Terms.',
    subcopy:
      'Compare luxury duplexes, terraces, and executive apartments with transparent agency, legal, and caution deposit breakdowns.',
    ctaLabel: 'Browse Homes & Rentals',
    image: IMAGES.property,
    alt: 'Modern architectural residential home in Nigeria',
  },
  {
    sector: 'hostels',
    eyebrow: 'CAMPUS STUDENT ACCOMMODATION',
    headline: 'Reserve Solar-Backed Hostels Near Top Universities.',
    subcopy:
      'Book verified self-contained and shared rooms around KWASU Malete, Unilorin, UI Ibadan, and UNIOSUN with instant room count tracking.',
    ctaLabel: 'Find Student Hostels',
    image: IMAGES.hostel,
    alt: 'Verified modern student hostel rooms near campus',
  },
  {
    sector: 'shortlets',
    eyebrow: 'FLEXIBLE SHORTLETS & SERVICED STAYS',
    headline: 'Book Per Night, Weekly, Monthly or Yearly Serviced Stays.',
    subcopy:
      'Enjoy 24/7 power, fast Wi-Fi, refundable caution protection, and real-time stay countdown tracking from key handover.',
    ctaLabel: 'Book Shortlet Stays',
    image: IMAGES.shortlet,
    alt: 'Contemporary furnished shortlet apartment interior',
  },
  {
    sector: 'hotels',
    eyebrow: 'EXECUTIVE HOTELS & SUITES',
    headline: 'Multi-Room Hospitality for Business & Executive Travel.',
    subcopy:
      'Reserve vetted hotel rooms per night or monthly corporate stay across Ilorin, Ibadan, Osogbo, Lagos, and Abuja.',
    ctaLabel: 'Explore Partner Hotels',
    image: IMAGES.hotel,
    alt: 'Luxury executive hotel lounge and suite lobby',
  },
];

const PORTALS: {
  sector: SectorType;
  title: string;
  subtitle: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    sector: 'land',
    title: 'Land Marketplace',
    subtitle: 'C of O, Surveyed Plots & Acreage',
    path: '/land',
    icon: LandPlot,
  },
  {
    sector: 'properties',
    title: 'Sales & Rentals',
    subtitle: 'Duplexes, Flats & Commercial',
    path: '/properties',
    icon: Building2,
  },
  {
    sector: 'hostels',
    title: 'Student Hostels',
    subtitle: 'KWASU, Unilorin, UI & UNIOSUN',
    path: '/hostels',
    icon: GraduationCap,
  },
  {
    sector: 'shortlets',
    title: 'Shortlets & Stays',
    subtitle: 'Night, Weekly, Monthly & Yearly',
    path: '/shortlets',
    icon: KeyRound,
  },
  {
    sector: 'hotels',
    title: 'Hotels & Suites',
    subtitle: 'Per Night & Monthly Corporate Stays',
    path: '/hotels',
    icon: Hotel,
  },
];

const CITIES: { name: CityName; state: string; slug: string; highlight: string }[] = [
  { name: 'Ilorin', state: 'Kwara State', slug: 'land-for-sale-in-ilorin', highlight: 'Tanke, GRA & KWASU Malete' },
  { name: 'Ibadan', state: 'Oyo State', slug: 'shortlet-apartments-in-ibadan', highlight: 'Bodija, Akobo & UI Agbowo' },
  { name: 'Osogbo', state: 'Osun State', slug: 'land-and-homes-in-osogbo', highlight: 'Oke-Fia GRA & UNIOSUN' },
  { name: 'Lagos', state: 'Lagos State', slug: 'properties-in-lagos', highlight: 'Lekki, Victoria Island, Ikoyi & Epe' },
  { name: 'Abuja', state: 'FCT Abuja', slug: 'hotels-in-abuja', highlight: 'Maitama, Wuse II & Karsana' },
];

const CarouselSection: React.FC<{
  title: string;
  subtitle: string;
  ctaLabel: string;
  onCta: () => void;
  items: Listing[];
  showCompare?: boolean;
}> = ({ title, subtitle, ctaLabel, onCta, items, showCompare = false }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (dir: 'left' | 'right') => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({
      left: dir === 'left' ? -360 : 360,
      behavior: 'smooth',
    });
  };

  return (
    <section className="mx-auto max-w-7xl px-3.5 py-5 sm:py-6 sm:px-6">
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-2.5">
        <div>
          <h2 className="font-display text-base sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h2>
          <p className="mt-0.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-400">{subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollByAmount('left')}
            aria-label={`Scroll ${title} left`}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 sm:flex dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount('right')}
            aria-label={`Scroll ${title} right`}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 sm:flex dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onCta}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 text-[11px] sm:text-xs font-semibold text-slate-800 transition-colors hover:border-violet-600 hover:text-violet-700 dark:border-slate-800 dark:text-slate-200 dark:hover:border-violet-500 dark:hover:text-violet-400 whitespace-nowrap shrink-0"
          >
            {ctaLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="no-scrollbar flex gap-3.5 sm:gap-4 overflow-x-auto pb-1.5 snap-x snap-mandatory"
      >
        {items.map((item) => (
          <div key={item.id} className="w-[84%] shrink-0 snap-start sm:w-[46%] lg:w-[31.5%]">
            <ListingCard listing={item} showCompareToggle={showCompare} />
          </div>
        ))}
      </div>
    </section>
  );
};

export const HomePage: React.FC = () => {
  const {
    user,
    savedIds,
    listings,
    activityFeed,
    navigate,
    setHeroSearchPreset,
    currency,
    formatPrice,
    openCalculator,
    openAuthModal,
    openChatDrawer,
    openOnboardingTour,
  } = useMarketplace();

  const [activeSector, setActiveSector] = useState<SectorType>('land');
  const [slideIdx, setSlideIdx] = useState<number>(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState<boolean>(false);
  const [hideBalances, setHideBalances] = useState<boolean>(false);
  const [smartRideOpen, setSmartRideOpen] = useState<boolean>(false);

  const [city, setCity] = useState<string>('All');
  const [neighbourhood, setNeighbourhood] = useState<string>('');
  const [budget, setBudget] = useState<string>('');
  const [checkIn, setCheckIn] = useState<string>('2026-11-26');
  const [checkOut, setCheckOut] = useState<string>('2026-11-29');
  const [guests, setGuests] = useState<number>(2);
  const [activeCityCard, setActiveCityCard] = useState<CityName>('Ilorin');

  // Auto-rotate hero category carousel smoothly every 5.2s unless paused
  useEffect(() => {
    if (isCarouselPaused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [isCarouselPaused]);

  const activeSlide = HERO_SLIDES[slideIdx];

  const handleSelectSector = (sector: SectorType) => {
    setActiveSector(sector);
    const matchedIdx = HERO_SLIDES.findIndex((s) => s.sector === sector);
    if (matchedIdx >= 0) {
      setSlideIdx(matchedIdx);
    }
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setHeroSearchPreset({
      sector: activeSector,
      city,
      neighbourhood,
      budget,
      checkIn,
      checkOut,
      guests,
    });
    navigate(`/${activeSector}`);
  };

  const liveListings = useMemo(() => listings.filter((l) => isListingApprovedPublic(l)), [listings]);
  const landDeals = liveListings.filter((l) => l.sector === 'land');
  const featuredProps = liveListings.filter((l) => l.sector === 'properties');
  const campusHostels = liveListings.filter((l) => l.sector === 'hostels');
  const popularShortlets = liveListings.filter((l) => l.sector === 'shortlets');
  const recommendedHotels = liveListings.filter((l) => l.sector === 'hotels');

  const savedValueNaira = useMemo(() => {
    const savedMatches = liveListings.filter((l) => savedIds.includes(l.id));
    if (savedMatches.length > 0) {
      return savedMatches.reduce((acc, item) => acc + item.price, 0);
    }
    return liveListings[0]?.price || 15000000;
  }, [liveListings, savedIds]);

  const latestHighlight = activityFeed[0];
  const isEmailVerified = user.emailVerified || user.emailOtpVerified;
  const firstName = user.isAuthenticated
    ? (user.fullName || user.name || 'Member').split(' ')[0]
    : 'Explorer';

  const isStaySector = activeSector === 'shortlets' || activeSector === 'hotels';

  return (
    <div className="pb-28 md:pb-24">
      {/* 1. Frosted Glass Super-App Hub + Preserved Hero Background Carousel & Unified Search */}
      <section className="relative overflow-x-clip border-b border-white/35 bg-transparent text-slate-900 transition-colors dark:border-white/12 dark:text-white">
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8 sm:pb-10">
          {/* Clean Native App Greeting Strip (Zero duplicate utility icon clutter — moved to floating dock) */}
          <div className="mb-6 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => (user.isAuthenticated ? navigate('/account?tab=profile') : openAuthModal())}
              className="flex min-w-0 items-center gap-3 rounded-2xl py-1 pr-2 text-left transition hover:opacity-90"
            >
              <div className="relative shrink-0">
                {user.isAuthenticated && user.avatarUrl?.trim() ? (
                  <img
                    src={user.avatarUrl}
                    alt={firstName}
                    className="h-10 w-10 sm:h-11 sm:w-11 rounded-full object-cover ring-2 ring-[#F5A800]"
                  />
                ) : user.isAuthenticated ? (
                  <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#3E0A6E] to-[#6B1FA2] font-display text-xs sm:text-sm font-black text-[#F5A800] ring-2 ring-[#F5A800]/70">
                    {getUserInitials(user.fullName || user.name)}
                  </div>
                ) : (
                  <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border border-purple-300/60 bg-white/75 text-[#3E0A6E] shadow-sm backdrop-blur-xl dark:border-white/15 dark:bg-white/[0.08] dark:text-[#FDE047]">
                    <User className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                  </div>
                )}
                {user.isAuthenticated && (
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#EFE6FC] dark:border-[#120424] text-[9px] font-bold ${
                      isEmailVerified
                        ? 'bg-[#3E0A6E] text-[#F5A800]'
                        : 'bg-[#F5A800] text-[#1A0533]'
                    }`}
                  >
                    {isEmailVerified ? '✓' : '!'}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-bold text-[#22063E] dark:text-white truncate">
                  {user.isAuthenticated ? `Hi, ${firstName}` : 'Welcome to SMART ASSETZ'}
                </div>
                <div className="text-[11px] font-medium text-slate-600 dark:text-purple-200/75 truncate">
                  {user.isAuthenticated
                    ? user.avatarUrl?.trim()
                      ? `${user.intent} · ${user.verificationStatus === 'VERIFIED' ? 'KYC Verified' : 'Select Role & KYC'}`
                      : 'Add avatar, pick role & complete KYC'
                    : 'Sign up with Email, Google, Apple or Facebook'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => (user.isAuthenticated ? navigate('/about') : openOnboardingTour())}
              className="shrink-0 rounded-xl border border-purple-200/80 bg-white/70 px-3.5 py-2 text-xs font-semibold text-[#3E0A6E] backdrop-blur-xl transition-colors hover:bg-white dark:border-white/14 dark:bg-white/[0.06] dark:text-[#FDE047] dark:hover:bg-white/12 whitespace-nowrap"
            >
              {user.isAuthenticated ? 'Roadmap' : 'App Tour'}
            </button>
          </div>

          {/* 12-Col Frosted Glass Super-App Bento: Left = Glass Command Cards, Right = Hero Background Carousel & Search */}
          <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-stretch">
            {/* LEFT: Dual Glass Cards + Live Strip + 4 Animated SVG Actions + 4x2 Services Grid + Onboarding Card */}
            <div className="min-w-0 space-y-4 lg:col-span-5">
              {/* Dual Frosted Purple & Gold Glass Summary Cards */}
              <div className="grid grid-cols-2 gap-3">
                {/* Card 1: Saved Portfolio & Currency Value */}
                <div className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/25 bg-gradient-to-br from-[#3E0A6E]/90 via-[#4F1188]/85 to-[#6B1DA8]/85 p-3.5 sm:p-4 text-white shadow-[0_18px_40px_-14px_rgba(62,10,110,0.65),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-2xl">
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => setHideBalances((prev) => !prev)}
                      className="inline-flex min-w-0 items-center gap-1 text-[11px] font-semibold text-purple-100/95"
                      aria-label={hideBalances ? 'Show saved value' : 'Hide saved value'}
                    >
                      <span className="truncate">{savedIds.length > 0 ? 'Saved Value' : 'Featured Lot'}</span>
                      {hideBalances ? (
                        <EyeOff className="h-3.5 w-3.5 shrink-0 text-[#F5A800]" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 shrink-0 text-[#F5A800]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/search')}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#F5A800] px-2 py-0.5 text-[10px] font-extrabold text-[#1A0533] transition hover:bg-[#FBBF24]"
                    >
                      <Plus className="h-2.5 w-2.5" />
                      <span>Explore</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('/account?tab=saved')}
                    className="mt-3 flex min-w-0 items-center gap-0.5 text-left font-display text-base sm:text-lg font-extrabold tracking-tight text-white tabular-nums"
                  >
                    <span className="truncate">
                      {hideBalances ? '••••••' : formatPrice(savedValueNaira, true)}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#F5A800]" />
                  </button>

                  <div className="mt-2.5 flex items-center justify-between text-[10.5px] font-semibold text-purple-100/85">
                    <span className="truncate">
                      {savedIds.length} Saved · {currency}
                    </span>
                  </div>
                </div>

                {/* Card 2: Role, KYC & Subscription Tier */}
                <div className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#F5A800]/30 bg-gradient-to-br from-[#52128A]/88 via-[#7A1FA2]/80 to-[#C98200]/85 p-3.5 sm:p-4 text-white shadow-[0_18px_40px_-14px_rgba(82,18,138,0.6),inset_0_1px_0_rgba(255,255,255,0.24)] backdrop-blur-2xl">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-semibold text-white/95">
                      Role &amp; Plan
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        user.isAuthenticated ? navigate('/account?tab=profile') : openAuthModal()
                      }
                      className="shrink-0 text-[10px] font-bold text-[#FDE047] hover:underline"
                    >
                      Manage &gt;
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      user.isAuthenticated ? navigate('/account?tab=profile') : openAuthModal()
                    }
                    className="mt-3 flex min-w-0 items-center gap-0.5 text-left font-display text-base sm:text-lg font-extrabold tracking-tight text-white"
                  >
                    <span className="truncate">
                      {hideBalances
                        ? '••••'
                        : user.subscriptionStatus === 'ACTIVE' && user.subscriptionTier
                          ? user.subscriptionTier
                          : user.isAuthenticated
                            ? user.intent.split(' ')[0]
                            : '3 Plans'}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#FDE047]" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      user.isAuthenticated ? navigate('/account?tab=profile') : openAuthModal()
                    }
                    className="mt-2.5 inline-flex max-w-full items-center rounded-full bg-[#1C0636]/45 px-2.5 py-0.5 text-[10px] font-bold text-[#FDE047] transition hover:bg-[#1C0636]/65"
                  >
                    <span className="truncate">
                      {user.verificationStatus === 'VERIFIED'
                        ? 'KYC Approved · Active'
                        : 'Basic · Std · Premium'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Compact Frosted Glass Live Activity Strip */}
              <button
                type="button"
                onClick={() => navigate(latestHighlight?.targetPath || '/search?view=map')}
                className="sa-glass-panel flex w-full min-w-0 items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left transition hover:border-[#3E0A6E]/50 dark:hover:border-[#F5A800]/50"
              >
                <div className="flex min-w-0 items-center gap-2 text-[11px]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#3E0A6E] dark:text-[#F5A800]" />
                  <span className="truncate font-medium text-slate-700 dark:text-purple-50">
                    {latestHighlight
                      ? `${latestHighlight.actorFirstName} ${latestHighlight.actionLabel} ${latestHighlight.assetTitle}`
                      : 'Verified Nigerian Land, Homes & Stays live'}
                  </span>
                </div>
                <span className="shrink-0 text-[11px] font-bold text-[#3E0A6E] dark:text-[#F5A800]">
                  Explore &gt;
                </span>
              </button>

              {/* 4-Button Primary Quick Actions Frosted Glass Card */}
              <div className="sa-glass-panel grid grid-cols-4 gap-2 rounded-2xl p-3 sm:p-3.5">
                {[
                  { label: 'Land', SvgIcon: AnimatedLandSvg, onClick: () => navigate('/land') },
                  { label: 'Homes', SvgIcon: AnimatedHomesSvg, onClick: () => navigate('/properties') },
                  { label: 'Shortlets', SvgIcon: AnimatedShortletsSvg, onClick: () => navigate('/shortlets') },
                  { label: 'Book Visit', SvgIcon: AnimatedBookVisitSvg, onClick: () => navigate('/search?view=map') },
                ].map((act) => {
                  const SvgIcon = act.SvgIcon;
                  return (
                    <button
                      key={act.label}
                      type="button"
                      onClick={act.onClick}
                      className="group flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-1 py-1.5 text-center transition hover:bg-purple-500/10 dark:hover:bg-white/10"
                    >
                      <div className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3E0A6E] via-[#53158E] to-[#6E20B5] shadow-[0_8px_18px_-8px_rgba(62,10,110,0.75)] ring-1 ring-[#F5A800]/35 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105 group-hover:ring-[#F5A800]">
                        <SvgIcon className="h-7 w-7 sm:h-8 sm:w-8" />
                      </div>
                      <span className="w-full truncate text-[10.5px] sm:text-[11px] font-bold text-[#22063E] dark:text-purple-50">
                        {act.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 4x2 (8-Tile) Frosted Glass Services Grid Card */}
              <div className="sa-glass-panel grid grid-cols-4 gap-y-3.5 gap-x-1 sm:gap-x-2 rounded-2xl px-2.5 py-3.5 sm:px-3 sm:py-4">
                {[
                  { label: 'Hostels', icon: GraduationCap, onClick: () => navigate('/hostels') },
                  { label: 'Hotels', icon: Hotel, onClick: () => navigate('/hotels') },
                  {
                    label: 'Smart Ride',
                    icon: CarFront,
                    badge: 'NEW',
                    highlight: true,
                    onClick: () => setSmartRideOpen(true),
                  },
                  { label: 'Map Audit', icon: MapPin, onClick: () => navigate('/search?view=map') },
                  { label: 'Live Chat', icon: MessageSquare, onClick: () => openChatDrawer() },
                  {
                    label: 'Role & KYC',
                    icon: UserCheck,
                    onClick: () =>
                      user.isAuthenticated ? navigate('/account?tab=profile') : openAuthModal(),
                  },
                  {
                    label: 'Plans',
                    icon: Crown,
                    onClick: () =>
                      user.isAuthenticated ? navigate('/account?tab=profile') : navigate('/subscriptions'),
                  },
                  {
                    label: 'Refer & Earn',
                    icon: Gift,
                    badge: '₦',
                    highlight: true,
                    onClick: () => navigate('/wallet'),
                  },
                ].map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <button
                      key={tile.label}
                      type="button"
                      onClick={tile.onClick}
                      className="group relative flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-1 py-1 text-center transition hover:bg-purple-500/10 dark:hover:bg-white/10"
                    >
                      {tile.badge && (
                        <span className="absolute -top-1 right-1 rounded-full bg-[#F5A800] px-1.5 py-px text-[8px] font-extrabold text-[#1A0533] shadow-xs">
                          {tile.badge}
                        </span>
                      )}
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                          tile.highlight
                            ? 'bg-gradient-to-br from-[#3E0A6E] to-[#7C1FA2] text-[#F5A800] ring-2 ring-[#F5A800]/65 shadow-sm'
                            : 'bg-purple-100/80 text-[#3E0A6E] group-hover:bg-[#3E0A6E] group-hover:text-[#F5A800] dark:bg-white/12 dark:text-[#F5A800] dark:group-hover:bg-[#F5A800] dark:group-hover:text-[#1A0533]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="w-full truncate text-[10px] sm:text-[10.5px] font-semibold text-slate-700 dark:text-purple-100 leading-tight">
                        {tile.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Brand Onboarding / Role & Plan Frosted Gold Strip */}
              <div className="sa-glass-gold flex min-w-0 items-center justify-between gap-3 rounded-2xl p-3.5 text-slate-900 dark:text-white">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#3E0A6E] text-[#F5A800] ring-1 ring-[#F5A800]/40 dark:bg-[#F5A800]/20">
                    <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">
                      {user.isAuthenticated
                        ? 'Select Role, Finish KYC & Choose Plan'
                        : 'Verify Account · Role & Plans'}
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-slate-600 dark:text-purple-100/80 line-clamp-1">
                      Sign up with email, pick role &amp; activate Paystack plans.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    user.isAuthenticated ? navigate('/account?tab=profile') : openAuthModal()
                  }
                  className="shrink-0 rounded-full bg-[#F5A800] px-3.5 py-2 text-[11px] font-extrabold text-[#1A0533] shadow-xs transition hover:bg-[#FBBF24]"
                >
                  {user.isAuthenticated ? 'Profile' : 'Start'}
                </button>
              </div>

              {/* Compact Frosted Glass Reward Wallet Shortcut */}
              <button
                type="button"
                onClick={() => navigate('/wallet')}
                className="sa-glass-panel flex w-full min-w-0 items-center justify-between gap-2 rounded-2xl px-3.5 py-3 text-left transition hover:border-[#3E0A6E]/50 dark:hover:border-[#F5A800]/50"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-[#059669] dark:text-emerald-300">
                    <Wallet className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[11.5px] font-bold text-[#22063E] dark:text-white">
                      Reward Wallet · Airtime &amp; Data
                    </div>
                    <p className="truncate text-[10px] text-slate-500 dark:text-purple-200/75">
                      Invite verified friends to earn Smart Coins &amp; airtime rewards.
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-extrabold text-[#059669] dark:text-emerald-300">
                  Open &gt;
                </span>
              </button>
            </div>

            {/* RIGHT: Preserved Full-Bleed Rotating Category Background Carousel + Unified 5-Sector Search Card */}
            <div
              onMouseEnter={() => setIsCarouselPaused(true)}
              onMouseLeave={() => setIsCarouselPaused(false)}
              className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-3xl border border-white/20 bg-[#1B0633] p-4 sm:p-6 shadow-2xl lg:col-span-7 dark:border-white/14"
            >
              {/* Preserved Rotating Category Background Photography */}
              <AnimatePresence mode="sync">
                <motion.div
                  key={activeSlide.sector}
                  initial={{ opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.75, ease: 'easeOut' }}
                  className="absolute inset-0"
                >
                  <img
                    src={activeSlide.image}
                    alt={activeSlide.alt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-[#1B0633]/80 via-[#2B0A4E]/60 to-[#1B0633]/92" />
                </motion.div>
              </AnimatePresence>

              {/* Top Copy & Carousel Sector Switcher */}
              <div className="relative z-10 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold tracking-wider text-purple-100 uppercase">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#F5A800]" />
                    <span>{activeSlide.eyebrow}</span>
                  </p>
                  <span className="hidden sm:inline-flex items-center rounded-full border border-white/15 bg-black/35 px-2.5 py-0.5 text-[10px] font-semibold text-[#FDE047] backdrop-blur-md">
                    Ilorin · Ibadan · Osogbo · Lagos · Abuja
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSlide.sector}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                  >
                    <h1 className="mt-2 max-w-xl font-display text-lg sm:text-2xl font-bold leading-snug tracking-tight text-white [text-wrap:balance]">
                      {activeSlide.headline}
                    </h1>
                    <p className="mt-1.5 max-w-xl text-xs sm:text-[13px] leading-relaxed text-purple-100/90">
                      {activeSlide.subcopy}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Hero showcase categories"
                    className="no-scrollbar flex w-full sm:w-auto items-center justify-between sm:justify-start gap-0.5 sm:gap-1 overflow-x-auto rounded-xl border border-white/15 bg-[#1B0633]/65 p-1 backdrop-blur-md"
                  >
                    {HERO_SLIDES.map((slide, idx) => {
                      const active = idx === slideIdx;
                      return (
                        <button
                          key={slide.sector}
                          type="button"
                          onClick={() => {
                            setSlideIdx(idx);
                            setActiveSector(slide.sector);
                          }}
                          className={`rounded-lg px-2 sm:px-2.5 py-1 text-[10.5px] sm:text-[11px] font-semibold capitalize transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#F5A800] text-[#1A0533] font-bold shadow-xs'
                              : 'text-purple-100 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          {slide.sector}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/${activeSlide.sector}`)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F5A800]/20 px-2.5 py-1.5 text-[11px] font-semibold text-[#FDE047] ring-1 ring-[#F5A800]/45 transition-colors hover:bg-[#F5A800]/30 whitespace-nowrap shrink-0"
                  >
                    <span>{activeSlide.ctaLabel}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Unified 5-Sector Search Card */}
              <form
                onSubmit={handleHeroSearch}
                className="relative z-10 mt-4 w-full min-w-0 rounded-2xl border border-white/15 bg-white/95 p-3 text-slate-900 shadow-xl backdrop-blur-md sm:p-4 dark:border-purple-300/20 dark:bg-[#270A47]/92 dark:text-white"
              >
                <div
                  role="tablist"
                  aria-label="Search Sector"
                  className="no-scrollbar flex w-full items-center justify-between sm:justify-start gap-0.5 sm:gap-1 overflow-x-auto border-b border-slate-100 pb-2.5 dark:border-purple-300/15"
                >
                  {PORTALS.map((portal) => {
                    const active = activeSector === portal.sector;
                    return (
                      <button
                        key={portal.sector}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleSelectSector(portal.sector)}
                        className={`rounded-lg px-2 sm:px-3 py-1.5 text-[10.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#3E0A6E] text-white dark:bg-[#F5A800] dark:text-[#1A0533]'
                            : 'text-slate-600 hover:bg-purple-50 hover:text-[#3E0A6E] dark:text-purple-100 dark:hover:bg-white/10 dark:hover:text-white'
                        }`}
                      >
                        {portal.sector === 'land'
                          ? 'Land'
                          : portal.sector === 'properties'
                          ? 'Properties'
                          : portal.sector === 'hostels'
                          ? 'Hostels'
                          : portal.sector === 'shortlets'
                          ? 'Shortlets'
                          : 'Hotels'}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
                  <div className="lg:col-span-3">
                    <label
                      htmlFor="hero-city"
                      className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                    >
                      State / City
                    </label>
                    <select
                      id="hero-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="h-9 sm:h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-violet-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="All">All Nigerian Cities</option>
                      <option value="Ilorin">Ilorin (Kwara)</option>
                      <option value="Ibadan">Ibadan (Oyo)</option>
                      <option value="Osogbo">Osogbo (Osun)</option>
                      <option value="Lagos">Lagos</option>
                      <option value="Abuja">Abuja (FCT)</option>
                    </select>
                  </div>

                  <div className={isStaySector ? 'lg:col-span-3' : 'lg:col-span-4'}>
                    <label
                      htmlFor="hero-neighbourhood"
                      className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                    >
                      {activeSector === 'hostels'
                        ? 'Campus / Neighbourhood'
                        : 'Neighbourhood / Landmark'}
                    </label>
                    <input
                      id="hero-neighbourhood"
                      type="text"
                      value={neighbourhood}
                      onChange={(e) => setNeighbourhood(e.target.value)}
                      placeholder={
                        activeSector === 'hostels'
                          ? 'KWASU Malete, Tanke, Agbowo...'
                          : 'Tanke, Lekki, Bodija, Maitama...'
                      }
                      className="h-9 sm:h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  {!isStaySector ? (
                    <div className="lg:col-span-3">
                      <label
                        htmlFor="hero-budget"
                        className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                      >
                        Max Budget ({currency})
                      </label>
                      <select
                        id="hero-budget"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        className="h-9 sm:h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 tabular-nums focus:border-violet-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="">Any Budget</option>
                        <option value="500000">Up to {formatPrice(500000, true)}</option>
                        <option value="5000000">Up to {formatPrice(5000000, true)}</option>
                        <option value="25000000">Up to {formatPrice(25000000, true)}</option>
                        <option value="100000000">Up to {formatPrice(100000000, true)}</option>
                        <option value="350000000">Up to {formatPrice(350000000, true)}</option>
                      </select>
                    </div>
                  ) : (
                    <>
                      <div className="lg:col-span-2">
                        <label
                          htmlFor="hero-checkin"
                          className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                        >
                          Check-In
                        </label>
                        <input
                          id="hero-checkin"
                          type="date"
                          value={checkIn}
                          onChange={(e) => setCheckIn(e.target.value)}
                          className="h-9 sm:h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900 focus:border-violet-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                      </div>
                      <div className="lg:col-span-2">
                        <label
                          htmlFor="hero-guests"
                          className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                        >
                          Guests
                        </label>
                        <select
                          id="hero-guests"
                          value={guests}
                          onChange={(e) => setGuests(Number(e.target.value))}
                          className="h-9 sm:h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-violet-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                          <option value={1}>1 Guest</option>
                          <option value={2}>2 Guests</option>
                          <option value={4}>4 Guests</option>
                          <option value={6}>6+ Guests</option>
                        </select>
                      </div>
                    </>
                  )}

                  <div className="flex items-end lg:col-span-2">
                    <button
                      type="submit"
                      className="flex h-9 sm:h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#52128A] dark:bg-[#F5A800] dark:text-[#1A0533] dark:hover:bg-[#FBBF24] whitespace-nowrap"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Search</span>
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-purple-300/15">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-purple-200/80">
                      Currency:
                    </span>
                    <CurrencySwitcher variant="segmented" />
                  </div>
                  <button
                    type="button"
                    onClick={() => openCalculator()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-1.5 text-[11px] font-bold text-[#3E0A6E] transition hover:border-[#3E0A6E] hover:bg-purple-100 dark:border-purple-300/25 dark:bg-white/10 dark:text-[#FDE047] dark:hover:bg-white/15"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    FX &amp; Mortgage Calculator
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Consumer Brand Spotlight Banner (Zero Partner Portal links exposed) */}
      <div className="mx-auto max-w-7xl px-3.5 pt-5 sm:pt-6 sm:px-6">
        <AutofestStyleBanner
          compact
          showPortalShortcuts={false}
          onExploreClick={() => navigate('/search')}
          exploreLabel="Browse All Verified Listings"
        />
      </div>

      {/* 2. Five Marketplace Category Cards */}
      <section className="mx-auto max-w-7xl px-4 py-7 sm:py-8 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {PORTALS.map((portal, index) => {
            const Icon = portal.icon;
            const count = liveListings.filter((l) => l.sector === portal.sector).length;
            return (
              <motion.button
                key={portal.sector}
                type="button"
                initial={{ opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.25, delay: index * 0.04 }}
                onClick={() => navigate(portal.path)}
                className="sa-glass-panel group flex flex-col justify-between rounded-2xl p-4 text-left transition-all hover:-translate-y-0.5 hover:border-violet-600/60 dark:hover:border-[#F5A800]/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/12 text-[#5B21B6] transition-colors group-hover:bg-[#5B21B6] group-hover:text-white dark:bg-white/10 dark:text-[#FDE047] dark:group-hover:bg-[#F5A800] dark:group-hover:text-[#1A0533]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums dark:text-purple-200/70">
                    {count} live
                  </span>
                </div>

                <div className="mt-3">
                  <h3 className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {portal.title}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-purple-200/70 line-clamp-1">
                    {portal.subtitle}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* 3. Curated Marketplace Carousels */}
      <CarouselSection
        title="Verified Land Deals"
        subtitle="Dry table land & estate plots vetted against state survey records."
        ctaLabel="Explore Land"
        onCta={() => navigate('/land')}
        items={landDeals}
      />

      <CarouselSection
        title="Featured Properties"
        subtitle="Inspected duplexes, annual terraces, monthly serviced flats & commercial floors."
        ctaLabel="All Properties"
        onCta={() => navigate('/properties')}
        items={featuredProps}
        showCompare
      />

      <CarouselSection
        title="Hostels Near KWASU & Unilorin"
        subtitle="Solar-backed, borehole-equipped student housing with live room availability."
        ctaLabel="Browse Hostels"
        onCta={() => navigate('/hostels')}
        items={campusHostels}
      />

      <CarouselSection
        title="Popular Shortlets"
        subtitle="Verified serviced apartments with nightly, weekly, monthly & yearly booking options."
        ctaLabel="View Shortlets"
        onCta={() => navigate('/shortlets')}
        items={popularShortlets}
      />

      <CarouselSection
        title="Recommended Hotels"
        subtitle="Executive suites and boutique resorts available per night or corporate month."
        ctaLabel="Reserve Hotels"
        onCta={() => navigate('/hotels')}
        items={recommendedHotels}
      />

      {/* 4. Trust, Coverage Cities & Customer Testimonials */}
      <section className="mx-auto max-w-7xl px-4 py-7 sm:py-9 sm:px-6">
        <div className="sa-glass-panel rounded-3xl p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-violet-700 dark:text-[#FDE047]">
                REGIONAL COVERAGE &amp; VERIFICATION TRUST
              </p>
              <h2 className="mt-1 font-display text-base sm:text-xl font-bold text-slate-900 dark:text-white">
                Explore Active Hubs Across Five Nigerian Cities
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CITIES.map((c) => {
                const active = activeCityCard === c.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setActiveCityCard(c.name)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#5B21B6] text-white dark:bg-[#F5A800] dark:text-[#1A0533]'
                        : 'border border-purple-200/70 bg-white/70 text-slate-700 hover:bg-white dark:border-white/14 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:bg-white/12'
                    }`}
                  >
                    <MapPin className="h-3 w-3" />
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected City Detail Row */}
          {(() => {
            const currentCity = CITIES.find((c) => c.name === activeCityCard) || CITIES[0];
            const cityListings = listings.filter((l) => l.location.city === currentCity.name);
            const verifiedCount = cityListings.filter((l) =>
              isListingApprovedPublic(l)
            ).length;
            return (
              <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-purple-200/60 bg-white/70 p-4 sm:flex-row sm:items-center dark:border-white/12 dark:bg-white/[0.04]">
                <div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-purple-200/70">
                    {currentCity.state} · {currentCity.highlight}
                  </div>
                  <div className="mt-0.5 font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white tabular-nums">
                    {verifiedCount} Verified Listings Ready in {currentCity.name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/locations/${currentCity.slug}`)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-[#5B21B6] dark:bg-white dark:text-slate-900 dark:hover:bg-[#F5A800] dark:hover:text-[#1A0533] whitespace-nowrap shrink-0"
                >
                  <span>Open {currentCity.name} Hub</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })()}

          {/* Customer Testimonials */}
          <div className="mt-5 grid gap-3.5 sm:gap-4 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <blockquote
                key={t.id}
                className="flex flex-col justify-between rounded-2xl border border-purple-200/60 bg-white/70 p-4 dark:border-white/12 dark:bg-white/[0.04]"
              >
                <p className="text-xs leading-relaxed text-slate-700 dark:text-purple-100/85">
                  “{t.quote}”
                </p>
                <footer className="mt-3 border-t border-purple-100/70 pt-2.5 dark:border-white/10">
                  <div className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {t.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-purple-200/65">{t.role}</div>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      <SmartRideModal isOpen={smartRideOpen} onClose={() => setSmartRideOpen(false)} />
    </div>
  );
};
