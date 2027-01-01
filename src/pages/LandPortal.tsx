import React, { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, Map as MapIcon, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { CityName, LandCategory, TitleDocument } from '../types/marketplace';
import { filterListings } from '../utils/marketplace';
import { ListingCard } from '../components/ListingCard';
import { InteractiveMapView } from '../components/InteractiveMapView';

const LAND_CATEGORIES: (LandCategory | 'All')[] = [
  'All',
  'Residential',
  'Commercial',
  'Agricultural',
  'Industrial',
  'Estate Plots',
  'Mass Land',
  'Waterfront',
];

const TITLE_DOCS: TitleDocument[] = [
  'C of O',
  'Survey Plan',
  'Deed of Assignment',
  'Gazette',
  'Governor Consent',
];

export const LandPortal: React.FC = () => {
  const { listings, heroSearchPreset, setHeroSearchPreset, currency, formatPrice } = useMarketplace();

  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [city, setCity] = useState<CityName | 'All'>('All');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [category, setCategory] = useState<LandCategory | 'All'>('All');
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [minSqm, setMinSqm] = useState<number>(0);
  const [selectedDocs, setSelectedDocs] = useState<TitleDocument[]>([]);
  const [negotiableOnly, setNegotiableOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  useEffect(() => {
    if (heroSearchPreset && heroSearchPreset.sector === 'land') {
      if (heroSearchPreset.city && heroSearchPreset.city !== 'All') {
        setCity(heroSearchPreset.city as CityName);
      }
      if (heroSearchPreset.neighbourhood) {
        setNeighbourhood(heroSearchPreset.neighbourhood);
      }
      if (heroSearchPreset.budget) {
        setMaxPrice(Number(heroSearchPreset.budget));
      }
      setHeroSearchPreset(null);
    }
  }, [heroSearchPreset, setHeroSearchPreset]);

  const toggleDoc = (doc: TitleDocument) => {
    setSelectedDocs((prev) =>
      prev.includes(doc) ? prev.filter((d) => d !== doc) : [...prev, doc]
    );
  };

  const resetFilters = () => {
    setCity('All');
    setNeighbourhood('');
    setCategory('All');
    setMaxPrice(0);
    setMinSqm(0);
    setSelectedDocs([]);
    setNegotiableOnly(false);
    setVerifiedOnly(false);
  };

  const filtered = useMemo(
    () =>
      filterListings(
        listings.filter((l) => isListingApprovedPublic(l)),
        {
          sector: 'land',
          city,
          neighbourhood,
          landCategory: category,
          maxPrice: maxPrice || undefined,
          minSqm: minSqm || undefined,
          titleDocuments: selectedDocs,
          negotiableOnly,
          verifiedOnly,
        }
      ),
    [listings, city, neighbourhood, category, maxPrice, minSqm, selectedDocs, negotiableOnly, verifiedOnly]
  );

  const filterPanel = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Land Filters
        </h2>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-semibold text-violet-700 hover:underline dark:text-violet-400"
        >
          Reset All
        </button>
      </div>

      <div>
        <label htmlFor="land-city" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
          State / City
        </label>
        <select
          id="land-city"
          value={city}
          onChange={(e) => setCity(e.target.value as CityName | 'All')}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        >
          <option value="All">All Cities</option>
          <option value="Ilorin">Ilorin (Kwara)</option>
          <option value="Ibadan">Ibadan (Oyo)</option>
          <option value="Osogbo">Osogbo (Osun)</option>
          <option value="Lagos">Lagos</option>
          <option value="Abuja">Abuja (FCT)</option>
        </select>
      </div>

      <div>
        <label htmlFor="land-area" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
          Neighbourhood
        </label>
        <input
          id="land-area"
          type="text"
          value={neighbourhood}
          onChange={(e) => setNeighbourhood(e.target.value)}
          placeholder="Tanke, Moniya, Epe, Karsana..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
      </div>

      <div>
        <label htmlFor="land-cat" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
          Land Category
        </label>
        <select
          id="land-cat"
          value={category}
          onChange={(e) => setCategory(e.target.value as LandCategory | 'All')}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        >
          {LAND_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'All' ? 'All Categories' : c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="land-price" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
          Maximum Price ({currency})
        </label>
        <select
          id="land-price"
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        >
          <option value={0}>Any Budget</option>
          <option value={10000000}>Up to {formatPrice(10000000, true)}</option>
          <option value={25000000}>Up to {formatPrice(25000000, true)}</option>
          <option value={50000000}>Up to {formatPrice(50000000, true)}</option>
          <option value={100000000}>Up to {formatPrice(100000000, true)}</option>
        </select>
      </div>

      <div>
        <label htmlFor="land-sqm" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
          Minimum Size (SQM / Plots)
        </label>
        <select
          id="land-sqm"
          value={minSqm}
          onChange={(e) => setMinSqm(Number(e.target.value))}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        >
          <option value={0}>Any Size</option>
          <option value={600}>600+ SQM (1+ Plot)</option>
          <option value={1200}>1,200+ SQM (2+ Plots)</option>
          <option value={2400}>2,400+ SQM (4+ Plots)</option>
          <option value={3600}>3,600+ SQM (1 Acre+)</option>
        </select>
      </div>

      <div>
        <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
          Title Documents
        </span>
        <div className="space-y-2">
          {TITLE_DOCS.map((doc) => (
            <label key={doc} className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedDocs.includes(doc)}
                onChange={() => toggleDoc(doc)}
                className="h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-600"
              />
              {doc}
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <span>Negotiable Price Only</span>
          <input
            type="checkbox"
            checked={negotiableOnly}
            onChange={(e) => setNegotiableOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-600"
          />
        </label>

        <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#059669]" />
            Verified by SMART ASSETZ Only
          </span>
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#059669] focus:ring-[#059669]"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-bold tracking-wider text-violet-700 dark:text-violet-400">
            PORTAL 01 · LAND MARKETPLACE
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            Verified Land & Estate Plots
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Filter by survey documentation, topography, plot size, and SMART ASSETZ GIS verification.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 lg:hidden dark:border-slate-800 dark:text-slate-200"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>

          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'map'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Map View
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <aside className="hidden rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-3 lg:block lg:self-start dark:border-slate-800 dark:bg-slate-900">
          {filterPanel}
        </aside>

        <div className="lg:col-span-9">
          <div className="mb-4 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">Showing {filtered.length} land listing(s)</span>
            {verifiedOnly && <span className="font-semibold text-[#059669]">Verified Only Active</span>}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                No land parcels match these filters
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Try broadening your title document requirements or maximum Naira budget.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white"
              >
                Reset Land Filters
              </button>
            </div>
          ) : viewMode === 'map' ? (
            <InteractiveMapView listings={filtered} title="Nigerian Land Corridor Map" />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((item) => (
                <ListingCard key={item.id} listing={item} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Land Filters Drawer"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 lg:hidden"
        >
          <div className="h-full w-full max-w-xs overflow-y-auto bg-white p-5 dark:bg-slate-900">
            <div className="mb-4 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterPanel}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-6 w-full rounded-xl bg-[#5B21B6] py-3 text-sm font-semibold text-white"
            >
              Apply Filters ({filtered.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
