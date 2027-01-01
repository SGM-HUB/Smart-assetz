import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, LayoutGrid, Map as MapIcon, MapPin, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { CityName, SectorType } from '../types/marketplace';
import { searchGlobalListings } from '../utils/marketplace';
import { CurrencySwitcher } from '../components/CurrencySwitcher';
import { ListingCard } from '../components/ListingCard';
import { InteractiveMapView } from '../components/InteractiveMapView';
import { PlaceAutocompleteInput, SelectedPlaceResult } from '../components/PlaceAutocompleteInput';

const SECTOR_OPTIONS: { value: SectorType | 'All'; label: string }[] = [
  { value: 'All', label: 'All Property Types' },
  { value: 'land', label: 'Land & Plots' },
  { value: 'properties', label: 'Houses, Flats & Commercial' },
  { value: 'hostels', label: 'Student Hostels' },
  { value: 'shortlets', label: 'Shortlets & Stays' },
  { value: 'hotels', label: 'Hotels & Suites' },
];

const CITIES: (CityName | 'All')[] = ['All', 'Ilorin', 'Ibadan', 'Osogbo', 'Lagos', 'Abuja'];

function readParamsFromPath(currentPath: string) {
  const queryString = currentPath.includes('?') ? currentPath.split('?')[1] : '';
  const params = new URLSearchParams(queryString);
  const rawSector = params.get('type') || 'All';
  const validSectors: (SectorType | 'All')[] = [
    'All',
    'land',
    'properties',
    'hostels',
    'shortlets',
    'hotels',
  ];
  const latNum = Number(params.get('lat'));
  const lngNum = Number(params.get('lng'));
  const hasCoords =
    params.has('lat') &&
    params.has('lng') &&
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum);

  return {
    q: params.get('q') || '',
    type: validSectors.includes(rawSector as SectorType | 'All')
      ? (rawSector as SectorType | 'All')
      : ('All' as const),
    city: (params.get('city') as CityName | 'All') || 'All',
    view: params.get('view') === 'map' || params.has('focus') ? ('map' as const) : ('grid' as const),
    focus: params.get('focus') || '',
    center: hasCoords ? { lat: latNum, lng: lngNum } : null,
  };
}

export const SearchResultsPage: React.FC = () => {
  const { listings, currentPath, navigate, openCalculator } = useMarketplace();
  const urlState = useMemo(() => readParamsFromPath(currentPath), [currentPath]);

  const [query, setQuery] = useState(urlState.q);
  const [sector, setSector] = useState<SectorType | 'All'>(urlState.type);
  const [city, setCity] = useState<CityName | 'All'>(urlState.city);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>(urlState.view);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number } | null>(urlState.center);
  const [focusedId, setFocusedId] = useState<string>(urlState.focus);

  useEffect(() => {
    setQuery(urlState.q);
    setSector(urlState.type);
    setCity(urlState.city);
    setViewMode(urlState.view);
    setMapCenter(urlState.center);
    setFocusedId(urlState.focus);
  }, [urlState.q, urlState.type, urlState.city, urlState.view, urlState.focus, urlState.center]);

  const results = useMemo(() => {
    const publicListings = listings.filter((l) => isListingApprovedPublic(l));
    const filtered = searchGlobalListings(publicListings, {
      query,
      sector,
      city,
      verifiedOnly,
    });
    // Ensure a specifically focused listing from map redirect is present even if filters don't narrow it out
    if (focusedId && !filtered.some((l) => l.id === focusedId)) {
      const target = listings.find((l) => l.id === focusedId);
      if (target) return [target, ...filtered];
    }
    return filtered;
  }, [listings, query, sector, city, verifiedOnly, focusedId]);

  const handlePlaceSelected = (place: SelectedPlaceResult) => {
    setQuery(place.neighbourhood || place.address);
    if (place.city) {
      setCity(place.city);
    }
    setMapCenter({ lat: place.lat, lng: place.lng });
    setFocusedId('');
    setViewMode('map');
  };

  const handleReset = () => {
    setQuery('');
    setSector('All');
    setCity('All');
    setVerifiedOnly(false);
    setFocusedId('');
    setMapCenter(null);
    navigate('/search');
  };

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-wider text-violet-700 dark:text-violet-400">
            GLOBAL MARKETPLACE SEARCH &amp; LOCATION VERIFIER
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Find &amp; Verify Real-World Properties
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Search verified land, homes, hostels, shortlets, and hotels across Nigeria with Google Maps &amp; Street View verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
            {results.length} {results.length === 1 ? 'match' : 'matches'}
          </span>
          <CurrencySwitcher compact />
          <button
            type="button"
            onClick={() => openCalculator()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#5B21B6] transition hover:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-violet-300"
          >
            <Calculator className="h-3.5 w-3.5" />
            Calculator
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
              Grid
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
              Live Map
            </button>
          </div>
        </div>
      </div>

      {/* Filter Control Bar with Google Places Autocomplete */}
      <div className="mt-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 sm:grid-cols-2 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0 lg:col-span-5">
          <label
            htmlFor="global-search-page-input"
            className="mb-1 block text-[11px] font-semibold text-slate-500"
          >
            Street Address, Landmark, or Keyword (Autocomplete)
          </label>
          <PlaceAutocompleteInput
            id="global-search-page-input"
            value={query}
            onChange={(val) => setQuery(val)}
            onPlaceSelected={handlePlaceSelected}
            placeholder="e.g. Lekki Phase 1, Tanke Ilorin, Wuse II..."
            ariaLabel="Search location with Nigerian address autocomplete"
          />
        </div>

        <div className="min-w-0 lg:col-span-3">
          <label
            htmlFor="global-search-page-type"
            className="mb-1 block text-[11px] font-semibold text-slate-500"
          >
            Property Type
          </label>
          <select
            id="global-search-page-type"
            value={sector}
            onChange={(e) => setSector(e.target.value as SectorType | 'All')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-violet-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            {SECTOR_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 lg:col-span-2">
          <label
            htmlFor="global-search-page-city"
            className="mb-1 block text-[11px] font-semibold text-slate-500"
          >
            City Hub
          </label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select
              id="global-search-page-city"
              value={city}
              onChange={(e) => setCity(e.target.value as CityName | 'All')}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-8 text-sm text-slate-900 focus:border-violet-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Cities' : c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-end gap-2 lg:col-span-2">
          <label className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#059669]"
            />
            <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
            <span>Verified</span>
          </label>
        </div>
      </div>

      {/* Results View (Map or Grid) */}
      {results.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <SlidersHorizontal className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
            No listings match that filter combination
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try clearing your keyword or switching to All Property Types across Nigeria.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-5 inline-flex h-10 items-center rounded-xl bg-[#5B21B6] px-5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
          >
            Reset Global Filters
          </button>
        </div>
      ) : viewMode === 'map' ? (
        <div className="mt-6 space-y-6">
          <InteractiveMapView
            listings={results}
            title="Live Nigerian Map & Physical Existence Verifier"
            focusedListingId={focusedId || undefined}
            initialCenter={mapCenter}
            initialSearchText={query}
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((item) => (
            <ListingCard key={item.id} listing={item} />
          ))}
        </div>
      )}
    </div>
  );
};
