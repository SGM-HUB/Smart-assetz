import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Handshake,
  Mail,
  MessageCircle,
  Send,
  Share,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { useCompanyConfig } from '../config/company';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { APP_ICON_SRC, BrandLogo } from '../components/BrandLogo';
import { PLAY_STORE_SCREENSHOTS, PlayStoreScreenshotItem } from '../data/playStoreShowcase';

const APP_SUBDOMAIN_URL = 'https://app.aysmartinvestmentltd.com';

const AppleLogo: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
  </svg>
);

const PlayStoreMark: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M3.609 1.814L13.792 12 3.61 22.186a1.52 1.52 0 0 1-.61-1.22V3.034c0-.49.233-.93.609-1.22zm11.244 11.244l2.707 2.707-11.27 6.462 8.563-9.169zm3.78-3.78l2.548 1.46c.826.473.826 1.665 0 2.138l-2.548 1.461-2.976-2.53 2.976-2.529zM6.29 1.773l11.27 6.462-2.707 2.707L6.29 1.773z" />
  </svg>
);

const PREVIEW_PORTAL_TARGETS: Record<string, string> = {
  'shot-1': '/',
  'shot-2': '/land',
  'shot-3': '/shortlets',
  'shot-4': '/properties',
  'shot-5': '/onboarding',
};

const PREVIEW_SHORT_TITLES: Record<string, string> = {
  'shot-1': 'Unified Home',
  'shot-2': 'Verification',
  'shot-3': 'Escrow Stays',
  'shot-4': '360° Tours & FX',
  'shot-5': 'Partner Suite',
};

export const RootLandingPage: React.FC = () => {
  const { showToast } = useMarketplace();
  const company = useCompanyConfig();
  const { canInstall, isIOS, promptInstall } = usePWAInstall();

  const [bannerVisible, setBannerVisible] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [storeGuide, setStoreGuide] = useState<'ios' | 'android' | null>(null);
  const [lightboxShot, setLightboxShot] = useState<PlayStoreScreenshotItem | null>(null);

  const optionsCarouselRef = useRef<HTMLDivElement | null>(null);
  const previewsCarouselRef = useRef<HTMLDivElement | null>(null);

  // Sponsorship & Strategic Partnership form state
  const [sponsorName, setSponsorName] = useState('');
  const [sponsorOrg, setSponsorOrg] = useState('');
  const [sponsorEmail, setSponsorEmail] = useState('');
  const [sponsorTier, setSponsorTier] = useState('Real Estate & Estate Sponsorship');
  const [sponsorMessage, setSponsorMessage] = useState('');
  const [sponsorSubmitting, setSponsorSubmitting] = useState(false);
  const [sponsorError, setSponsorError] = useState('');
  const [sponsorSubmitted, setSponsorSubmitted] = useState(false);

  const openWebApp = (subPath = '/') => {
    setDrawerOpen(false);
    const normalized = subPath.startsWith('/') ? subPath : `/${subPath}`;
    window.location.href = `${APP_SUBDOMAIN_URL}${normalized}`;
  };

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, dir: 'prev' | 'next') => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'next' ? 320 : -320, behavior: 'smooth' });
  };

  const scrollToSection = (sectionId: string) => {
    setDrawerOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleInstallTrigger = async (platform: 'ios' | 'android') => {
    if (platform === 'android' && canInstall) {
      await promptInstall();
      return;
    }
    setStoreGuide(platform);
  };

  const handleSponsorshipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSponsorError('');

    const cleanName = sponsorName.trim();
    const cleanEmail = sponsorEmail.trim();
    const cleanMessage = sponsorMessage.trim();

    if (cleanName.length < 2) {
      setSponsorError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setSponsorError('Please enter a valid contact email address.');
      return;
    }
    if (cleanMessage.length < 10) {
      setSponsorError('Please share a brief overview of your sponsorship or partnership interest.');
      return;
    }

    setSponsorSubmitting(true);
    try {
      const resp = await fetch('/api/public/sponsorship', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          organization: sponsorOrg.trim(),
          email: cleanEmail,
          tier: sponsorTier,
          message: cleanMessage,
        }),
      });
      if (!resp.ok) {
        const errPayload = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errPayload.error || 'Could not record inquiry right now.');
      }
      setSponsorSubmitted(true);
      showToast(`Partnership inquiry sent to ${company.supportEmail}.`);
    } catch (err) {
      setSponsorError(
        err instanceof Error
          ? err.message
          : `Unable to send directly right now. Please email ${company.supportEmail}.`
      );
    } finally {
      setSponsorSubmitting(false);
    }
  };

  const whatsappUrl = `https://wa.me/${company.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${company.brandName} Team, I am reaching out from aysmartinvestmentltd.com regarding the Smart Assetz app or partnership opportunities.`
  )}`;

  const socialCircles = [
    { label: 'X', href: 'https://x.com/smartassetz', badge: 'X' },
    { label: 'YouTube', href: 'https://youtube.com/@smartassetz', badge: '▶' },
    { label: 'Instagram', href: 'https://instagram.com/smartassetz', badge: '◎' },
    { label: 'Facebook', href: 'https://facebook.com/smartassetz', badge: 'f' },
    { label: 'Email', href: `mailto:${company.supportEmail}`, badge: '@' },
  ];

  return (
    <div className="min-h-screen bg-white text-[#1D0636] antialiased selection:bg-[#3E0A6E] selection:text-white">
      {/* 1. STICKY HEADER (WhatsApp Top Bar Architecture · Smart Assetz Pastel Lavender) */}
      <header className="sticky top-0 z-50 border-b border-[#3E0A6E]/10 bg-[#EBE2FA]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          {/* Mobile Minimal 2-Line Menu Toggle */}
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#1D0636] transition hover:bg-[#3E0A6E]/10 md:hidden"
          >
            {drawerOpen ? (
              <X className="h-6 w-6 stroke-[1.8]" />
            ) : (
              <span className="flex flex-col gap-1.5" aria-hidden="true">
                <span className="block h-[2px] w-6 rounded-full bg-[#1D0636]" />
                <span className="block h-[2px] w-6 rounded-full bg-[#1D0636]" />
              </span>
            )}
          </button>

          {/* Brand Logo */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setDrawerOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="shrink-0 whitespace-nowrap"
          >
            <BrandLogo size="sm" />
          </a>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Primary website navigation"
            className="hidden items-center gap-7 text-sm font-medium text-[#1D0636] md:flex"
          >
            <button
              type="button"
              onClick={() => scrollToSection('download-options')}
              className="whitespace-nowrap transition hover:text-[#5B21B6]"
            >
              Platforms
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('app-previews')}
              className="whitespace-nowrap transition hover:text-[#5B21B6]"
            >
              App Previews
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sponsorship')}
              className="whitespace-nowrap transition hover:text-[#5B21B6]"
            >
              Sponsorship
            </button>
            <button
              type="button"
              onClick={() => openWebApp('/privacy')}
              className="whitespace-nowrap transition hover:text-[#5B21B6]"
            >
              Privacy
            </button>
          </nav>

          {/* Right Circular Action Icon + Desktop Open Pill */}
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => openWebApp('/')}
              className="hidden whitespace-nowrap rounded-full border border-[#1D0636]/20 bg-white px-4 py-2 text-xs font-semibold text-[#1D0636] transition hover:border-[#3E0A6E] md:inline-flex"
            >
              Open Web App
            </button>
            <button
              type="button"
              onClick={() => void handleInstallTrigger(isIOS ? 'ios' : 'android')}
              aria-label="Download Smart Assetz App"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#1D0636]/30 bg-[#F5A800] text-[#1D0636] shadow-2xs transition hover:brightness-95"
            >
              <Download className="h-4 w-4 stroke-[2.2]" />
            </button>
          </div>
        </div>
      </header>

      {/* FULL-SCREEN MOBILE DRAWER (Exact Match to WhatsApp Slide-Down Drawer) */}
      {drawerOpen && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto bg-white md:hidden">
          <div className="flex min-h-full flex-col justify-between">
            <nav aria-label="Mobile menu" className="divide-y divide-slate-200 px-6 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex w-full items-center justify-between py-5 text-left text-[24px] font-normal tracking-tight text-[#1D0636]"
              >
                <span>Home</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('app-previews')}
                className="flex w-full items-center justify-between py-5 text-left text-[24px] font-normal tracking-tight text-[#1D0636]"
              >
                <span>Features</span>
                <ArrowRight className="h-5 w-5 text-[#5B21B6]" />
              </button>
              <button
                type="button"
                onClick={() => openWebApp('/privacy')}
                className="flex w-full items-center justify-between py-5 text-left text-[24px] font-normal tracking-tight text-[#1D0636]"
              >
                <span>Privacy</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('download-options')}
                className="flex w-full items-center justify-between py-5 text-left text-[24px] font-normal tracking-tight text-[#1D0636]"
              >
                <span>Apps</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('sponsorship')}
                className="flex w-full items-center justify-between py-5 text-left text-[24px] font-normal tracking-tight text-[#1D0636]"
              >
                <span>Sponsorship &amp; Partners</span>
                <ArrowUpRight className="h-5 w-5 text-[#5B21B6]" />
              </button>
              <a
                href={`mailto:${company.supportEmail}`}
                className="flex w-full items-center justify-between py-5 text-left text-[24px] font-normal tracking-tight text-[#1D0636]"
              >
                <span>Contact Us</span>
                <ArrowUpRight className="h-5 w-5 text-[#5B21B6]" />
              </a>
              <button
                type="button"
                onClick={() => openWebApp('/onboarding')}
                className="flex w-full items-center justify-between py-5 text-left text-[24px] font-normal tracking-tight text-[#1D0636]"
              >
                <span>For Landlords &amp; Hosts</span>
                <ArrowUpRight className="h-5 w-5 text-[#5B21B6]" />
              </button>
            </nav>

            <div className="mt-8 bg-[#0E051A] px-6 py-8 text-center text-white">
              <button
                type="button"
                onClick={() => void handleInstallTrigger(isIOS ? 'ios' : 'android')}
                className="inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-full bg-[#F5A800] px-6 py-3.5 text-sm font-semibold text-[#1D0636]"
              >
                <span>Download</span>
                <Download className="h-4 w-4" />
              </button>

              <div className="my-7 border-t border-white/15 pt-7">
                <div className="flex items-center justify-center gap-3.5">
                  {socialCircles.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      target={item.href.startsWith('http') ? '_blank' : undefined}
                      rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                      aria-label={item.label}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/30 text-sm font-semibold text-white transition hover:border-[#F5A800] hover:text-[#F5A800]"
                    >
                      {item.badge}
                    </a>
                  ))}
                </div>
              </div>

              <div className="mx-auto inline-flex items-center gap-3 rounded-full border border-white/35 px-7 py-2.5 text-sm font-medium text-white">
                <span>English (Nigeria)</span>
                <ChevronDown className="h-4 w-4" />
              </div>

              <div className="mt-6 space-y-1 text-xs text-white/65">
                <div>
                  <button
                    type="button"
                    onClick={() => openWebApp('/terms')}
                    className="underline hover:text-white"
                  >
                    Terms &amp; Privacy Policy
                  </button>
                </div>
                <div>2026 © {company.legalEntityName}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. SLIM APP INSTALL BANNER (Matches Screenshot 1 Band Right Below Header) */}
      {bannerVisible && (
        <div className="border-b border-slate-200/80 bg-white px-4 py-2.5 sm:px-8">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setBannerVisible(false)}
                aria-label="Dismiss app banner"
                className="shrink-0 p-1 text-slate-500 transition hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
              <img
                src={APP_ICON_SRC}
                alt="Smart Assetz App Icon"
                className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-xs"
              />
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold text-[#1D0636]">
                  Smart Assetz
                </div>
                <div className="truncate text-xs text-slate-600">
                  Verified Homes · Land · Stays
                </div>
                <div className="truncate text-[11px] text-slate-500">
                  Get - On Google Play &amp; Web
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openWebApp('/')}
              className="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5B21B6] transition hover:bg-[#EBE2FA]/60"
            >
              View
            </button>
          </div>
        </div>
      )}

      {/* 3. HERO BAND (Pastel Lavender Surface + Crisp Single White Download Card) */}
      <section id="top" className="bg-[#EBE2FA] px-5 pb-16 pt-12 sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h1 className="text-[40px] font-normal leading-[1.08] tracking-[-0.025em] text-[#1D0636] sm:text-[56px]">
              Download Smart Assetz
            </h1>
            <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-[#2F164D] sm:text-[18px]">
              Browse verified land allocations, homes, campus hostels, shortlets, and hotels seamlessly across your devices.
            </p>
            <p className="mt-4 text-[13px] leading-relaxed text-[#432467]">
              By installing Smart Assetz, you agree to our{' '}
              <button
                type="button"
                onClick={() => openWebApp('/terms')}
                className="underline hover:text-[#1D0636]"
              >
                Terms
              </button>{' '}
              &amp;{' '}
              <button
                type="button"
                onClick={() => openWebApp('/privacy')}
                className="underline hover:text-[#1D0636]"
              >
                Privacy Policy
              </button>
              .
            </p>

            {/* Primary Download Card — Matches WhatsApp Reference Card Proportions */}
            <div className="mt-8 max-w-[360px] rounded-[24px] bg-white p-7 shadow-2xs">
              <div className="text-sm font-normal text-[#432467]">Mobile &amp; Web</div>
              <div className="mt-1 text-[30px] font-normal tracking-tight text-[#1D0636]">
                {isIOS ? 'iOS & Web' : 'Android & Web'}
              </div>
              <p className="mt-5 text-xs leading-relaxed text-slate-600">
                Minimum Requirements: Android 8.0 or iOS 15.1 and newer
              </p>

              <div className="mt-5 flex flex-col items-start gap-3.5">
                <button
                  type="button"
                  onClick={() => void handleInstallTrigger(isIOS ? 'ios' : 'android')}
                  className="inline-flex h-12 items-center gap-3 rounded-xl bg-[#110420] px-5 text-left text-white transition hover:bg-[#2A0A52]"
                >
                  {isIOS ? (
                    <AppleLogo className="h-6 w-6 shrink-0" />
                  ) : (
                    <PlayStoreMark className="h-5 w-5 shrink-0 text-[#F5A800]" />
                  )}
                  <span className="leading-tight">
                    <span className="block text-[10px] font-normal text-white/75">
                      {isIOS ? 'Install or open on' : canInstall ? 'Install app via' : 'GET IT ON'}
                    </span>
                    <span className="block text-base font-semibold tracking-tight">
                      {isIOS ? 'iPhone & Safari' : 'Google Play'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openWebApp('/')}
                  className="inline-flex items-center gap-1.5 border-b-2 border-[#5B21B6] pb-0.5 text-sm font-medium text-[#1D0636] transition hover:text-[#5B21B6]"
                >
                  <span>Open Web App</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Desktop Subtle Live App Preview Frame (Hidden on Mobile to Keep WhatsApp Exactness) */}
          <div className="hidden justify-center lg:col-span-5 lg:flex">
            <div className="w-[265px] overflow-hidden rounded-[34px] border-[8px] border-[#1D0636] bg-[#16042B] shadow-2xl">
              <img
                src={PLAY_STORE_SCREENSHOTS[0].url}
                alt="Smart Assetz mobile home preview"
                className="aspect-[9/16] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. OTHER DOWNLOAD OPTIONS (Warm Ivory Cream Carousel + Circular Arrow Controls) */}
      <section id="download-options" className="bg-[#FAF5EB] px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-[32px] font-normal leading-[1.15] tracking-[-0.02em] text-[#1D0636] sm:text-[42px]">
            Other download options
          </h2>
          <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-[#3A274F]">
            Explore verified properties, inspect locations, and manage bookings across your devices.
          </p>

          <div
            ref={optionsCarouselRef}
            className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {/* Card 1: Tablet / iPhone & iPadOS */}
            <article className="flex w-[290px] shrink-0 snap-start flex-col justify-between rounded-[24px] bg-white p-7 sm:w-[310px]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-[#432467]">Tablet</span>
                  <span className="rounded-md bg-[#EBE2FA] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#3E0A6E]">
                    NEW
                  </span>
                </div>
                <h3 className="mt-1 text-[28px] font-normal tracking-tight text-[#1D0636]">
                  iPhone &amp; iPadOS
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  All the features you rely on: map audits, 360° room tours, Smart Ride bookings, and live escrow updates on iOS.
                </p>
              </div>
              <div className="mt-6">
                <p className="text-xs text-slate-500">Minimum Requirements: iOS 15.1 or newer</p>
                <button
                  type="button"
                  onClick={() => void handleInstallTrigger('ios')}
                  className="mt-4 inline-flex h-12 items-center gap-2.5 rounded-xl bg-[#110420] px-4 text-left text-white transition hover:bg-[#2A0A52]"
                >
                  <AppleLogo className="h-5 w-5 shrink-0" />
                  <span className="leading-tight">
                    <span className="block text-[9px] text-white/75">Install on</span>
                    <span className="block text-sm font-semibold">iPhone &amp; iPad</span>
                  </span>
                </button>
              </div>
            </article>

            {/* Card 2: Android Mobile & Tablet */}
            <article className="flex w-[290px] shrink-0 snap-start flex-col justify-between rounded-[24px] bg-white p-7 sm:w-[310px]">
              <div>
                <span className="text-sm text-[#432467]">Mobile/Tablet</span>
                <h3 className="mt-1 text-[28px] font-normal tracking-tight text-[#1D0636]">
                  Android
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  Get instant alerts, verified listings, direct owner chat, and fast checkout with our Android experience.
                </p>
              </div>
              <div className="mt-6">
                <p className="text-xs text-slate-500">Minimum Requirements: Android OS 8.0 or above</p>
                <button
                  type="button"
                  onClick={() => void handleInstallTrigger('android')}
                  className="mt-4 inline-flex h-12 items-center gap-2.5 rounded-xl bg-[#110420] px-4 text-left text-white transition hover:bg-[#2A0A52]"
                >
                  <PlayStoreMark className="h-5 w-5 shrink-0 text-[#F5A800]" />
                  <span className="leading-tight">
                    <span className="block text-[9px] text-white/75">GET IT ON</span>
                    <span className="block text-sm font-semibold">Google Play</span>
                  </span>
                </button>
              </div>
            </article>

            {/* Card 3: Desktop / Browser Web App */}
            <article className="flex w-[290px] shrink-0 snap-start flex-col justify-between rounded-[24px] bg-white p-7 sm:w-[310px]">
              <div>
                <span className="text-sm text-[#432467]">Desktop</span>
                <h3 className="mt-1 text-[28px] font-normal tracking-tight text-[#1D0636]">
                  Web App
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  Search verified real estate, compare NGN, USD, GBP, and EUR pricing, and book stays from any modern browser.
                </p>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => openWebApp('/')}
                  className="inline-flex items-center gap-2 border-b-2 border-[#5B21B6] pb-1 text-base font-medium text-[#1D0636] transition hover:text-[#5B21B6]"
                >
                  <span>Open Web App</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </article>

            {/* Card 4: Partner Desk */}
            <article className="flex w-[290px] shrink-0 snap-start flex-col justify-between rounded-[24px] bg-white p-7 sm:w-[310px]">
              <div>
                <span className="text-sm text-[#432467]">Landlords &amp; Hosts</span>
                <h3 className="mt-1 text-[28px] font-normal tracking-tight text-[#1D0636]">
                  Partner Desk
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  Publish land estates, homes, student hostels, shortlets, and hotel suites directly to verified buyers and guests.
                </p>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => openWebApp('/onboarding')}
                  className="inline-flex items-center gap-2 border-b-2 border-[#5B21B6] pb-1 text-base font-medium text-[#1D0636] transition hover:text-[#5B21B6]"
                >
                  <span>Partner Onboarding</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          </div>

          <div className="mt-7 flex items-center gap-3">
            <button
              type="button"
              onClick={() => scrollRow(optionsCarouselRef, 'prev')}
              aria-label="Scroll download options left"
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#1D0636]/25 text-[#1D0636] transition hover:border-[#3E0A6E] hover:bg-white"
            >
              <ChevronLeft className="h-5 w-5 stroke-[1.6]" />
            </button>
            <button
              type="button"
              onClick={() => scrollRow(optionsCarouselRef, 'next')}
              aria-label="Scroll download options right"
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#1D0636]/70 text-[#1D0636] transition hover:bg-white"
            >
              <ChevronRight className="h-5 w-5 stroke-[1.6]" />
            </button>
          </div>
        </div>
      </section>

      {/* 5. INSIDE SMART ASSETZ / PLAY STORE SCREENSHOTS SHOWCASE (Pure Crisp White Band) */}
      <section id="app-previews" className="bg-white px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-[32px] font-normal leading-[1.15] tracking-[-0.02em] text-[#1D0636] sm:text-[42px]">
            Already on Smart Assetz?
          </h2>
          <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-[#3A274F]">
            Explore our Google Play Store screens and see what you can do on Smart Assetz.
          </p>

          <div
            ref={previewsCarouselRef}
            className="mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {PLAY_STORE_SCREENSHOTS.map((shot) => {
              const shortHeading = PREVIEW_SHORT_TITLES[shot.id] || shot.shortLabel;
              return (
                <article
                  key={shot.id}
                  className="w-[235px] shrink-0 snap-start sm:w-[255px]"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxShot(shot)}
                    className="group block w-full overflow-hidden rounded-[22px] border border-purple-100 bg-[#F4EFFB] text-left shadow-2xs transition hover:shadow-md"
                  >
                    <img
                      src={shot.url}
                      alt={shot.title}
                      loading="lazy"
                      className="aspect-[9/16] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                    />
                  </button>
                  <h3 className="mt-4 text-[24px] font-normal tracking-tight text-[#1D0636]">
                    {shortHeading}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 line-clamp-2">
                    {shot.caption}
                  </p>
                  <button
                    type="button"
                    onClick={() => openWebApp(PREVIEW_PORTAL_TARGETS[shot.id] || '/')}
                    className="mt-3 inline-flex items-center gap-1.5 border-b-2 border-[#5B21B6] pb-0.5 text-sm font-medium text-[#1D0636] transition hover:text-[#5B21B6]"
                  >
                    <span>Learn more</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </article>
              );
            })}
          </div>

          <div className="mt-7 flex items-center gap-3">
            <button
              type="button"
              onClick={() => scrollRow(previewsCarouselRef, 'prev')}
              aria-label="Scroll app previews left"
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#1D0636]/25 text-[#1D0636] transition hover:border-[#3E0A6E] hover:bg-[#FAF5EB]"
            >
              <ChevronLeft className="h-5 w-5 stroke-[1.6]" />
            </button>
            <button
              type="button"
              onClick={() => scrollRow(previewsCarouselRef, 'next')}
              aria-label="Scroll app previews right"
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#1D0636]/70 text-[#1D0636] transition hover:bg-[#FAF5EB]"
            >
              <ChevronRight className="h-5 w-5 stroke-[1.6]" />
            </button>
          </div>
        </div>
      </section>

      {/* 6. OPEN FOR SPONSORSHIP & STRATEGIC PARTNERSHIPS (Warm Cream Band) */}
      <section id="sponsorship" className="bg-[#FAF5EB] px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <h2 className="text-[32px] font-normal leading-[1.15] tracking-[-0.02em] text-[#1D0636] sm:text-[42px]">
              Sponsorship &amp; Partnerships
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-[#3A274F]">
              {company.legalEntityName} welcomes institutional sponsors, real estate developers, campus hostel owners, hospitality brands, and regional partners across Nigeria and Africa.
            </p>

            <div className="mt-7 space-y-4">
              <div className="flex items-start gap-3">
                <Building2 className="mt-1 h-5 w-5 shrink-0 text-[#5B21B6]" />
                <div>
                  <div className="text-sm font-semibold text-[#1D0636]">
                    Estate &amp; Property Developers
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Launch verified estates and apartments with diaspora NGN, USD, GBP, and EUR reach.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Handshake className="mt-1 h-5 w-5 shrink-0 text-[#5B21B6]" />
                <div>
                  <div className="text-sm font-semibold text-[#1D0636]">
                    Corporate &amp; Institutional Sponsors
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Co-brand campus housing initiatives, mobility dispatch, and verified shelter programs.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-[#5B21B6]" />
                <div>
                  <div className="text-sm font-semibold text-[#1D0636]">Direct Corporate Desk</div>
                  <a
                    href={`mailto:${company.supportEmail}`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B21B6] underline hover:text-[#3E0A6E]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>{company.supportEmail}</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#3E0A6E] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#5B21B6]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp Partnership Desk</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-[24px] bg-white p-6 shadow-2xs sm:p-8">
              {sponsorSubmitted ? (
                <div className="py-8 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EBE2FA] text-[#3E0A6E]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-2xl font-normal tracking-tight text-[#1D0636]">
                    Inquiry received
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
                    Thank you, <strong>{sponsorName}</strong>. Our partnerships desk at{' '}
                    <a href={`mailto:${company.supportEmail}`} className="font-medium text-[#5B21B6] underline">
                      {company.supportEmail}
                    </a>{' '}
                    will respond shortly.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <a
                      href={`mailto:${company.supportEmail}?subject=${encodeURIComponent(
                        `Partnership Inquiry (${sponsorTier}) — ${sponsorOrg || sponsorName}`
                      )}&body=${encodeURIComponent(
                        `Name: ${sponsorName}\nOrganization: ${sponsorOrg || 'Independent'}\nEmail: ${sponsorEmail}\nCategory: ${sponsorTier}\n\n${sponsorMessage}`
                      )}`}
                      className="inline-flex items-center gap-2 rounded-full bg-[#3E0A6E] px-5 py-2.5 text-xs font-semibold text-white"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Send Copy via Email App</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setSponsorSubmitted(false);
                        setSponsorMessage('');
                      }}
                      className="rounded-full border border-slate-200 px-5 py-2.5 text-xs font-semibold text-[#1D0636]"
                    >
                      Send another message
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => void handleSponsorshipSubmit(e)} className="space-y-4">
                  <div>
                    <h3 className="text-xl font-normal tracking-tight text-[#1D0636]">
                      Connect with {company.legalEntityName}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Messages route directly to {company.supportEmail}
                    </p>
                  </div>

                  {sponsorError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                      {sponsorError}
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="sponsor-name" className="mb-1.5 block text-xs font-medium text-slate-700">
                        Full Name
                      </label>
                      <input
                        id="sponsor-name"
                        type="text"
                        required
                        value={sponsorName}
                        onChange={(e) => setSponsorName(e.target.value)}
                        placeholder="e.g. Adebayo Ogunleye"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#1D0636] outline-none transition focus:border-[#5B21B6]"
                      />
                    </div>
                    <div>
                      <label htmlFor="sponsor-org" className="mb-1.5 block text-xs font-medium text-slate-700">
                        Organization / Brand
                      </label>
                      <input
                        id="sponsor-org"
                        type="text"
                        value={sponsorOrg}
                        onChange={(e) => setSponsorOrg(e.target.value)}
                        placeholder="Company or Institution"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#1D0636] outline-none transition focus:border-[#5B21B6]"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="sponsor-email" className="mb-1.5 block text-xs font-medium text-slate-700">
                        Work Email
                      </label>
                      <input
                        id="sponsor-email"
                        type="email"
                        required
                        value={sponsorEmail}
                        onChange={(e) => setSponsorEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#1D0636] outline-none transition focus:border-[#5B21B6]"
                      />
                    </div>
                    <div>
                      <label htmlFor="sponsor-tier" className="mb-1.5 block text-xs font-medium text-slate-700">
                        Partnership Track
                      </label>
                      <select
                        id="sponsor-tier"
                        value={sponsorTier}
                        onChange={(e) => setSponsorTier(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#1D0636] outline-none transition focus:border-[#5B21B6]"
                      >
                        <option>Real Estate &amp; Estate Sponsorship</option>
                        <option>Hospitality &amp; Hotel Alliance</option>
                        <option>Student Housing &amp; Campus Partner</option>
                        <option>Corporate Brand Sponsorship</option>
                        <option>Logistics &amp; Mobility Partner</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="sponsor-message" className="mb-1.5 block text-xs font-medium text-slate-700">
                      Proposal Summary
                    </label>
                    <textarea
                      id="sponsor-message"
                      rows={3}
                      required
                      value={sponsorMessage}
                      onChange={(e) => setSponsorMessage(e.target.value)}
                      placeholder="Tell us about your estate, hospitality brand, or sponsorship goals..."
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#1D0636] outline-none transition focus:border-[#5B21B6]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sponsorSubmitting}
                    className="inline-flex items-center gap-2 rounded-full bg-[#3E0A6E] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#5B21B6] disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    <span>{sponsorSubmitting ? 'Sending...' : 'Send Partnership Inquiry'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 7. DARK PLUM FOOTER (Exact Mirror of WhatsApp Footer Layout & Hierarchy) */}
      <footer className="bg-[#0E051A] text-white">
        {/* Centered Top Pill CTA */}
        <div className="px-6 py-9 text-center">
          <button
            type="button"
            onClick={() => openWebApp('/')}
            className="inline-flex items-center gap-2.5 rounded-full bg-[#F5A800] px-12 py-3.5 text-sm font-semibold text-[#1D0636] transition hover:brightness-95"
          >
            <span>Open App</span>
            <Download className="h-4 w-4" />
          </button>
        </div>

        {/* Social Circle Row */}
        <div className="border-t border-white/15 px-6 py-8">
          <div className="mx-auto flex max-w-6xl items-center justify-center gap-3.5">
            {socialCircles.map((item) => (
              <a
                key={item.label}
                href={item.href}
                target={item.href.startsWith('http') ? '_blank' : undefined}
                rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                aria-label={item.label}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/30 text-sm font-semibold text-white transition hover:border-[#F5A800] hover:text-[#F5A800]"
              >
                {item.badge}
              </a>
            ))}
          </div>
        </div>

        {/* Directory Columns (2x2 on Mobile, 4 Columns on Desktop) */}
        <div className="border-t border-white/15 px-6 py-12 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10">
              <BrandLogo size="md" inverted />
            </div>

            <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-4">
              <div>
                <div className="text-xs text-white/55">What we do</div>
                <ul className="mt-4 space-y-3.5 text-base text-white/95">
                  <li>
                    <button type="button" onClick={() => openWebApp('/land')} className="hover:text-[#F5A800]">
                      Verified Land
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => openWebApp('/properties')} className="hover:text-[#F5A800]">
                      Homes &amp; Rentals
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => openWebApp('/hostels')} className="hover:text-[#F5A800]">
                      Campus Hostels
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => openWebApp('/shortlets')} className="hover:text-[#F5A800]">
                      Shortlets &amp; Hotels
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <div className="text-xs text-white/55">Who we are</div>
                <ul className="mt-4 space-y-3.5 text-base text-white/95">
                  <li>
                    <button type="button" onClick={() => openWebApp('/about')} className="hover:text-[#F5A800]">
                      About us
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToSection('sponsorship')} className="hover:text-[#F5A800]">
                      Sponsorship
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => openWebApp('/onboarding')} className="hover:text-[#F5A800]">
                      For Partners
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => openWebApp('/privacy')} className="hover:text-[#F5A800]">
                      Privacy
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <div className="text-xs text-white/55">Use Smart Assetz</div>
                <ul className="mt-4 space-y-3.5 text-base text-white/95">
                  <li>
                    <button type="button" onClick={() => void handleInstallTrigger('android')} className="hover:text-[#F5A800]">
                      Android
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => void handleInstallTrigger('ios')} className="hover:text-[#F5A800]">
                      iPhone &amp; iPad
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToSection('app-previews')} className="hover:text-[#F5A800]">
                      App Previews
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => openWebApp('/')} className="hover:text-[#F5A800]">
                      Smart Assetz Web
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <div className="text-xs text-white/55">Need help?</div>
                <ul className="mt-4 space-y-3.5 text-base text-white/95">
                  <li>
                    <a href={`mailto:${company.supportEmail}`} className="hover:text-[#F5A800]">
                      Contact Us
                    </a>
                  </li>
                  <li>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#F5A800]"
                    >
                      WhatsApp Concierge
                    </a>
                  </li>
                  <li>
                    <button type="button" onClick={() => openWebApp('/terms')} className="hover:text-[#F5A800]">
                      Terms of Service
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => openWebApp('/delete-account')} className="hover:text-[#F5A800]">
                      Data Deletion
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Language Bar */}
        <div className="border-t border-white/15 px-6 py-7 sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="space-y-1 text-xs text-white/75">
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => openWebApp('/terms')} className="hover:text-white">
                  Terms &amp; Privacy Policy
                </button>
                <span>·</span>
                <a href={`mailto:${company.supportEmail}`} className="hover:text-white">
                  {company.supportEmail}
                </a>
              </div>
              <div>
                2026 © {company.legalEntityName} · {company.cacRcNumber}
              </div>
            </div>

            <div className="inline-flex items-center gap-3 rounded-full border border-white/30 px-5 py-2 text-xs font-medium text-white">
              <span>English (Nigeria)</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </div>
          </div>
        </div>
      </footer>

      {/* INSTALL GUIDE MODAL (iOS / Android) */}
      {storeGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-[#1D0636] shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={APP_ICON_SRC}
                  alt="Smart Assetz App Icon"
                  className="h-12 w-12 rounded-2xl object-cover"
                />
                <div>
                  <h3 className="text-lg font-semibold text-[#1D0636]">
                    {storeGuide === 'ios' ? 'Get Smart Assetz on iOS' : 'Get Smart Assetz on Android'}
                  </h3>
                  <p className="text-xs text-slate-500">Full-screen app experience</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStoreGuide(null)}
                aria-label="Close install guide"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {storeGuide === 'ios' ? (
              <ol className="mt-5 space-y-2.5 rounded-2xl bg-[#F7F3FC] p-4 text-xs leading-relaxed text-slate-700">
                <li>1. Open the web app below inside <strong>Safari</strong> on your iPhone or iPad.</li>
                <li className="flex items-center gap-1.5">
                  <span>2. Tap the Safari</span>
                  <Share className="h-3.5 w-3.5 text-[#5B21B6]" />
                  <span><strong>Share</strong> icon and choose <strong>Add to Home Screen</strong>.</span>
                </li>
                <li>3. Open <strong>Smart Assetz</strong> right from your Home Screen in full-screen app mode.</li>
              </ol>
            ) : (
              <div className="mt-5 space-y-2.5 rounded-2xl bg-[#F7F3FC] p-4 text-xs leading-relaxed text-slate-700">
                <p>
                  Open Smart Assetz on your Android phone in Chrome and tap <strong>Install App</strong> from your browser menu to add Smart Assetz directly to your home screen, or use the live Web App right away.
                </p>
              </div>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setStoreGuide(null)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => openWebApp('/')}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#3E0A6E] px-5 py-2 text-xs font-semibold text-white"
              >
                <span>Open Smart Assetz</span>
                <Sparkles className="h-3.5 w-3.5 text-[#F5A800]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PLAY STORE PREVIEW LIGHTBOX MODAL */}
      {lightboxShot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setLightboxShot(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-5 text-[#1D0636] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[#1D0636]">
                {PREVIEW_SHORT_TITLES[lightboxShot.id] || lightboxShot.shortLabel}
              </h3>
              <button
                type="button"
                onClick={() => setLightboxShot(null)}
                aria-label="Close preview"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={lightboxShot.url}
              alt={lightboxShot.title}
              className="mx-auto aspect-[9/16] max-h-[65vh] rounded-2xl border border-slate-200 object-cover"
            />
            <p className="mt-3 text-xs leading-relaxed text-slate-600">{lightboxShot.caption}</p>
            <button
              type="button"
              onClick={() => openWebApp(PREVIEW_PORTAL_TARGETS[lightboxShot.id] || '/')}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#3E0A6E] py-2.5 text-xs font-semibold text-white"
            >
              <span>Explore in Smart Assetz</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
