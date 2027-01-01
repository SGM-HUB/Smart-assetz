import React, { useEffect, useMemo, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  Flag,
  MapPin,
  Navigation,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Listing } from '../types/marketplace';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import {
  dispatchMapsLoadFailed,
  dispatchQuotaExceeded,
  HAS_GOOGLE_MAPS_KEY,
  isMapsNetworkError,
  isMapsQuotaError,
  useMapsUnavailable,
} from '../utils/mapsQuota';

type StreetViewProbeStatus = 'idle' | 'checking' | 'available' | 'satellite_only';

interface StreetViewLiveProbeProps {
  lat: number;
  lng: number;
  onStatusChange: (status: StreetViewProbeStatus, panoDesc?: string) => void;
}

const StreetViewLiveProbe: React.FC<StreetViewLiveProbeProps> = ({
  lat,
  lng,
  onStatusChange,
}) => {
  const streetViewLib = useMapsLibrary('streetView');

  useEffect(() => {
    if (!streetViewLib || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    let cancelled = false;
    onStatusChange('checking');

    try {
      const service = new streetViewLib.StreetViewService();
      service
        .getPanorama({
          location: { lat, lng },
          radius: 350,
          source: streetViewLib.StreetViewSource.OUTDOOR,
          preference: streetViewLib.StreetViewPreference.NEAREST,
        })
        .then((res) => {
          if (cancelled) return;
          const desc = res.data?.location?.description || res.data?.location?.shortDescription;
          onStatusChange('available', desc || undefined);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          if (isMapsQuotaError(err)) {
            dispatchQuotaExceeded();
          } else if (isMapsNetworkError(err)) {
            dispatchMapsLoadFailed();
          }
          onStatusChange('satellite_only');
        });
    } catch (err) {
      if (isMapsNetworkError(err)) {
        dispatchMapsLoadFailed();
      }
      onStatusChange('satellite_only');
    }

    return () => {
      cancelled = true;
    };
  }, [streetViewLib, lat, lng, onStatusChange]);

  return null;
};

interface VerificationScorecardProps {
  listing: Listing;
  onInspectMap: () => void;
  onReportClick: () => void;
}

interface CheckItem {
  id: string;
  label: string;
  status: 'pass' | 'partial' | 'pending';
  statusLabel: string;
  detail: string;
  points: number;
  maxPoints: number;
  icon: React.ReactNode;
}

export const VerificationScorecard: React.FC<VerificationScorecardProps> = ({
  listing,
  onInspectMap,
  onReportClick,
}) => {
  const { verificationDocs, partners } = useMarketplace();
  const mapsUnavailable = useMapsUnavailable();
  const [svStatus, setSvStatus] = useState<StreetViewProbeStatus>(
    HAS_GOOGLE_MAPS_KEY && !mapsUnavailable ? 'checking' : 'satellite_only'
  );
  const [svLocationNote, setSvLocationNote] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (mapsUnavailable && svStatus === 'checking') {
      setSvStatus('satellite_only');
    }
  }, [mapsUnavailable, svStatus]);

  const handleSvStatusChange = React.useCallback(
    (status: StreetViewProbeStatus, desc?: string) => {
      setSvStatus(status);
      setSvLocationNote(desc);
    },
    []
  );

  const hasValidCoordinates =
    Number.isFinite(listing.location.coordinates.lat) &&
    Number.isFinite(listing.location.coordinates.lng) &&
    listing.location.coordinates.lat >= 3.5 &&
    listing.location.coordinates.lat <= 14.5 &&
    listing.location.coordinates.lng >= 2.0 &&
    listing.location.coordinates.lng <= 15.5;

  const { checks, totalScore } = useMemo(() => {
    const isApproved = isListingApprovedPublic(listing);

    // 1. GPS & Address Pin Check
    const hasExactAddress = Boolean(
      listing.location.placeId ||
        listing.location.formattedAddress ||
        (listing.location.address && listing.location.address.trim().length > 8)
    );
    const gpsPoints = hasValidCoordinates && hasExactAddress ? 25 : hasValidCoordinates ? 18 : 0;
    const gpsStatus: CheckItem['status'] =
      gpsPoints === 25 ? 'pass' : gpsPoints > 0 ? 'partial' : 'pending';
    const gpsDetail = hasValidCoordinates
      ? `${listing.location.coordinates.lat.toFixed(4)}°N, ${listing.location.coordinates.lng.toFixed(4)}°E${
          listing.location.placeId ? ' · Google Place ID matched' : ' · Coordinates pinned'
        }`
      : 'Coordinates missing — request site pin before paying.';

    // 2. 360° Street View Imagery Check
    const svPoints =
      svStatus === 'available'
        ? 25
        : svStatus === 'satellite_only' && hasValidCoordinates
          ? 16
          : svStatus === 'checking' && hasValidCoordinates
            ? 16
            : 0;
    const svCheckStatus: CheckItem['status'] =
      svStatus === 'available'
        ? 'pass'
        : hasValidCoordinates
          ? 'partial'
          : 'pending';
    const svStatusLabel =
      svStatus === 'available'
        ? '360° Verified'
        : svStatus === 'checking'
          ? 'Scanning Street View'
          : hasValidCoordinates
            ? 'Satellite Only'
            : 'Unavailable';
    const svDetail =
      svStatus === 'available'
        ? svLocationNote
          ? `Live street panorama near ${svLocationNote}.`
          : 'Interactive 360° Street View imagery confirmed within 350m.'
        : svStatus === 'checking'
          ? 'Querying Google Street View coverage around property pin...'
          : 'No Street View car pass on this lane yet — inspect high-res Satellite view on Map.';

    // 3. Title & Compliance Documentation Check
    const listingDocs = verificationDocs.filter((d) => d.listingId === listing.id);
    const approvedDocs = listingDocs.filter((d) => d.status === 'Approved');
    const pendingDocs = listingDocs.filter((d) => d.status === 'Pending Review');
    const titleDocsList = listing.landDetails?.titleDocuments || [];
    const docPoints =
      approvedDocs.length > 0 || (isApproved && titleDocsList.length > 0)
        ? 25
        : isApproved
          ? 22
          : pendingDocs.length > 0 || titleDocsList.length > 0
            ? 12
            : 0;
    const docStatus: CheckItem['status'] =
      docPoints >= 22 ? 'pass' : docPoints > 0 ? 'partial' : 'pending';
    const docNames = [
      ...approvedDocs.map((d) => d.documentType),
      ...titleDocsList,
    ].filter((v, idx, arr) => arr.indexOf(v) === idx);
    const docDetail =
      docNames.length > 0
        ? `${docNames.slice(0, 3).join(', ')} on file${isApproved ? ' & audited' : ''}.`
        : isApproved
          ? 'Registry & partner listing mandate approved by SMART ASSETZ.'
          : pendingDocs.length > 0
            ? `${pendingDocs.length} document(s) currently queued for Admin audit.`
            : 'No verified title or compliance documents uploaded yet.';

    // 4. Partner KYC & Identity Check
    const matchedPartner = partners.find(
      (p) =>
        p.id === listing.partner.id ||
        p.businessName.toLowerCase() === listing.partner.company.toLowerCase()
    );
    const partnerKycVerified =
      matchedPartner?.kycStatus === 'Verified' || listing.partner.verifiedPartner;
    const hasBvnOrCac = Boolean(matchedPartner?.bvnVerified || matchedPartner?.cacNumber);
    const kycPoints = partnerKycVerified && hasBvnOrCac ? 25 : partnerKycVerified ? 22 : matchedPartner ? 12 : 8;
    const kycStatus: CheckItem['status'] =
      kycPoints >= 22 ? 'pass' : kycPoints >= 12 ? 'partial' : 'pending';
    const kycDetail = partnerKycVerified
      ? `${listing.partner.company} · Verified Partner${
          matchedPartner?.cacNumber ? ` (${matchedPartner.cacNumber})` : ''
        }${matchedPartner?.bvnVerified ? ' · BVN Verified' : ''}`
      : 'Partner identity verification in review — use Escrow only.';

    const items: CheckItem[] = [
      {
        id: 'gps',
        label: 'GPS & Address Pin',
        status: gpsStatus,
        statusLabel: gpsStatus === 'pass' ? 'Exact Pin' : gpsStatus === 'partial' ? 'Pinned' : 'Missing',
        detail: gpsDetail,
        points: gpsPoints,
        maxPoints: 25,
        icon: <MapPin className="h-4 w-4" />,
      },
      {
        id: 'streetview',
        label: '360° Street View Proof',
        status: svCheckStatus,
        statusLabel: svStatusLabel,
        detail: svDetail,
        points: svPoints,
        maxPoints: 25,
        icon: <Eye className="h-4 w-4" />,
      },
      {
        id: 'docs',
        label: 'Title & Compliance Docs',
        status: docStatus,
        statusLabel: docStatus === 'pass' ? 'Audited' : docStatus === 'partial' ? 'In Audit' : 'Unverified',
        detail: docDetail,
        points: docPoints,
        maxPoints: 25,
        icon: <FileCheck2 className="h-4 w-4" />,
      },
      {
        id: 'kyc',
        label: 'Partner KYC & Identity',
        status: kycStatus,
        statusLabel: kycStatus === 'pass' ? 'KYC Verified' : kycStatus === 'partial' ? 'In Review' : 'Unverified',
        detail: kycDetail,
        points: kycPoints,
        maxPoints: 25,
        icon: <UserCheck className="h-4 w-4" />,
      },
    ];

    const sum = items.reduce((acc, item) => acc + item.points, 0);
    return { checks: items, totalScore: Math.min(100, sum) };
  }, [listing, verificationDocs, partners, svStatus, svLocationNote, hasValidCoordinates]);

  const scoreTone =
    totalScore >= 85
      ? {
          label: 'High Anti-Scam Confidence',
          badgeClass:
            'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
          barClass: 'bg-[#059669]',
          scoreClass: 'text-[#059669] dark:text-emerald-400',
        }
      : totalScore >= 60
        ? {
            label: 'Partial Verification — Inspect Before Paying',
            badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
            barClass: 'bg-amber-500',
            scoreClass: 'text-amber-600 dark:text-amber-400',
          }
        : {
            label: 'Low Proof — Do Not Pay Off-Platform',
            badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
            barClass: 'bg-rose-500',
            scoreClass: 'text-rose-600 dark:text-rose-400',
          };

  return (
    <section
      aria-label="Anti-Scam Verification Scorecard"
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      {HAS_GOOGLE_MAPS_KEY && !mapsUnavailable && hasValidCoordinates && (
        <StreetViewLiveProbe
          lat={listing.location.coordinates.lat}
          lng={listing.location.coordinates.lng}
          onStatusChange={handleSvStatusChange}
        />
      )}

      {/* Header & Score Meter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            SMART ASSETZ Anti-Scam Proof
          </div>
          <h2 className="mt-0.5 font-display text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
            Verification Scorecard
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Real-time audit combining GPS coordinates, Google Street View, title records, and partner KYC.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 sm:flex-col sm:items-end sm:gap-1 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-baseline gap-1 tabular-nums">
            <span className={`font-display text-2xl font-extrabold leading-none ${scoreTone.scoreClass}`}>
              {totalScore}
            </span>
            <span className="text-xs font-semibold text-slate-400">/ 100</span>
          </div>
          <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${scoreTone.badgeClass}`}>
            {scoreTone.label}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${scoreTone.barClass}`}
          style={{ width: `${totalScore}%` }}
        />
      </div>

      {/* 4 Verification Pillars */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {checks.map((item) => {
          const isPass = item.status === 'pass';
          const isPartial = item.status === 'partial';
          return (
            <div
              key={item.id}
              className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  isPass
                    ? 'bg-emerald-100 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400'
                    : isPartial
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                      : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                }`}
              >
                {item.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {item.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      isPass
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : isPartial
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    {isPass ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : isPartial ? (
                      <Clock className="h-3 w-3" />
                    ) : (
                      <AlertTriangle className="h-3 w-3" />
                    )}
                    {item.statusLabel}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Actions & Anti-Scam Safety Bar */}
      <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
          <BadgeCheck className="h-4 w-4 shrink-0 text-[#059669]" />
          <span>
            Always inspect coordinates &amp; keep deposits inside SMART ASSETZ Escrow.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onInspectMap}
            className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-[#5B21B6] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#7C3AED]"
          >
            <Navigation className="h-3.5 w-3.5" />
            Verify on Live Map
          </button>
          <button
            type="button"
            onClick={onReportClick}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
          >
            <Flag className="h-3.5 w-3.5" />
            Flag
          </button>
        </div>
      </div>
    </section>
  );
};
