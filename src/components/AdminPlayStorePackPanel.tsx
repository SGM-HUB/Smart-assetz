import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import estateHeroImg from '../assets/images/hero_nigerian_estate_1795215988462.jpg';
import landParcelImg from '../assets/images/sector_land_parcel_1795215987100.jpg';
import shortletImg from '../assets/images/sector_shortlet_interior_1795215987390.jpg';
import hotelSuiteImg from '../assets/images/sector_hotel_suite_1795215988574.jpg';
import smartFleetImg from '../assets/images/automotive_smart_fleet_1798673411755.jpg';
import duplexImg from '../assets/images/sector_property_duplex_1795215988814.jpg';
import { getAdminPortalUrls } from '../utils/appRuntime';

interface PlayStoreScreenSpec {
  id: string;
  slotLabel: string;
  filename: string;
  headline: string;
  subheadline: string;
  heroImage: string;
  screenTheme: 'light' | 'dark';
  accentColor: string;
  chipLabel: string;
  cardTitle: string;
  cardLocation: string;
  cardPrice: string;
  cardMeta: string;
  highlights: Array<{ title: string; subtitle: string; badge: string }>;
  ctaLabel: string;
}

const PLAYSTORE_SCREENS: PlayStoreScreenSpec[] = [
  {
    id: 'home',
    slotLabel: 'Phone Screenshot 1 · 1080×1920',
    filename: 'smart-assetz-01-marketplace-home-1080x1920.png',
    headline: 'Verified homes & stays.',
    subheadline: 'Land, apartments, shortlets & hotels in one app.',
    heroImage: estateHeroImg,
    screenTheme: 'light',
    accentColor: '#5B21B6',
    chipLabel: 'AY-SMART VERIFIED',
    cardTitle: '4-Bed Waterfront Smart Duplex',
    cardLocation: 'Lekki Phase 1, Lagos · GPS Verified',
    cardPrice: '₦285,000,000',
    cardMeta: 'Governor’s Consent · Virtual Tour',
    highlights: [
      { title: 'Land & Surveyed Plots', subtitle: 'C of O & Gazette checked', badge: 'Verified' },
      { title: 'Instant Shortlets & Hotels', subtitle: 'Paystack escrow check-in', badge: '24/7' },
      { title: 'Student Hostels', subtitle: 'UNILAG · OAU · UI · UNIBEN', badge: 'Direct' },
    ],
    ctaLabel: 'Explore Verified Listings',
  },
  {
    id: 'land',
    slotLabel: 'Phone Screenshot 2 · 1080×1920',
    filename: 'smart-assetz-02-land-verification-1080x1920.png',
    headline: 'Zero-scam title checks.',
    subheadline: 'C of O, GPS coordinates & surveyor audit proof.',
    heroImage: landParcelImg,
    screenTheme: 'dark',
    accentColor: '#059669',
    chipLabel: 'DOCUMENT AUDITED',
    cardTitle: '1,200 sqm Prime Estate Plots',
    cardLocation: 'Ibeju-Lekki & Maitama · Dry Land',
    cardPrice: '₦45,000,000 / plot',
    cardMeta: 'C of O Verified · Instant Allocation',
    highlights: [
      { title: 'Certificate of Occupancy', subtitle: 'Registry number & plan audited', badge: 'Passed' },
      { title: 'Live GPS Pin & Street View', subtitle: 'Verify exact perimeter before viewing', badge: 'GPS' },
      { title: 'BVN-Checked Seller KYC', subtitle: 'Direct owner & developer payouts', badge: 'KYC' },
    ],
    ctaLabel: 'Request Verified Inspection',
  },
  {
    id: 'stays',
    slotLabel: 'Phone Screenshot 3 · 1080×1920',
    filename: 'smart-assetz-03-instant-stays-1080x1920.png',
    headline: 'Book stays in seconds.',
    subheadline: 'Executive shortlets, boutique hotels & hostels.',
    heroImage: shortletImg,
    screenTheme: 'light',
    accentColor: '#7C3AED',
    chipLabel: 'INSTANT CHECK-IN',
    cardTitle: 'Ikoyi Skyline 2-Bed Penthouse',
    cardLocation: 'Old Ikoyi, Lagos · 24/7 Power & Fiber',
    cardPrice: '₦185,000 / night',
    cardMeta: 'Instant Key Code · Verified Host',
    highlights: [
      { title: 'Protected Escrow Booking', subtitle: 'Funds held safely until check-in', badge: 'Escrow' },
      { title: 'Flexible Nightly & Monthly Stays', subtitle: 'Transparent rates, zero hidden fees', badge: 'Live' },
      { title: 'Direct Host Concierge Chat', subtitle: 'Instant directions & arrival pass', badge: 'Fast' },
    ],
    ctaLabel: 'Confirm Instant Reservation',
  },
  {
    id: 'fx-escrow',
    slotLabel: 'Phone Screenshot 4 · 1080×1920',
    filename: 'smart-assetz-04-escrow-live-fx-1080x1920.png',
    headline: 'Pay safely in any currency.',
    subheadline: 'Paystack checkout with NGN, USD, GBP & EUR FX.',
    heroImage: hotelSuiteImg,
    screenTheme: 'dark',
    accentColor: '#F5A800',
    chipLabel: 'PAYSTACK PROTECTED',
    cardTitle: 'Victoria Island Executive Suite',
    cardLocation: 'Adeola Odeku, VI · Airport Pickup Ready',
    cardPrice: '₦240,000 · $155 · £122',
    cardMeta: 'Instant Receipt · Escrow Protection',
    highlights: [
      { title: 'Live Diaspora FX Converter', subtitle: 'Real-time NGN ⇄ USD ⇄ GBP ⇄ EUR', badge: 'FX Live' },
      { title: 'Card, Bank Transfer & USSD', subtitle: 'Verified server-side payment webhook', badge: 'Secure' },
      { title: 'Earn Smart Coins Cashback', subtitle: 'Redeem rewards on bookings & airtime', badge: '+Coins' },
    ],
    ctaLabel: 'Pay with Paystack Escrow',
  },
  {
    id: 'smart-ride',
    slotLabel: 'Phone Screenshot 5 · 1080×1920',
    filename: 'smart-assetz-05-smart-ride-fleet-1080x1920.png',
    headline: 'Arrive with Smart Ride.',
    subheadline: 'Chauffeur SUVs & airport transfers for viewings.',
    heroImage: smartFleetImg,
    screenTheme: 'light',
    accentColor: '#3E0A6E',
    chipLabel: 'SMART RIDE FLEET',
    cardTitle: 'Executive SUV Inspection Transfer',
    cardLocation: 'MMIA Airport → Lekki / VI / Maitama',
    cardPrice: 'From ₦45,000 / trip',
    cardMeta: 'Vetted Chauffeur · Live Pickup Pin',
    highlights: [
      { title: 'Property Viewing Chauffeur', subtitle: 'Tour multiple sites in one scheduled trip', badge: 'VIP' },
      { title: 'Airport to Shortlet Transfer', subtitle: 'Synced directly with your stay check-in', badge: 'Synced' },
      { title: 'Verified Fleet & Fixed Fares', subtitle: 'Transparent pricing before dispatch', badge: 'Trusted' },
    ],
    ctaLabel: 'Book Smart Ride Dispatch',
  },
  {
    id: 'partner',
    slotLabel: 'Phone Screenshot 6 · 1080×1920',
    filename: 'smart-assetz-06-partner-suite-1080x1920.png',
    headline: 'Grow your asset portfolio.',
    subheadline: 'Landlord, Agent, Developer & Hotel partner tools.',
    heroImage: duplexImg,
    screenTheme: 'dark',
    accentColor: '#6D28D9',
    chipLabel: 'PARTNER SUITE',
    cardTitle: 'Partner Revenue & Payout Hub',
    cardLocation: 'Landlords · Agents · Hotels · Developers',
    cardPrice: '₦4,850,000 Settled',
    cardMeta: '12 Active Listings · 98% Verified Score',
    highlights: [
      { title: 'Direct Listing & Media Upload', subtitle: 'Publish land, homes, hostels & hotels', badge: 'Live' },
      { title: 'Automated NUBAN Settlement', subtitle: 'Fast payouts straight to your bank', badge: 'NUBAN' },
      { title: 'Leads, Leases & Maintenance', subtitle: 'Track inspections & tenants in real time', badge: 'Sync' },
    ],
    ctaLabel: 'Open Partner Dashboard',
  },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const scale = Math.max(w / img.width, h / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

async function renderPlayStoreScreenshotDataUrl(
  spec: PlayStoreScreenSpec,
  logoImg: HTMLImageElement | null
): Promise<string> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Clean Apple-Music-style Google Play Store studio light canvas
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#F7F6FB');
  bgGrad.addColorStop(0.55, '#F2EFF9');
  bgGrad.addColorStop(1, '#ECE7F6');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient glow behind top title
  const topGlow = ctx.createRadialGradient(W / 2, 180, 40, W / 2, 180, 520);
  topGlow.addColorStop(0, 'rgba(91, 33, 182, 0.08)');
  topGlow.addColorStop(1, 'rgba(91, 33, 182, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, 600);

  // 2. Centered Top Headline + Subheadline (exact Google Play showcase composition)
  ctx.textAlign = 'center';
  ctx.fillStyle = '#120826';
  ctx.font = '800 62px "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
  ctx.fillText(spec.headline, W / 2, 168);

  ctx.fillStyle = '#4B445C';
  ctx.font = '500 34px "Inter", system-ui, -apple-system, sans-serif';
  ctx.fillText(spec.subheadline, W / 2, 232);

  // 3. Sleek Realistic Android Phone Mockup Centered Below
  const phoneX = 122;
  const phoneY = 308;
  const phoneW = 836;
  const phoneH = 1528;
  const bezelPad = 24;
  const outerRadius = 96;
  const innerRadius = 74;

  // Elevation shadow under phone
  ctx.save();
  ctx.shadowColor = 'rgba(20, 6, 44, 0.24)';
  ctx.shadowBlur = 72;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 36;
  drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, outerRadius);
  ctx.fillStyle = '#14111D';
  ctx.fill();
  ctx.restore();

  // Metallic outer rim highlight
  drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, outerRadius);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#3B344D';
  ctx.stroke();

  // Inner phone screen viewport
  const sx = phoneX + bezelPad;
  const sy = phoneY + bezelPad;
  const sw = phoneW - bezelPad * 2;
  const sh = phoneH - bezelPad * 2;
  const isDark = spec.screenTheme === 'dark';

  ctx.save();
  drawRoundedRect(ctx, sx, sy, sw, sh, innerRadius);
  ctx.clip();

  // Screen base fill
  if (isDark) {
    const darkGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    darkGrad.addColorStop(0, '#130528');
    darkGrad.addColorStop(0.5, '#1D093B');
    darkGrad.addColorStop(1, '#0F041F');
    ctx.fillStyle = darkGrad;
  } else {
    const lightGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    lightGrad.addColorStop(0, '#FFFFFF');
    lightGrad.addColorStop(1, '#F6F3FC');
    ctx.fillStyle = lightGrad;
  }
  ctx.fillRect(sx, sy, sw, sh);

  // Android status bar (time + signal + battery)
  ctx.textAlign = 'left';
  ctx.fillStyle = isDark ? '#F8FAFC' : '#111827';
  ctx.font = '700 24px "Inter", system-ui, sans-serif';
  ctx.fillText('9:41', sx + 48, sy + 52);

  // Punch-hole camera centered at top
  ctx.beginPath();
  ctx.arc(sx + sw / 2, sy + 44, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#09070F';
  ctx.fill();

  // Signal + Battery pills right
  ctx.fillStyle = isDark ? '#E2E8F0' : '#1F2937';
  ctx.fillRect(sx + sw - 122, sy + 36, 44, 22);
  ctx.fillRect(sx + sw - 74, sy + 42, 6, 10);

  // App Header Bar inside Phone
  const headerY = sy + 92;
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, sx + 40, headerY, 64, 64, 16);
    ctx.clip();
    ctx.drawImage(logoImg, sx + 40, headerY, 64, 64);
    ctx.restore();
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = isDark ? '#FFFFFF' : '#1A0835';
  ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SMART ASSETZ', sx + 120, headerY + 30);

  ctx.fillStyle = isDark ? '#C4B5FD' : '#6D28D9';
  ctx.font = '700 18px "Inter", system-ui, sans-serif';
  ctx.fillText('BY AY-SMART INVESTMENT', sx + 120, headerY + 56);

  // Verified Shield Pill top-right inside app
  drawRoundedRect(ctx, sx + sw - 220, headerY + 12, 180, 42, 21);
  ctx.fillStyle = isDark ? 'rgba(245, 168, 0, 0.2)' : '#F3E8FF';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = isDark ? '#FDE047' : '#5B21B6';
  ctx.font = '800 17px "Inter", system-ui, sans-serif';
  ctx.fillText(spec.chipLabel, sx + sw - 130, headerY + 39);

  // Hero Listing / Feature Card with Real Local Photography
  const heroCardX = sx + 36;
  const heroCardY = headerY + 94;
  const heroCardW = sw - 72;
  const heroCardH = 548;

  ctx.save();
  drawRoundedRect(ctx, heroCardX, heroCardY, heroCardW, heroCardH, 36);
  ctx.clip();

  try {
    const heroImg = await loadImage(spec.heroImage);
    drawCoverImage(ctx, heroImg, heroCardX, heroCardY, heroCardW, heroCardH);
  } catch {
    ctx.fillStyle = '#3E0A6E';
    ctx.fillRect(heroCardX, heroCardY, heroCardW, heroCardH);
  }

  // Dark legibility gradient over bottom half of photo
  const photoShade = ctx.createLinearGradient(
    heroCardX,
    heroCardY + 160,
    heroCardX,
    heroCardY + heroCardH
  );
  photoShade.addColorStop(0, 'rgba(15, 5, 32, 0)');
  photoShade.addColorStop(0.55, 'rgba(15, 5, 32, 0.62)');
  photoShade.addColorStop(1, 'rgba(15, 5, 32, 0.94)');
  ctx.fillStyle = photoShade;
  ctx.fillRect(heroCardX, heroCardY, heroCardW, heroCardH);

  // Top-left gold trust pill on photo
  drawRoundedRect(ctx, heroCardX + 24, heroCardY + 24, 210, 44, 22);
  ctx.fillStyle = 'rgba(17, 6, 36, 0.78)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FDE047';
  ctx.font = '800 18px "Inter", system-ui, sans-serif';
  ctx.fillText('★  AY-SMART SHIELD', heroCardX + 44, heroCardY + 52);

  // Listing Title, Location, Price
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(spec.cardTitle, heroCardX + 28, heroCardY + heroCardH - 122);

  ctx.fillStyle = '#E2D9F3';
  ctx.font = '500 22px "Inter", system-ui, sans-serif';
  ctx.fillText(spec.cardLocation, heroCardX + 28, heroCardY + heroCardH - 84);

  ctx.fillStyle = '#FDE047';
  ctx.font = '800 36px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(spec.cardPrice, heroCardX + 28, heroCardY + heroCardH - 34);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#A7F3D0';
  ctx.font = '700 19px "Inter", system-ui, sans-serif';
  ctx.fillText(spec.cardMeta, heroCardX + heroCardW - 28, heroCardY + heroCardH - 36);
  ctx.restore();

  // 3 Clean Feature Rows Inside Phone Screen
  let rowY = heroCardY + heroCardH + 34;
  for (const row of spec.highlights) {
    drawRoundedRect(ctx, sx + 36, rowY, sw - 72, 126, 26);
    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.08)' : '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.14)' : '#E9E2F6';
    ctx.stroke();

    // Accent icon box
    drawRoundedRect(ctx, sx + 58, rowY + 26, 74, 74, 20);
    ctx.fillStyle = spec.accentColor;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 28px "Inter", system-ui, sans-serif';
    ctx.fillText('✓', sx + 95, rowY + 73);

    // Row title & subtitle
    ctx.textAlign = 'left';
    ctx.fillStyle = isDark ? '#FFFFFF' : '#180B30';
    ctx.font = '700 25px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(row.title, sx + 152, rowY + 56);

    ctx.fillStyle = isDark ? '#C4B5FD' : '#64748B';
    ctx.font = '500 20px "Inter", system-ui, sans-serif';
    ctx.fillText(row.subtitle, sx + 152, rowY + 90);

    // Right status chip
    drawRoundedRect(ctx, sx + sw - 166, rowY + 42, 112, 42, 21);
    ctx.fillStyle = isDark ? 'rgba(5, 150, 105, 0.25)' : '#ECFDF5';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = isDark ? '#6EE7B7' : '#059669';
    ctx.font = '800 18px "Inter", system-ui, sans-serif';
    ctx.fillText(row.badge, sx + sw - 110, rowY + 69);

    rowY += 146;
  }

  // Primary Action CTA Button inside Phone
  const ctaY = rowY + 14;
  drawRoundedRect(ctx, sx + 36, ctaY, sw - 72, 86, 26);
  const ctaGrad = ctx.createLinearGradient(sx + 36, ctaY, sx + sw - 36, ctaY);
  ctaGrad.addColorStop(0, '#3E0A6E');
  ctaGrad.addColorStop(1, '#7C3AED');
  ctx.fillStyle = ctaGrad;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(spec.ctaLabel, sx + sw / 2, ctaY + 52);

  // Bottom Navigation Dock Bar inside Phone
  const dockY = sy + sh - 104;
  ctx.fillStyle = isDark ? 'rgba(12, 3, 28, 0.92)' : 'rgba(255, 255, 255, 0.95)';
  ctx.fillRect(sx, dockY, sw, 104);
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB';
  ctx.fillRect(sx, dockY, sw, 2);

  const navItems = ['Home', 'Land', 'Stays', 'Wallet', 'Account'];
  const colW = sw / navItems.length;
  navItems.forEach((label, idx) => {
    const cx = sx + colW * idx + colW / 2;
    const isActive = idx === 0;
    ctx.fillStyle = isActive ? (isDark ? '#FDE047' : '#5B21B6') : isDark ? '#94A3B8' : '#64748B';
    ctx.font = isActive ? '800 21px "Inter", system-ui, sans-serif' : '600 20px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, dockY + 54);
  });

  // Gesture home indicator pill
  drawRoundedRect(ctx, sx + sw / 2 - 100, sy + sh - 24, 200, 9, 5);
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(15, 23, 42, 0.25)';
  ctx.fill();

  ctx.restore();

  return canvas.toDataURL('image/png');
}

function triggerFileDownload(href: string, filename: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const AdminPlayStorePackPanel: React.FC = () => {
  const [renderedUrls, setRenderedUrls] = useState<Record<string, string>>({});
  const [rendering, setRendering] = useState(true);
  const [batchDownloading, setBatchDownloading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const adminUrls = getAdminPortalUrls();

  useEffect(() => {
    let cancelled = false;
    const generateAll = async () => {
      setRendering(true);
      let logoImg: HTMLImageElement | null = null;
      try {
        logoImg = await loadImage('/playstore/playstore-icon-512x512.png');
      } catch {
        logoImg = null;
      }

      const nextMap: Record<string, string> = {};
      for (const spec of PLAYSTORE_SCREENS) {
        if (cancelled) return;
        nextMap[spec.id] = await renderPlayStoreScreenshotDataUrl(spec, logoImg);
      }
      if (!cancelled) {
        setRenderedUrls(nextMap);
        setRendering(false);
      }
    };

    void generateAll();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDownloadAll = async () => {
    if (rendering || batchDownloading) return;
    setBatchDownloading(true);
    try {
      const files: Array<{ href: string; filename: string }> = [
        ...PLAYSTORE_SCREENS.map((spec) => ({
          href: renderedUrls[spec.id] || '/playstore/screenshot-1-home.png',
          filename: spec.filename,
        })),
        {
          href: '/playstore/feature-graphic-1024x500.png',
          filename: 'smart-assetz-07-feature-graphic-1024x500.png',
        },
        {
          href: '/playstore/playstore-icon-512x512.png',
          filename: 'smart-assetz-08-app-icon-512x512.png',
        },
      ];

      for (const file of files) {
        triggerFileDownload(file.href, file.filename);
        await new Promise((r) => setTimeout(r, 320));
      }
    } finally {
      setBatchDownloading(false);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const storeMetadata = [
    {
      key: 'appName',
      label: 'App Name (max 30 chars)',
      value: 'SMART ASSETZ',
    },
    {
      key: 'packageId',
      label: 'Android Package ID',
      value: 'com.smartassetz.app',
    },
    {
      key: 'shortDesc',
      label: 'Short Description (max 80 chars)',
      value: 'Verified Land, Homes, Shortlets, Hotels, Hostels & Smart Ride in Nigeria.',
    },
    {
      key: 'fullDesc',
      label: 'Full Store Description',
      value:
        'SMART ASSETZ by AY SMART INVESTMENT LIMITED (RC-7893029) is Nigeria’s verified real estate, hospitality, and mobility super-app. Browse GPS-verified land with C of O & Governor’s Consent, rent or buy inspected homes, book executive shortlets, boutique hotels, and student hostels with Paystack escrow protection, convert NGN/USD/GBP/EUR in real time, and dispatch Smart Ride chauffeur SUVs for inspections and airport transfers.',
    },
    {
      key: 'privacy',
      label: 'Privacy Policy URL',
      value: 'https://app.aysmartinvestmentltd.com/privacy',
    },
    {
      key: 'deleteAccount',
      label: 'Account & Data Deletion URL',
      value: 'https://app.aysmartinvestmentltd.com/delete-account',
    },
    {
      key: 'supportEmail',
      label: 'Developer Support Email',
      value: 'info@aysmartinvestmentltd.com',
    },
    {
      key: 'appUrl',
      label: 'PWABuilder Packaging URL',
      value: 'https://app.aysmartinvestmentltd.com',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Web-Only Admin Access & Play Store Submission Links */}
      <section className="rounded-2xl border border-violet-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-xl dark:border-violet-500/25 dark:bg-[#160728]/90">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Web-Only Admin Command Center Active
            </div>
            <h2 className="mt-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Google Play Store Launch Pack (8 Exact Graphics + Console Copy)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Admin tools are automatically hidden inside the installed Android app (`com.smartassetz.app`). Download all 6 framed `1080×1920` phone screenshots, the `1024×500` Feature Graphic, and the `512×512` App Icon below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={rendering || batchDownloading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3E0A6E] to-[#7C3AED] px-4 py-2.5 text-xs font-bold text-white shadow-md transition-all hover:brightness-110 disabled:opacity-60"
            >
              {rendering || batchDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>
                {rendering
                  ? 'Rendering High-Res PNGs...'
                  : batchDownloading
                  ? 'Downloading 8 Files...'
                  : 'Download All 8 Play Store Files'}
              </span>
            </button>

            <a
              href="https://www.pwabuilder.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-white/15 dark:bg-white/10 dark:text-white"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>PWABuilder (.aab)</span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>

            <a
              href="https://play.google.com/console"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Open Play Console</span>
              <ExternalLink className="h-3 w-3 opacity-80" />
            </a>
          </div>
        </div>

        {/* Direct Web-Only Admin URLs */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          {[
            { label: 'Dedicated Admin Subdomain', url: adminUrls.dedicatedSubdomain },
            { label: 'Primary App Web Admin URL', url: adminUrls.appWebPath },
            { label: 'Current Live Preview Admin URL', url: adminUrls.currentOriginPath },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Globe className="h-3 w-3" />
                  <span>{item.label}</span>
                </div>
                <div className="truncate font-mono text-[11px] font-semibold text-slate-900 dark:text-violet-200">
                  {item.url}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(item.label, item.url)}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#5B21B6] dark:border-white/15 dark:bg-white/10 dark:text-white"
                aria-label={`Copy ${item.label}`}
              >
                {copiedKey === item.label ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Framed Phone Screenshots (1080×1920 Google Play Carousel Style) */}
      <section className="rounded-2xl border border-slate-200 bg-white/90 p-5 backdrop-blur-xl dark:border-violet-500/20 dark:bg-[#160728]/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              6 Phone Screenshots (Exact 1080×1920 · 9:16 Google Play Store Format)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Styled in clean studio light frames with bold centered headlines and real SMART ASSETZ mobile UI screens. Upload all 6 under Play Console → Main Store Listing → Phone Screenshots.
            </p>
          </div>
          <span className="rounded-lg bg-violet-100 px-2.5 py-1 text-[11px] font-bold text-[#5B21B6] dark:bg-violet-950/60 dark:text-violet-300">
            PNG · 1080×1920px
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PLAYSTORE_SCREENS.map((spec) => {
            const dataUrl = renderedUrls[spec.id];
            return (
              <div
                key={spec.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-slate-950/60"
              >
                <div className="relative aspect-[9/16] w-full overflow-hidden bg-[#F2EFF9]">
                  {dataUrl ? (
                    <img
                      src={dataUrl}
                      alt={`${spec.headline} Play Store Preview`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-500">
                      <Loader2 className="h-6 w-6 animate-spin text-[#5B21B6]" />
                      <span className="text-xs font-medium">Rendering 1080×1920...</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 p-3.5">
                  <div className="text-[11px] font-bold text-[#5B21B6] dark:text-[#FDE047]">
                    {spec.slotLabel}
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {spec.headline}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {spec.subheadline}
                  </p>
                  <button
                    type="button"
                    disabled={!dataUrl}
                    onClick={() => dataUrl && triggerFileDownload(dataUrl, spec.filename)}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#3E0A6E] px-3 text-xs font-bold text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download 1080×1920 PNG</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Feature Graphic (1024x500) + App Icon (512x512) */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/90 dark:border-violet-500/20 dark:bg-[#160728]/90">
          <div className="aspect-[1024/500] w-full overflow-hidden bg-[#16042B]">
            <img
              src="/playstore/feature-graphic-1024x500.png"
              alt="Google Play Store Feature Graphic 1024x500"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="text-[11px] font-bold text-[#5B21B6] dark:text-[#FDE047]">
                Asset 7 · Play Store Feature Graphic (1024×500 PNG)
              </div>
              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                Required Store Header Banner
              </div>
            </div>
            <a
              href="/playstore/feature-graphic-1024x500.png"
              download="smart-assetz-07-feature-graphic-1024x500.png"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3E0A6E] px-4 text-xs font-bold text-white hover:bg-[#5B21B6]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download Feature Graphic</span>
            </a>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white/90 p-5 dark:border-violet-500/20 dark:bg-[#160728]/90">
          <div className="space-y-3">
            <div className="text-[11px] font-bold text-[#5B21B6] dark:text-[#FDE047]">
              Asset 8 · Play Store App Icon (512×512 PNG)
            </div>
            <img
              src="/playstore/playstore-icon-512x512.png"
              alt="SMART ASSETZ 512x512 Play Store App Icon"
              className="h-28 w-28 rounded-3xl border border-slate-200 object-cover shadow-md dark:border-white/15"
            />
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Exact AY-SMART Investment emblem synced to Web App Manifest &amp; Android TWA bundle.
            </p>
          </div>
          <a
            href="/playstore/playstore-icon-512x512.png"
            download="smart-assetz-08-app-icon-512x512.png"
            className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Download 512×512 PNG</span>
          </a>
        </div>
      </section>

      {/* Play Console Copy-Paste Metadata Sheet */}
      <section className="rounded-2xl border border-slate-200 bg-white/90 p-5 backdrop-blur-xl dark:border-violet-500/20 dark:bg-[#160728]/90">
        <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
          Google Play Console Quick-Copy Fields
        </h3>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
          Click Copy beside any field below to paste straight into Play Console → Store Listing &amp; App Content.
        </p>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {storeMetadata.map((item) => (
            <div
              key={item.key}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-white/10 dark:bg-white/[0.04]"
            >
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-bold text-[#5B21B6] dark:text-[#FDE047]">
                  {item.label}
                </div>
                <div className="break-words text-xs font-medium text-slate-800 dark:text-slate-200">
                  {item.value}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(item.key, item.value)}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-white/15 dark:bg-white/10 dark:text-white"
              >
                {copiedKey === item.key ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
