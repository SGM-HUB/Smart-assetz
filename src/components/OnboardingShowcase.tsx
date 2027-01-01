import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  Hotel,
  MapPin,
  Radio,
  Share2,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { BrandLogo } from './BrandLogo';
import { CINEMATIC_REEL } from './LiveCinematicBackdrop';

export const OnboardingShowcase: React.FC = () => {
  const {
    isOnboardingOpen,
    closeOnboardingTour,
    completeOnboardingTour,
    referralConfig,
    activityFeed,
    listings,
    user,
    pendingReferralCode,
  } = useMarketplace();

  const [slide, setSlide] = useState(0);
  const [reelIndex, setReelIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const totalSlides = 4;

  useEffect(() => {
    if (!isOnboardingOpen) return;
    setSlide(0);
    setReelIndex(0);
  }, [isOnboardingOpen]);

  // Continuous cinematic backdrop slideshow cycling homes, hotels, land acres, automotives, and stays every 3.2s
  useEffect(() => {
    if (!isOnboardingOpen) return;
    const timer = window.setInterval(() => {
      setReelIndex((prev) => (prev + 1) % CINEMATIC_REEL.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [isOnboardingOpen]);

  useEffect(() => {
    if (!isOnboardingOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeOnboardingTour();
      } else if (e.key === 'ArrowRight') {
        setSlide((prev) => Math.min(totalSlides - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlide((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOnboardingOpen, closeOnboardingTour]);

  if (!isOnboardingOpen) return null;

  const verifiedListingsCount = listings.filter(
    (l) => l.status === 'APPROVED' || l.verificationStatus === 'verified'
  ).length;
  const referrerCoins = referralConfig.referrerRewardCoins || 500;
  const welcomeCoins = referralConfig.refereeBonusCoins || 250;
  const activeScene = CINEMATIC_REEL[reelIndex];

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    touchStartX.current = null;
    if (diff > 45 && slide < totalSlides - 1) {
      setSlide((prev) => prev + 1);
    } else if (diff < -45 && slide > 0) {
      setSlide((prev) => prev - 1);
    }
  };

  const slides = [
    {
      kicker: 'AY SMART INVESTMENT LIMITED',
      goldLine: 'Verified assets',
      whiteLine: 'across Nigeria',
      subtitle:
        'Explore inspected acres of land, luxury homes, hotels, serviced shortlets, hostels, and executive inspections in one place.',
      visual: (
        <div className="relative mx-auto w-full max-w-[330px] rounded-[28px] border border-white/30 bg-white/12 p-4 shadow-[0_24px_64px_rgba(0,0,0,0.5)] backdrop-blur-xl ring-1 ring-inset ring-white/20">
          <div className="flex items-center justify-between text-[11px] text-white/90">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#FDE047] drop-shadow-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Smart Assetz Verified
            </span>
            <span className="rounded-md border border-emerald-400/35 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-emerald-200">
              ACTIVE
            </span>
          </div>

          <div className="mt-4 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
              Real Estate · Stays · Mobility
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white tabular-nums drop-shadow-sm">
              {verifiedListingsCount > 0 ? `${verifiedListingsCount} Verified` : '100% Verified'}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2">
            {[
              { label: 'Land', icon: MapPin, accent: 'text-[#FDE047]' },
              { label: 'Hotels', icon: Hotel, accent: 'text-sky-300' },
              { label: 'Homes', icon: Building2, accent: 'text-emerald-300' },
              { label: 'Rides', icon: Car, accent: 'text-amber-200' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/20 bg-black/30 py-2.5 backdrop-blur-md"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                    <Icon className={`h-4 w-4 ${item.accent}`} />
                  </span>
                  <span className="text-[10.5px] font-semibold text-white">{item.label}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between rounded-2xl border border-emerald-400/30 bg-black/35 px-3 py-2.5 text-left backdrop-blur-md">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                Title &amp; KYC Check
              </p>
              <p className="text-xs font-semibold text-white">C of O · Survey · Partner BVN</p>
            </div>
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
          </div>
        </div>
      ),
    },
    {
      kicker: 'SMART COINS REWARDS',
      goldLine: 'Invite friends,',
      whiteLine: 'earn Smart Coins',
      subtitle: `Receive +${referrerCoins.toLocaleString()} Smart Coins for every verified friend you invite. New members unlock +${welcomeCoins.toLocaleString()} welcome coins.`,
      visual: (
        <div className="relative mx-auto w-full max-w-[330px] rounded-[28px] border border-[#F5A800]/45 bg-white/12 p-4 shadow-[0_24px_64px_rgba(0,0,0,0.5)] backdrop-blur-xl ring-1 ring-inset ring-white/20">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5A800]/45 bg-black/35 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
              <Coins className="h-3 w-3" />
              Smart Coins
            </span>
            <span className="text-[10.5px] font-bold text-emerald-300">Instant Balance</span>
          </div>

          <div className="mt-4 text-center">
            <p className="text-[11px] font-medium text-white/85">Per Verified Referral</p>
            <p className="mt-0.5 font-display text-4xl font-extrabold tracking-tight text-white tabular-nums drop-shadow-sm">
              +{referrerCoins.toLocaleString()}
              <span className="ml-1.5 text-base font-bold text-[#FDE047]">COINS</span>
            </p>
            <p className="mt-1 text-[11px] font-medium text-white/85">
              Friend unlocks +{welcomeCoins.toLocaleString()} welcome bonus
            </p>
          </div>

          <div className="mt-4 flex items-center justify-around">
            {[
              { label: 'Wallet', icon: Wallet },
              { label: 'Share', icon: Share2 },
              { label: 'Rewards', icon: Sparkles },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <div key={act.label} className="flex flex-col items-center gap-1.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#1B0633] shadow-lg">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-[11px] font-semibold text-white">{act.label}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-center text-[11px] font-medium text-white backdrop-blur-md">
            {pendingReferralCode ? (
              <span className="font-semibold text-[#FDE047]">
                Invite code {pendingReferralCode} detected &amp; ready!
              </span>
            ) : (
              <span>Airtime, Data &amp; Booking Credits</span>
            )}
          </div>
        </div>
      ),
    },
    {
      kicker: 'ESCROW & SMART RIDE',
      goldLine: 'Book & inspect',
      whiteLine: 'with total peace',
      subtitle:
        'Protected online checkouts, key-handover escrow release, direct owner chat, and chauffeur-guided Smart Ride property tours.',
      visual: (
        <div className="relative mx-auto w-full max-w-[330px] rounded-[28px] border border-white/30 bg-white/12 p-4 shadow-[0_24px_64px_rgba(0,0,0,0.5)] backdrop-blur-xl ring-1 ring-inset ring-white/20">
          <div className="flex items-center justify-between text-[11px] text-white">
            <span className="font-bold text-white">Escrow &amp; Mobility</span>
            <span className="rounded-md border border-emerald-400/35 bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
              PROTECTED
            </span>
          </div>

          <div className="mt-3.5 space-y-2">
            <div className="flex items-center justify-between rounded-2xl border border-white/20 bg-black/35 px-3.5 py-2.5 backdrop-blur-md">
              <div>
                <p className="text-xs font-bold text-white">Key-Handover Escrow</p>
                <p className="text-[11px] text-white/80">Funds held until verified check-in</p>
              </div>
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-white/20 bg-black/35 px-3.5 py-2.5 backdrop-blur-md">
              <div>
                <p className="text-xs font-bold text-white">Smart Ride Executive Fleet</p>
                <p className="text-[11px] text-white/80">Chauffeur pickups for site &amp; hotel tours</p>
              </div>
              <Car className="h-5 w-5 shrink-0 text-[#FDE047]" />
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-white/20 bg-black/35 px-3.5 py-2.5 backdrop-blur-md">
              <div>
                <p className="text-xs font-bold text-white">Multi-Currency Rates</p>
                <p className="text-[11px] text-white/80">Live NGN · USD · GBP · EUR</p>
              </div>
              <Compass className="h-5 w-5 shrink-0 text-sky-300" />
            </div>
          </div>
        </div>
      ),
    },
    {
      kicker: 'NATIONWIDE MARKETPLACE',
      goldLine: 'Live stays,',
      whiteLine: 'land & bookings',
      subtitle:
        'Follow verified property allocations, hotel bookings, hostel check-ins, and Smart Coins rewards across Nigeria.',
      visual: (
        <div className="relative mx-auto w-full max-w-[330px] rounded-[28px] border border-white/30 bg-white/12 p-4 shadow-[0_24px_64px_rgba(0,0,0,0.5)] backdrop-blur-xl ring-1 ring-inset ring-white/20">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FDE047]">
              <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-400" />
              Verified Marketplace Feed
            </span>
            <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
              LIVE
            </span>
          </div>

          <div className="mt-3 space-y-2 text-left">
            {activityFeed.length > 0 ? (
              activityFeed.slice(0, 3).map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-[11px] backdrop-blur-md"
                >
                  <p className="truncate font-semibold text-white">
                    {ev.actorFirstName}{' '}
                    <span className="font-normal text-white/80">{ev.actionLabel}</span>
                  </p>
                  <p className="mt-0.5 truncate text-[10px] font-semibold text-[#FDE047]">
                    {ev.assetTitle} · {ev.city}
                  </p>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-white/20 bg-black/35 p-3.5 text-center backdrop-blur-md">
                <p className="text-xs font-bold text-white">Ready for Bookings &amp; Allocations</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/85">
                  Create your free account now to book verified stays, inspect acres of land, and earn Smart Coins.
                </p>
              </div>
            )}
          </div>
        </div>
      ),
    },
  ];

  const activeSlide = slides[slide];
  const isLast = slide === totalSlides - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Smart Assetz Onboarding Tour"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-[#090214] text-white"
    >
      {/* Full-bleed Video-like Crossfading Photography Reel (Homes, Hotels, Acres of Land, Automotives, Shortlets) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {CINEMATIC_REEL.map((scene, idx) => {
          const isActiveScene = idx === reelIndex;
          const motionClass = idx % 2 === 0 ? 'sa-kenburns' : 'sa-kenburns-alt';
          return (
            <img
              key={scene.id}
              src={scene.src}
              alt={scene.alt}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-in-out ${
                isActiveScene ? `opacity-100 ${motionClass}` : 'opacity-0'
              }`}
            />
          );
        })}
        {/* Light Translucent Scrim so Photography Shines Through Frosted Glass While Text Stays Crisp */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#090214]/65 via-[#090214]/38 to-[#090214]/82" />
      </div>

      {/* Top Frosted-Glass Navigation Row */}
      <div className="relative z-10 mx-auto flex w-full max-w-xl items-center justify-between gap-2 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size="sm" inverted />
        </div>
        <button
          type="button"
          onClick={closeOnboardingTour}
          className="min-h-[40px] rounded-xl border border-white/30 bg-white/12 px-4 py-1.5 text-xs font-bold text-white backdrop-blur-xl transition-colors hover:bg-white/22 shrink-0"
        >
          {isLast ? 'Done' : 'Skip'}
        </button>
      </div>

      {/* Story Progress Bars + Active Visual Category Pill */}
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col gap-2 px-5 pt-1">
        <div className="flex items-center gap-1.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlide(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className="h-1 flex-1 overflow-hidden rounded-full bg-white/25 backdrop-blur-xs"
            >
              <span
                className={`block h-full rounded-full transition-all duration-300 ${
                  idx <= slide ? 'w-full bg-gradient-to-r from-[#F5A800] to-[#FDE047]' : 'w-0'
                }`}
              />
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-[10.5px] font-semibold text-white/90">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-black/30 px-2.5 py-1 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FDE047]" />
            <span>{activeScene.badge}</span>
          </span>
          <span className="text-white/80 drop-shadow-xs">{activeScene.location}</span>
        </div>
      </div>

      {/* Main Transparent Frosted-Glass Content */}
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-between px-5 py-4 sm:py-7 overflow-y-auto">
        <div className="rounded-3xl border border-white/20 bg-black/25 px-5 py-4 text-center backdrop-blur-md shadow-lg">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#FDE047]">
            {activeSlide.kicker}
          </p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold leading-[1.1] tracking-tight drop-shadow-sm">
            <span className="block bg-gradient-to-r from-[#FDE68A] via-[#F5A800] to-[#FEF08A] bg-clip-text text-transparent">
              {activeSlide.goldLine}
            </span>
            <span className="block text-white">{activeSlide.whiteLine}</span>
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-xs sm:text-sm leading-relaxed text-white/90">
            {activeSlide.subtitle}
          </p>
        </div>

        {/* Center Transparent Frosted-Glass Data Card */}
        <div className="my-4 w-full">{activeSlide.visual}</div>

        {/* Footer Controls */}
        <div className="w-full space-y-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {isLast ? (
            <div className="space-y-2.5">
              <div className="grid gap-2.5 sm:grid-cols-2">
                {!user.isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => completeOnboardingTour(true)}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#059669] px-5 py-3 text-sm font-bold text-white shadow-lg transition-all hover:bg-emerald-500"
                  >
                    <span>Sign up with Email</span>
                    <ArrowRight className="h-4 w-4 text-[#FDE047]" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => completeOnboardingTour(false)}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] px-5 py-3 text-sm font-bold text-white shadow-lg transition-all hover:brightness-110"
                  >
                    <span>Continue to Smart Assetz</span>
                    <ArrowRight className="h-4 w-4 text-[#FDE047]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => completeOnboardingTour(false)}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/15 px-5 py-3 text-sm font-bold text-white backdrop-blur-xl transition-colors hover:bg-white/25"
                >
                  Explore Marketplace
                </button>
              </div>
              {!user.isAuthenticated && (
                <p className="text-center text-[11px] font-medium text-white/90 drop-shadow-xs">
                  Instant Email &amp; Password sign-up ready — Google, Apple &amp; Facebook also available.
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSlide((prev) => Math.max(0, prev - 1))}
                disabled={slide === 0}
                className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/30 bg-white/12 text-white backdrop-blur-xl transition-colors hover:bg-white/22 disabled:opacity-35"
                aria-label="Previous slide"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setSlide((prev) => Math.min(totalSlides - 1, prev + 1))}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-white/25 bg-[#3E0A6E]/85 px-5 text-sm font-bold text-white shadow-lg backdrop-blur-xl transition-all hover:bg-[#5B21B6]"
              >
                <span>Continue</span>
                <ChevronRight className="h-4 w-4 text-[#FDE047]" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
