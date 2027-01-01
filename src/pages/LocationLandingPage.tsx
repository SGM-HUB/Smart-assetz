import React from 'react';
import { ArrowLeft, CheckCircle2, MapPin } from 'lucide-react';
import { LOCATION_LANDING_PAGES } from '../data/locations';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { filterListings } from '../utils/marketplace';
import { ListingCard } from '../components/ListingCard';

interface LocationLandingPageProps {
  slug: string;
}

export const LocationLandingPage: React.FC<LocationLandingPageProps> = ({ slug }) => {
  const { listings, navigate } = useMarketplace();

  const pageData =
    LOCATION_LANDING_PAGES.find((p) => p.slug === slug) || LOCATION_LANDING_PAGES[0];

  const matchingListings = filterListings(
    listings.filter((l) => isListingApprovedPublic(l)),
    {
      city: pageData.city,
      sector: pageData.sector,
      institution: pageData.institution,
    }
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="mb-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        All Nigerian Cities
      </button>

      {/* Localized SEO Hero Banner */}
      <section className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white sm:p-10 dark:border-slate-800">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-300">
          <MapPin className="h-3.5 w-3.5" />
          {pageData.city} Regional Hub · www.aysmartinvestmentltd.com/locations/{pageData.slug}
        </div>
        <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl [text-wrap:balance]">
          {pageData.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
          {pageData.heroSummary}
        </p>

        {/* Area Metrics Row */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-[11px] font-medium text-slate-400">Active Supply</div>
            <div className="mt-1 font-display text-lg font-bold text-white">
              {pageData.stats.activeListingsLabel}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-[11px] font-medium text-slate-400">Median Pricing</div>
            <div className="mt-1 font-display text-lg font-bold text-violet-300">
              {pageData.stats.medianPriceLabel}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-[11px] font-medium text-slate-400">Verification Rate</div>
            <div className="mt-1 font-display text-lg font-bold text-emerald-400">
              {pageData.stats.verifiedShareLabel}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-[11px] font-medium text-slate-400">Market Benchmark</div>
            <div className="mt-1 font-display text-lg font-bold text-white">
              {pageData.stats.averageYieldOrCommute}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300">
          {pageData.highlights.map((h) => (
            <span key={h} className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#059669]" />
              {h}
            </span>
          ))}
        </div>
      </section>

      {/* Other Location Routes Switcher */}
      <div className="mt-6 flex flex-wrap gap-2">
        {LOCATION_LANDING_PAGES.map((loc) => (
          <button
            key={loc.slug}
            type="button"
            onClick={() => navigate(`/locations/${loc.slug}`)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              loc.slug === pageData.slug
                ? 'bg-[#5B21B6] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {loc.title}
          </button>
        ))}
      </div>

      {/* Filtered Listings Grid */}
      <section className="mt-8">
        <h2 className="mb-4 font-display text-xl font-bold text-slate-900 dark:text-white">
          Available Listings in {pageData.city} ({matchingListings.length})
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {matchingListings.map((item) => (
            <ListingCard key={item.id} listing={item} showCompareToggle={item.sector === 'properties'} />
          ))}
        </div>
      </section>
    </div>
  );
};
