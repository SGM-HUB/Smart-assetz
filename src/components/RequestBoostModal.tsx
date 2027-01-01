import React, { useEffect, useMemo, useState } from 'react';
import { Megaphone, ShieldCheck, Sparkles, X } from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { PromoBadgeLabel } from '../types/marketplace';
import { formatNaira } from '../utils/marketplace';

interface RequestBoostModalProps {
  open: boolean;
  onClose: () => void;
}

const BADGE_OPTIONS: { value: PromoBadgeLabel; desc: string }[] = [
  { value: 'FEATURED AD', desc: 'Spotlight across all marketplace visitors' },
  { value: 'HOT DEAL', desc: 'High-urgency deal highlight' },
  { value: 'VERIFIED LAUNCH', desc: 'Promote a newly verified estate or hotel' },
  { value: 'PRICE DROP', desc: 'Highlight discounted plots or seasonal rates' },
];

const DURATION_PACKAGES: { days: 3 | 7 | 14 | 30; budgetNaira: number; label: string }[] = [
  { days: 3, budgetNaira: 10000, label: '3 Days Sprint' },
  { days: 7, budgetNaira: 20000, label: '7 Days Weekly' },
  { days: 14, budgetNaira: 35000, label: '14 Days Fortnight' },
  { days: 30, budgetNaira: 60000, label: '30 Days Monthly' },
];

export const RequestBoostModal: React.FC<RequestBoostModalProps> = ({ open, onClose }) => {
  const { listings, user, submitPromoBoost } = useMarketplace();

  const eligibleListings = useMemo(() => {
    const owned = listings.filter((l) => l.ownerId && l.ownerId === user.id);
    if (owned.length > 0 && user.role !== 'ADMIN') return owned;
    const verified = listings.filter((l) => isListingApprovedPublic(l));
    return verified.length > 0 ? verified : listings;
  }, [listings, user.id, user.role]);

  const [selectedListingId, setSelectedListingId] = useState<string>('');
  const [badgeLabel, setBadgeLabel] = useState<PromoBadgeLabel>('FEATURED AD');
  const [durationDays, setDurationDays] = useState<3 | 7 | 14 | 30>(7);
  const [headline, setHeadline] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const first = eligibleListings[0];
    if (first && (!selectedListingId || !eligibleListings.some((l) => l.id === selectedListingId))) {
      setSelectedListingId(first.id);
      setHeadline(
        `${first.title} — ${formatNaira(first.price, true)} in ${first.location.neighbourhood}, ${first.location.city}`
      );
    }
  }, [open, eligibleListings, selectedListingId]);

  if (!open) return null;

  const selectedListing =
    eligibleListings.find((l) => l.id === selectedListingId) || eligibleListings[0];
  const selectedPkg =
    DURATION_PACKAGES.find((p) => p.days === durationDays) || DURATION_PACKAGES[1];

  const handleListingChange = (id: string) => {
    setSelectedListingId(id);
    const next = eligibleListings.find((l) => l.id === id);
    if (next) {
      setHeadline(
        `${next.title} — ${formatNaira(next.price, true)} in ${next.location.neighbourhood}, ${next.location.city}`
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing || headline.trim().length < 4 || submitting) return;
    setSubmitting(true);
    try {
      const created = await submitPromoBoost({
        listing: selectedListing,
        headline: headline.trim(),
        badgeLabel,
        durationDays: selectedPkg.days,
        budgetNaira: selectedPkg.budgetNaira,
      });
      if (created) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Request Live Ribbon Spotlight Boost"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-4 backdrop-blur-xs"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-[#5B21B6] dark:bg-violet-950 dark:text-violet-300">
              <Megaphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Boost Listing on Live Ribbon
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Submit a scrolling marketplace advert for Super Admin approval.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close boost modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Select Listing */}
          <div>
            <label
              htmlFor="boost-listing-select"
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Select Property / Hotel / Land Listing
            </label>
            <select
              id="boost-listing-select"
              value={selectedListing?.id || ''}
              onChange={(e) => handleListingChange(e.target.value)}
              required
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {eligibleListings.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} ({item.location.city} · {formatNaira(item.price, true)})
                </option>
              ))}
            </select>
          </div>

          {/* Badge Tag */}
          <div>
            <span className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
              Spotlight Tag
            </span>
            <div className="grid grid-cols-2 gap-2">
              {BADGE_OPTIONS.map((opt) => {
                const active = badgeLabel === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setBadgeLabel(opt.value)}
                    className={`rounded-xl border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-[#5B21B6] bg-violet-50/80 dark:border-violet-500 dark:bg-violet-950/40'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold text-violet-800 dark:text-violet-300">
                      {opt.value}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Headline */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="boost-headline"
                className="text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Ribbon Advert Copy
              </label>
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                {headline.length}/110
              </span>
            </div>
            <input
              id="boost-headline"
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              maxLength={110}
              minLength={4}
              required
              placeholder="e.g. Verified C of O plots with instant allocation — inspect live on map"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {/* Live Ribbon Preview */}
          <div>
            <span className="mb-1.5 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Live Top Ribbon Preview
            </span>
            <div className="flex items-center gap-2 overflow-hidden rounded-xl border border-violet-900/30 bg-gradient-to-r from-[#14082E] via-[#2E1065] to-[#14082E] px-3 py-2 text-[11px] text-white">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="shrink-0 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                {badgeLabel}
              </span>
              <span className="text-white/40">·</span>
              <span className="truncate font-semibold">{headline || 'Your spotlight copy appears here'}</span>
              {selectedListing && (
                <span className="shrink-0 font-semibold text-emerald-300">
                  ({selectedListing.location.city})
                </span>
              )}
            </div>
          </div>

          {/* Duration Package */}
          <div>
            <span className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
              Campaign Duration &amp; Fee
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DURATION_PACKAGES.map((pkg) => {
                const active = durationDays === pkg.days;
                return (
                  <button
                    key={pkg.days}
                    type="button"
                    onClick={() => setDurationDays(pkg.days)}
                    className={`rounded-xl border p-2.5 text-center transition-colors ${
                      active
                        ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                        : 'border-slate-200 text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{pkg.days} Days</div>
                    <div
                      className={`mt-0.5 font-mono text-xs font-extrabold tabular-nums ${
                        active ? 'text-emerald-200' : 'text-violet-700 dark:text-violet-400'
                      }`}
                    >
                      {formatNaira(pkg.budgetNaira)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3 text-[11px] text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
            <span>
              All ribbon spotlights go through AYSMART Super Admin review to verify price accuracy and anti-scam compliance before going live.
            </span>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedListing || headline.trim().length < 4}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Megaphone className="h-3.5 w-3.5" />
              {submitting
                ? 'Submitting...'
                : `Submit Boost Request (${formatNaira(selectedPkg.budgetNaira)})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
