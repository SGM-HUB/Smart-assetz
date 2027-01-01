import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Globe,
  Image as ImageIcon,
  Layers,
  Mail,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { BRAND_ASSET_URLS } from '../components/BrandLogo';
import { useCompanyConfig } from '../config/company';
import {
  PLAY_STORE_FEATURE_GRAPHIC_URL,
  PLAY_STORE_ICON_URL,
  PLAY_STORE_SCREENSHOTS,
} from '../data/playStoreShowcase';

interface ExportableBrandItem {
  id: string;
  title: string;
  subtitle: string;
  assetUrl: string;
  dimensionsLabel: string;
  darkPreview?: boolean;
  fileName: string;
  badge: string;
}

const SEPARATED_BRAND_ASSETS: ExportableBrandItem[] = [
  {
    id: 'app-icon-square',
    title: 'Original App Icon (Square Royal Purple)',
    subtitle: 'Exact AY-SMART White & Gold Emblem centered on Royal Purple — App Launcher, Play Store & Social Avatars',
    assetUrl: BRAND_ASSET_URLS.iconSquare,
    dimensionsLabel: '1024×1024 PNG',
    fileName: 'ay-smart-app-icon-square-1024x1024.png',
    badge: 'Icon Only',
  },
  {
    id: 'app-icon-circle',
    title: 'Original Circular Badge Icon (Page 7)',
    subtitle: 'Exact circular purple emblem extracted from PDF Page 7 — Instagram, TikTok, X, WhatsApp Business & Telegram DP',
    assetUrl: BRAND_ASSET_URLS.iconCircle,
    dimensionsLabel: '1024×1024 Transparent PNG',
    fileName: 'ay-smart-circular-social-avatar-1024x1024.png',
    badge: 'Social DP',
  },
  {
    id: 'official-square-badge',
    title: 'Official Rounded-Square Card Badge (Page 4)',
    subtitle: 'Exact AY-SMART INVESTMENT LIMITED purple badge extracted directly from PDF Page 4 — Stamps, IDs & Covers',
    assetUrl: BRAND_ASSET_URLS.officialSquareBadge,
    dimensionsLabel: '1024×1024 Transparent PNG',
    fileName: 'ay-smart-official-square-badge-1024x1024.png',
    badge: 'Official Badge',
  },
  {
    id: 'icon-maskable',
    title: 'Android Adaptive / Maskable Icon (Safe Zone)',
    subtitle: 'Exact emblem scaled to Android adaptive 72% safe zone — Google Play Store & Android Home Screen',
    assetUrl: BRAND_ASSET_URLS.iconMaskable,
    dimensionsLabel: '1024×1024 PNG',
    fileName: 'ay-smart-android-maskable-icon-1024x1024.png',
    badge: 'Android Adaptive',
  },
  {
    id: 'emblem-dark-bg',
    title: 'Transparent Emblem Only (White & Gold · Dark BG)',
    subtitle: 'Exact isolated A + Roof + Car emblem extracted from PDF Page 8 — Dark banners, Reels, Watermarks & Merch',
    assetUrl: BRAND_ASSET_URLS.emblemDarkBg,
    dimensionsLabel: '1024×1024 Transparent PNG',
    darkPreview: true,
    fileName: 'ay-smart-emblem-white-gold-transparent.png',
    badge: 'Emblem (Dark BG)',
  },
  {
    id: 'emblem-light-bg',
    title: 'Transparent Emblem Only (Purple & Gold · Light BG)',
    subtitle: 'Exact isolated purple & gold emblem extracted from PDF Page 7 — Invoices, Letterheads, Flyers & Docs',
    assetUrl: BRAND_ASSET_URLS.emblemLightBg,
    dimensionsLabel: '1024×1024 Transparent PNG',
    fileName: 'ay-smart-emblem-purple-gold-transparent.png',
    badge: 'Emblem (Light BG)',
  },
  {
    id: 'wordmark-dark',
    title: 'Original AY SMART Wordmark Text (Light BG)',
    subtitle: 'Exact custom AY SMART typeface with mini car inside the A (PDF Page 8) — Clean transparent PNG',
    assetUrl: BRAND_ASSET_URLS.wordmarkDark,
    dimensionsLabel: '1600×275 Transparent PNG',
    fileName: 'ay-smart-wordmark-dark-transparent.png',
    badge: 'Logo Text',
  },
  {
    id: 'wordmark-light',
    title: 'Original AY SMART Wordmark Text (Dark BG)',
    subtitle: 'Exact custom AY SMART typeface adapted in crisp white & gold for purple headers, dark banners & videos',
    assetUrl: BRAND_ASSET_URLS.wordmarkLight,
    dimensionsLabel: '1600×275 Transparent PNG',
    darkPreview: true,
    fileName: 'ay-smart-wordmark-light-transparent.png',
    badge: 'Logo Text (Dark)',
  },
  {
    id: 'wordmark-investment',
    title: 'Original AY SMART INVESTMENT Wordmark + Line (Page 1)',
    subtitle: 'Exact wordmark with horizontal signature underline & INVESTMENT label extracted from PDF Page 1',
    assetUrl: BRAND_ASSET_URLS.wordmarkInvestmentDark,
    dimensionsLabel: '1722×317 Transparent PNG',
    fileName: 'ay-smart-investment-wordmark-transparent.png',
    badge: 'Signature Text',
  },
  {
    id: 'full-arch-logo',
    title: 'Original Primary Full Arch Logo (Page 1)',
    subtitle: 'Exact primary arched emblem + AY SMART INVESTMENT complete lockup extracted from PDF Page 1',
    assetUrl: BRAND_ASSET_URLS.fullArchLogo,
    dimensionsLabel: '1400×1173 Transparent PNG',
    fileName: 'ay-smart-primary-arch-logo-transparent.png',
    badge: 'Full Logo',
  },
  {
    id: 'horizontal-lockup',
    title: 'Original Horizontal Corporate Lockup (Page 6)',
    subtitle: 'Exact emblem + AYSMART INVESTMENT LIMITED horizontal lockup extracted from PDF Page 6 — Email Signatures & Headers',
    assetUrl: BRAND_ASSET_URLS.horizontalLockup,
    dimensionsLabel: '1140×352 Transparent PNG',
    fileName: 'ay-smart-horizontal-lockup-transparent.png',
    badge: 'Horizontal Lockup',
  },
];


function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

async function exportSocialBannerPng(): Promise<void> {
  const width = 1500;
  const height = 500;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#1D0636');
  grad.addColorStop(0.55, '#3E0A6E');
  grad.addColorStop(1, '#581C87');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Warm golden accent glow
  const radial = ctx.createRadialGradient(1220, 140, 20, 1220, 140, 420);
  radial.addColorStop(0, 'rgba(245,168,0,0.28)');
  radial.addColorStop(1, 'rgba(245,168,0,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  // Subtle gold bottom accent stripe
  ctx.fillStyle = '#F5A800';
  ctx.fillRect(0, height - 10, width, 10);

  const [emblemImg, wordmarkImg] = await Promise.all([
    loadImage(BRAND_ASSET_URLS.emblemDarkBg),
    loadImage(BRAND_ASSET_URLS.wordmarkLight),
  ]);

  // Draw exact original emblem on left
  ctx.drawImage(emblemImg, 84, 78, 320, 320);

  // Draw exact original AY SMART wordmark on right
  const wmW = 680;
  const wmH = (wordmarkImg.height / wordmarkImg.width) * wmW;
  ctx.drawImage(wordmarkImg, 444, 132, wmW, wmH);

  // SMART ASSETZ subtitle + domain
  ctx.fillStyle = '#F5A800';
  ctx.font = '800 32px Montserrat, Inter, system-ui, sans-serif';
  ctx.fillText('SMART ASSETZ  ·  DRIVING DREAMS, BUILDING FUTURES', 446, 294);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.fillText(
    'Verified Land · Homes · Student Hostels · Serviced Shortlets · Hotels across Nigeria',
    446,
    346
  );

  ctx.fillStyle = '#E9D5FF';
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.fillText('AY SMART INVESTMENT LTD  ·  app.aysmartinvestmentltd.com', 446, 396);

  await new Promise<void>((resolve) => {
    canvas.toBlob((pngBlob) => {
      if (!pngBlob) {
        resolve();
        return;
      }
      const dlUrl = URL.createObjectURL(pngBlob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = 'ay-smart-social-cover-1500x500.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);
      resolve();
    }, 'image/png');
  });
}

export const BrandKitAndPlayStorePage: React.FC = () => {
  const { navigate, showToast, user } = useMarketplace();
  const company = useCompanyConfig();
  const isAdmin = user.role === 'ADMIN';
  const [activeTab, setActiveTab] = useState<'brand' | 'playstore' | 'domain'>('brand');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const playShortDescription =
    'Verified Nigerian land, homes, hostels, shortlets & hotels with escrow safety.';
  const playFullDescription = `SMART ASSETZ by AY SMART INVESTMENT LTD is Nigeria's verified real estate and hospitality marketplace—combining anti-scam verification, GPS & Street View inspection proof, 360° virtual tours, and Paystack escrow protection in one unified app.

FIVE VERIFIED PORTALS IN ONE APP
• Land Marketplace: Verified plots with C of O, Governor's Consent, Gazette & Registered Survey checks.
• Property Sales & Rentals: Direct-to-landlord & KYC-verified agent homes, duplexes, and commercial spaces.
• Student Hostels: Campus-verified hostels around KWASU, UNILORIN, UI, UNILAG, OAU, ABU & more.
• Serviced Shortlets: Minimum 5 verified photos, instant calendar booking, refundable caution deposit tracking, and key-handover stay countdowns.
• Hotels & Reservations: Instant room reservations with verified location pins.

BUILT-IN ANTI-SCAM PROTECTION
• Every listing displays a live Verification Scorecard (GPS coordinates, Street View proof, Title Documents & Partner KYC).
• Book physical or virtual inspections directly from the calendar with interactive map pins.
• Real-time in-app messaging with landlords, hosts, and verified agents—plus 24-hour moderation & reporting.
• Live NGN, USD, GBP & EUR currency converter & affordability calculator.

FOR LANDLORDS, AGENTS, ESTATE PARTNERS & HOTEL HOSTS
Sign up, verify your email with 6-digit OTP, complete KYC inside your Profile, select your partner role, and activate Basic, Standard, or Premium monthly plans via Paystack.

Need help? Contact ${company.supportEmail} or visit our Privacy & Account Deletion Policy inside the app.`;

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast('Copied to clipboard.');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast('Unable to copy automatically. Select and copy manually.', 'error');
    }
  };

  const handleExportSocialCover = async () => {
    setExportingId('social-cover');
    try {
      await exportSocialBannerPng();
      showToast('Exported ay-smart-social-cover-1500x500.png');
    } catch {
      showToast('Social banner export failed.', 'error');
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3E0A6E] hover:underline dark:text-violet-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to SMART ASSETZ</span>
      </button>

      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1D0636] via-[#3E0A6E] to-[#581C87] p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-[#F5A800] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Original AY-SMART Brand Kit &amp; Google Play Studio</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
              Exact Extracted AY-SMART Icons, Wordmarks &amp; Play Store Upload Pack
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-purple-100/90">
              Every icon, emblem, circular badge, and custom AY SMART wordmark below is extracted directly from your official Logo Presentation PDF with clean transparent backgrounds—never redrawn.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('brand')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                activeTab === 'brand'
                  ? 'bg-[#F5A800] text-[#16042B]'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>Original Logos ({SEPARATED_BRAND_ASSETS.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('playstore')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                activeTab === 'playstore'
                  ? 'bg-[#F5A800] text-[#16042B]'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              <span>Play Store Pack</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('domain')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                  activeTab === 'domain'
                    ? 'bg-[#F5A800] text-[#16042B]'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Globe className="h-4 w-4" />
                <span>Domain &amp; Play Store Launch</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {activeTab === 'brand' && (
        <div className="space-y-6">
          {/* Social Media Cover Quick Export */}
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-purple-200 bg-purple-50/80 p-5 sm:flex-row sm:items-center dark:border-purple-800/60 dark:bg-[#260C44]/70">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#3E0A6E] dark:text-[#F5A800]">
                Social Media Header Pack
              </div>
              <h2 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                X / Twitter, LinkedIn &amp; Facebook Cover Banner (1500×500 PNG)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-purple-200/80">
                Built with your exact extracted AY-SMART white &amp; gold emblem + original custom AY SMART wordmark on Royal Purple.
              </p>
            </div>
            <button
              type="button"
              disabled={exportingId === 'social-cover'}
              onClick={() => void handleExportSocialCover()}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#3E0A6E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#5B21B6] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>
                {exportingId === 'social-cover' ? 'Rendering PNG...' : 'Download 1500×500 Cover PNG'}
              </span>
            </button>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {SEPARATED_BRAND_ASSETS.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-purple-800/50 dark:bg-[#1E0A38]"
              >
                <div>
                  <div
                    className={`relative flex h-44 items-center justify-center rounded-xl border p-5 ${
                      item.darkPreview
                        ? 'border-purple-900 bg-gradient-to-br from-[#1D0636] via-[#3E0A6E] to-[#581C87]'
                        : 'border-slate-200 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:14px_14px] bg-white dark:border-purple-800/60 dark:bg-slate-100'
                    }`}
                  >
                    <span className="absolute top-2.5 right-2.5 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                    <img
                      src={item.assetUrl}
                      alt={item.title}
                      className="max-h-32 max-w-full object-contain"
                    />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-purple-200/80">{item.subtitle}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-purple-800/40">
                  <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-purple-200/70">
                    {item.dimensionsLabel}
                  </span>
                  <a
                    href={item.assetUrl}
                    download={item.fileName}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B21B6]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Download Original PNG</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'playstore' && (
        <div className="space-y-6">
          {/* Play Store Icon & Feature Graphic */}
          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-purple-800/50 dark:bg-[#1E0A38]">
              <div className="flex h-44 items-center justify-center rounded-xl bg-slate-50 p-4 dark:bg-[#130624]">
                <img
                  src={PLAY_STORE_ICON_URL}
                  alt="Google Play 512x512 Icon"
                  className="h-36 w-36 rounded-3xl shadow-md"
                />
              </div>
              <h3 className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                Play Store Hi-Res Icon (512×512)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-purple-200/75">
                32-bit PNG using your exact extracted original AY-SMART emblem.
              </p>
              <a
                href={PLAY_STORE_ICON_URL}
                download="smart-assetz-playstore-icon-512x512.png"
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#3E0A6E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5B21B6]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download 512×512 PNG</span>
              </a>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 md:col-span-2 dark:border-purple-800/50 dark:bg-[#1E0A38]">
              <div className="flex h-44 items-center justify-center overflow-hidden rounded-xl bg-[#16042B]">
                <img
                  src={PLAY_STORE_FEATURE_GRAPHIC_URL}
                  alt="Google Play 1024x500 Feature Graphic"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Play Store Feature Graphic (1024×500)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-purple-200/75">
                    Mandatory promotional banner featuring the exact extracted AY-SMART emblem &amp; wordmark.
                  </p>
                </div>
                <a
                  href={PLAY_STORE_FEATURE_GRAPHIC_URL}
                  download="smart-assetz-feature-graphic-1024x500.png"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B21B6]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download 1024×500 PNG</span>
                </a>
              </div>
            </div>
          </div>

          {/* 5 Phone Screenshots */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-purple-800/50 dark:bg-[#1E0A38]">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Phone Screenshots (5 × 1080×1920 Portrait PNG)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-purple-200/80">
              All 5 Google Play screenshots rebuilt with your exact original AY-SMART icon &amp; Royal Purple brand palette.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {PLAY_STORE_SCREENSHOTS.map((shot) => (
                <div
                  key={shot.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-purple-800/50 dark:bg-[#130624]"
                >
                  <div>
                    <img
                      src={shot.url}
                      alt={shot.title}
                      className="aspect-[9/16] w-full rounded-xl border border-slate-200 object-cover dark:border-purple-800/60"
                    />
                    <div className="mt-2.5 text-xs font-bold text-slate-900 dark:text-white">
                      {shot.title}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-purple-200/75">
                      {shot.caption}
                    </p>
                  </div>
                  <a
                    href={shot.url}
                    download={shot.fileName}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#3E0A6E] px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-[#5B21B6]"
                  >
                    <Download className="h-3 w-3" />
                    <span>Download PNG</span>
                  </a>
                </div>
              ))}
            </div>
          </section>

          {/* Copy-Ready Play Console Listing Metadata */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-purple-800/50 dark:bg-[#1E0A38]">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Copy-Ready Google Play Console Metadata &amp; Compliance URLs
            </h2>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-purple-800/50 dark:bg-[#130624]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Short Description ({playShortDescription.length}/80 chars)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy('short-desc', playShortDescription)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#3E0A6E] dark:text-[#F5A800]"
                  >
                    {copiedId === 'short-desc' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedId === 'short-desc' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-700 dark:text-purple-100/85">{playShortDescription}</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-purple-800/50 dark:bg-[#130624]">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Official Production Policy URLs
                </div>
                <ul className="mt-2 space-y-1 font-mono text-[11px] text-slate-700 dark:text-purple-100/85">
                  <li>Privacy Policy: https://app.aysmartinvestmentltd.com/privacy</li>
                  <li>Account Deletion: https://app.aysmartinvestmentltd.com/delete-account</li>
                  <li>Terms &amp; UGC Safety: https://app.aysmartinvestmentltd.com/terms</li>
                  <li>Asset Links: https://app.aysmartinvestmentltd.com/.well-known/assetlinks.json</li>
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-purple-800/50 dark:bg-[#130624]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Full Store Description
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy('full-desc', playFullDescription)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3E0A6E] dark:text-[#F5A800]"
                >
                  {copiedId === 'full-desc' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedId === 'full-desc' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 dark:text-purple-100/85">
                {playFullDescription}
              </pre>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'domain' && isAdmin && (
        <div className="grid gap-5 md:grid-cols-2">
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-purple-800/50 dark:bg-[#1E0A38]">
            <div className="inline-flex items-center gap-2 rounded-lg bg-purple-50 px-2.5 py-1 text-xs font-bold text-[#3E0A6E] dark:bg-purple-950/60 dark:text-[#F5A800]">
              <Globe className="h-3.5 w-3.5" />
              <span>Subdomain &amp; Full-Screen App Mode</span>
            </div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Root Website, App Subdomain &amp; Android TWA
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-purple-200/80">
              Map your root website domain <strong>aysmartinvestmentltd.com</strong> (and <strong>www.aysmartinvestmentltd.com</strong>) plus your app subdomain <strong>app.aysmartinvestmentltd.com</strong> to the same Cloud Run deployment in Cloudflare DNS. Visiting the root domain automatically renders the company website, while the subdomain launches the live Smart Assetz app.
            </p>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              <div className="font-bold">Displaying “SMART ASSETZ” in full-screen app mode:</div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>
                  <strong>PWA Install (Active):</strong> Standalone display mode launches directly as <strong>SMART ASSETZ</strong> without a browser address bar.
                </li>
                <li>
                  <strong>Google Play Android TWA:</strong> Package with Android ID <code>com.smartassetz.app</code> and publish your Play App Signing SHA-256 fingerprint in <code>/.well-known/assetlinks.json</code>.
                </li>
              </ul>
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-purple-800/50 dark:bg-[#1E0A38]">
            <div className="inline-flex items-center gap-2 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
              <Mail className="h-3.5 w-3.5" />
              <span>Server Secrets &amp; Billing Mode</span>
            </div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Production Hosting Checklist
            </h2>
            <p className="text-xs text-slate-600 dark:text-purple-200/80">
              Configure your domain sender (<code>noreply@aysmartinvestmentltd.com</code>) with SPF, DKIM, and DMARC records, then set your server secrets in your hosting control panel:
            </p>
            <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-700 dark:text-purple-100/85">
              <li><code>APP_PUBLIC_URL</code> — Production HTTPS origin</li>
              <li><code>EMAIL_PROVIDER</code>, <code>EMAIL_FROM</code> &amp; <code>RESEND_API_KEY</code> — Real-time OTP &amp; password reset emails</li>
              <li><code>PAYSTACK_MODE</code>, <code>PAYSTACK_PUBLIC_KEY</code> &amp; <code>PAYSTACK_SECRET_KEY</code> — Test keys (<code>sk_test_</code>) for QA, then Live keys (<code>sk_live_</code>) for launch</li>
              <li><code>VITE_GOOGLE_MAPS_API_KEY</code> &amp; <code>VITE_FIREBASE_VAPID_KEY</code> — Live interactive maps &amp; web push notifications</li>
            </ul>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-purple-200/75">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" />
              <span>
                All payment and email secrets are read strictly server-side from environment variables.
              </span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
