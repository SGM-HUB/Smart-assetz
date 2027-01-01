import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, MapPin, Moon, Search, ShieldCheck, Sun, X } from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { SectorType } from '../types/marketplace';
import { searchGlobalListings } from '../utils/marketplace';
import { AuthAccountButton } from './AuthAccountButton';
import { BrandLogo } from './BrandLogo';
import { LiveActivityRibbon } from './LiveActivityRibbon';
import { canAccessWebAdminPortal } from '../utils/appRuntime';

const NAV_ITEMS = [
  { label: 'Land', path: '/land' },
  { label: 'Properties', path: '/properties' },
  { label: 'Hostels', path: '/hostels' },
  { label: 'Shortlets', path: '/shortlets' },
  { label: 'Hotels', path: '/hotels' },
];

const PROPERTY_TYPE_OPTIONS: { value: SectorType | 'All'; label: string }[] = [
  { value: 'All', label: 'All Types' },
  { value: 'land', label: 'Land' },
  { value: 'properties', label: 'Properties' },
  { value: 'hostels', label: 'Hostels' },
  { value: 'shortlets', label: 'Shortlets' },
  { value: 'hotels', label: 'Hotels' },
];

export const TopBar: React.FC = () => {
  const {
    currentPath,
    navigate,
    theme,
    toggleTheme,
    user,
    listings,
    formatPrice,
    unreadNotificationCount,
    openNotificationInbox,
  } = useMarketplace();

  const [query, setQuery] = useState('');
  const [selectedType, setSelectedType] = useState<SectorType | 'All'>('All');
  const [searchOpen, setSearchOpen] = useState(false);

  const searchPanelRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (currentPath.startsWith('/search')) {
      const qs = currentPath.includes('?') ? currentPath.split('?')[1] : '';
      const params = new URLSearchParams(qs);
      setQuery(params.get('q') || '');
      const typeParam = params.get('type') as SectorType | 'All' | null;
      if (typeParam && PROPERTY_TYPE_OPTIONS.some((opt) => opt.value === typeParam)) {
        setSelectedType(typeParam);
      } else {
        setSelectedType('All');
      }
    }
  }, [currentPath]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        searchPanelRef.current &&
        !searchPanelRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const matches = useMemo(
    () =>
      searchGlobalListings(
        listings.filter((l) => isListingApprovedPublic(l)),
        {
          query,
          sector: selectedType,
        }
      ),
    [listings, query, selectedType]
  );

  const showLiveResults = searchOpen && (query.trim().length > 0 || selectedType !== 'All');

  const submitGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedType !== 'All') params.set('type', selectedType);
    const qs = params.toString();
    setSearchOpen(false);
    navigate(qs ? `/search?${qs}` : '/search');
  };

  const handleSelectListing = (id: string) => {
    setSearchOpen(false);
    navigate(`/listing/${id}`);
  };

  const handleClearSearch = () => {
    setQuery('');
    setSelectedType('All');
  };

  return (
    <header
      ref={searchPanelRef}
      className="fixed top-0 right-0 left-0 z-40 border-b border-white/55 bg-white/62 pt-[env(safe-area-inset-top)] shadow-xs backdrop-blur-2xl transition-colors dark:border-white/14 dark:bg-[#0D031C]/58"
    >
      <LiveActivityRibbon />

      {/* Clean, spacious 3-Zone App Header (zero overlapping controls; secondary tools live in the floating dock) */}
      <div className="mx-auto flex h-13 sm:h-14 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex min-w-0 items-center text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded-lg"
        >
          <BrandLogo size="sm" />
        </button>

        {/* Zone 2: Clean Single-Line Portal Links */}
        <nav aria-label="Primary Sectors" className="hidden lg:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active = currentPath.startsWith(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                  active
                    ? 'border-[#3E0A6E] text-[#3E0A6E] dark:border-[#FDE047] dark:text-[#FDE047]'
                    : 'border-transparent text-slate-600 hover:text-slate-950 dark:text-purple-100/80 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Uncluttered Core Actions (Search Trigger, Theme, Admin if Admin, Sign In) */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Search verified assets"
            aria-expanded={searchOpen}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-purple-200/80 bg-white/80 px-2.5 sm:px-3 text-xs font-medium text-slate-700 backdrop-blur-md transition-colors hover:border-[#3E0A6E]/40 hover:text-[#3E0A6E] dark:border-white/14 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:border-[#F5A800]/50 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            {searchOpen ? <X className="h-4 w-4 shrink-0" /> : <Search className="h-4 w-4 shrink-0" />}
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={openNotificationInbox}
            aria-label="Open notifications inbox"
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-purple-200/80 bg-white/80 text-slate-700 backdrop-blur-md transition-colors hover:bg-purple-50 dark:border-white/14 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:bg-white/12 shrink-0"
          >
            <Bell className="h-4 w-4" />
            {unreadNotificationCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-bold text-white tabular-nums">
                {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-purple-200/80 bg-white/80 text-slate-700 backdrop-blur-md transition-colors hover:bg-purple-50 dark:border-white/14 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:bg-white/12 shrink-0"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-[#FDE047]" /> : <Moon className="h-4 w-4" />}
          </button>

          {canAccessWebAdminPortal() && user.isAuthenticated && user.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              aria-label="Open Super Admin Command Center"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#F5A800]/60 bg-gradient-to-r from-[#3E0A6E] to-[#5B21B6] px-3 text-xs font-bold text-[#FDE047] shadow-sm transition-all hover:brightness-110 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
              <span>Admin</span>
            </button>
          )}

          <AuthAccountButton size="sm" />
        </div>
      </div>

      {/* Clean Expandable Global Search Sheet (Zero header crowding) */}
      {searchOpen && (
        <div className="border-t border-purple-200/60 bg-white/95 px-4 py-3.5 shadow-2xl backdrop-blur-2xl dark:border-white/12 dark:bg-[#120424]/95">
          <div className="mx-auto max-w-3xl">
            <form
              onSubmit={submitGlobalSearch}
              role="search"
              aria-label="Global listing search"
              className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
            >
              <div className="flex h-10 flex-1 items-center rounded-xl border border-slate-200 bg-slate-50/90 px-3 focus-within:border-[#3E0A6E] dark:border-white/14 dark:bg-white/[0.06] dark:focus-within:border-[#F5A800]/60">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search city, area, or property type (Ilorin, Lekki, Abuja)..."
                  aria-label="Search by location or property type"
                  className="min-w-0 flex-1 bg-transparent px-2.5 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
                />
                {query && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search query"
                    className="rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value as SectorType | 'All')}
                  aria-label="Filter by property type"
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:outline-none dark:border-white/14 dark:bg-white/[0.07] dark:text-white"
                >
                  {PROPERTY_TYPE_OPTIONS.map((opt) => (
                    <option
                      key={opt.value}
                      value={opt.value}
                      className="bg-white text-slate-900 dark:bg-[#16052E] dark:text-white"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#3E0A6E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#5B21B6] dark:bg-[#F5A800] dark:text-[#1A0533] dark:hover:bg-[#FBBF24] whitespace-nowrap shrink-0"
                >
                  Search ({matches.length})
                </button>
              </div>
            </form>

            {showLiveResults && (
              <div
                role="region"
                aria-label="Instant search results"
                className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/12 dark:bg-[#190633]"
              >
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3.5 py-2 dark:border-white/10 dark:bg-white/[0.04]">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-purple-200 tabular-nums">
                    {matches.length} {matches.length === 1 ? 'listing' : 'listings'} found
                  </span>
                  <button
                    type="button"
                    onClick={submitGlobalSearch}
                    className="text-[11px] font-bold text-[#3E0A6E] hover:underline dark:text-[#FDE047]"
                  >
                    View all results →
                  </button>
                </div>

                {matches.length === 0 ? (
                  <div className="p-5 text-center">
                    <p className="text-xs font-semibold text-slate-800 dark:text-white">
                      No matching properties found
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-purple-200/70">
                      Try searching Ilorin, Ibadan, Osogbo, Lagos, or Abuja.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-white/10">
                    {matches.slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectListing(item.id)}
                        className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-purple-50/70 dark:hover:bg-white/[0.06]"
                      >
                        <img
                          src={item.images[0]}
                          alt={item.title}
                          className="h-11 w-14 shrink-0 rounded-lg object-cover bg-slate-200 dark:bg-slate-800"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {item.title}
                            </span>
                            {isListingApprovedPublic(item) && (
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-purple-200/70">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {item.location.neighbourhood}, {item.location.city} ·{' '}
                              <span className="capitalize">{item.sector}</span>
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold text-[#3E0A6E] tabular-nums dark:text-[#FDE047]">
                          {formatPrice(item.price, true)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
