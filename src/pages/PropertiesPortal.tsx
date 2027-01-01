import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, Scale, ShieldCheck } from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { CityName, FurnishingStatus, Listing, PropertyTransactionMode } from '../types/marketplace';
import { filterListings } from '../utils/marketplace';
import { ListingCard } from '../components/ListingCard';
import { InspectionBookingModal } from '../components/InspectionBookingModal';

const MODE_TABS: { value: PropertyTransactionMode | 'All'; label: string }[] = [
  { value: 'All', label: 'All Properties' },
  { value: 'buy', label: 'Buy' },
  { value: 'annual_rent', label: 'Annual Rent' },
  { value: 'monthly_rent', label: 'Monthly Rent' },
  { value: 'commercial', label: 'Commercial' },
];

export const PropertiesPortal: React.FC = () => {
  const {
    listings,
    compareIds,
    setCompareOpen,
    heroSearchPreset,
    setHeroSearchPreset,
    navigate,
  } = useMarketplace();

  const [mode, setMode] = useState<PropertyTransactionMode | 'All'>('All');
  const [city, setCity] = useState<CityName | 'All'>('All');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [minBedrooms, setMinBedrooms] = useState<number>(0);
  const [furnishing, setFurnishing] = useState<FurnishingStatus | 'All'>('All');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [inspectionListing, setInspectionListing] = useState<Listing | null>(null);

  useEffect(() => {
    if (heroSearchPreset && heroSearchPreset.sector === 'properties') {
      if (heroSearchPreset.city && heroSearchPreset.city !== 'All') {
        setCity(heroSearchPreset.city as CityName);
      }
      if (heroSearchPreset.neighbourhood) {
        setNeighbourhood(heroSearchPreset.neighbourhood);
      }
      setHeroSearchPreset(null);
    }
  }, [heroSearchPreset, setHeroSearchPreset]);

  const filtered = useMemo(
    () =>
      filterListings(
        listings.filter((l) => isListingApprovedPublic(l)),
        {
          sector: 'properties',
          transactionMode: mode,
          city,
          neighbourhood,
          minBedrooms: minBedrooms || undefined,
          furnishing,
          verifiedOnly,
        }
      ),
    [listings, mode, city, neighbourhood, minBedrooms, furnishing, verifiedOnly]
  );

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 pb-20 sm:px-6 sm:py-8 md:pb-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-bold tracking-wider text-violet-700 dark:text-violet-400">
            PORTAL 02 · PROPERTY SALES & RENTALS
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Homes, Serviced Flats & Commercial Spaces
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Upfront agency, legal & caution fee transparency with side-by-side comparison.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/search?view=map&type=properties')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            <MapPin className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
            Track on Live Map
          </button>
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#5B21B6] dark:bg-white dark:text-slate-900 whitespace-nowrap shrink-0"
            >
              <Scale className="h-4 w-4" />
              Compare Selected ({compareIds.length}/3)
            </button>
          )}
        </div>
      </div>

      {/* Transaction Mode Tabs */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Property Transaction Mode"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          {MODE_TABS.map((t) => {
            const active = mode === t.value;
            return (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(t.value)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#059669]"
          />
          <ShieldCheck className="h-4 w-4 text-[#059669]" />
          Verified Mandate Only
        </label>
      </div>

      {/* Filter Bar */}
      <div className="mt-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label htmlFor="prop-city" className="block text-[11px] font-semibold text-slate-500 mb-1">
            City
          </label>
          <select
            id="prop-city"
            value={city}
            onChange={(e) => setCity(e.target.value as CityName | 'All')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">All Cities</option>
            <option value="Ilorin">Ilorin</option>
            <option value="Ibadan">Ibadan</option>
            <option value="Osogbo">Osogbo</option>
            <option value="Lagos">Lagos</option>
            <option value="Abuja">Abuja</option>
          </select>
        </div>

        <div>
          <label htmlFor="prop-area" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Neighbourhood
          </label>
          <input
            id="prop-area"
            type="text"
            value={neighbourhood}
            onChange={(e) => setNeighbourhood(e.target.value)}
            placeholder="Lekki, Bodija, Wuse II, GRA..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="prop-beds" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Bedrooms
          </label>
          <select
            id="prop-beds"
            value={minBedrooms}
            onChange={(e) => setMinBedrooms(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value={0}>Any Bedrooms</option>
            <option value={1}>1+ Bedroom</option>
            <option value={2}>2+ Bedrooms</option>
            <option value={3}>3+ Bedrooms</option>
            <option value={4}>4+ Bedrooms</option>
          </select>
        </div>

        <div>
          <label htmlFor="prop-furnish" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Furnishing Status
          </label>
          <select
            id="prop-furnish"
            value={furnishing}
            onChange={(e) => setFurnishing(e.target.value as FurnishingStatus | 'All')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">Any Furnishing</option>
            <option value="Unfurnished">Unfurnished</option>
            <option value="Semi-Furnished">Semi-Furnished</option>
            <option value="Fully Furnished">Fully Furnished</option>
          </select>
        </div>
      </div>

      {/* Results Grid */}
      <div className="mt-6">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
              No properties match your selection
            </p>
            <button
              type="button"
              onClick={() => {
                setMode('All');
                setCity('All');
                setNeighbourhood('');
                setMinBedrooms(0);
                setFurnishing('All');
                setVerifiedOnly(false);
              }}
              className="mt-4 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white"
            >
              Show All Properties
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                showCompareToggle
                onBookInspection={(target) => setInspectionListing(target)}
              />
            ))}
          </div>
        )}
      </div>

      <InspectionBookingModal
        listing={inspectionListing}
        isOpen={Boolean(inspectionListing)}
        onClose={() => setInspectionListing(null)}
      />
    </div>
  );
};
