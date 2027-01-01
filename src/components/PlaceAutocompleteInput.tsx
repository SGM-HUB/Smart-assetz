import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Navigation, X } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { CityName } from '../types/marketplace';
import {
  dispatchMapsLoadFailed,
  dispatchQuotaExceeded,
  inferNigerianHubCity,
  isMapsNetworkError,
  isMapsQuotaError,
} from '../utils/mapsQuota';

export interface SelectedPlaceResult {
  address: string;
  formattedAddress: string;
  neighbourhood: string;
  city?: CityName;
  state?: string;
  placeId?: string;
  lat: number;
  lng: number;
}

interface PlaceAutocompleteInputProps {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  onPlaceSelected: (place: SelectedPlaceResult) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  inputClassName?: string;
  clearable?: boolean;
  required?: boolean;
}

const FALLBACK_HUB_SUGGESTIONS: SelectedPlaceResult[] = [
  {
    address: 'Tanke Tippa Garage Road, Tanke, Ilorin',
    formattedAddress: 'Tanke Tippa Garage Rd, Tanke, Ilorin, Kwara, Nigeria',
    neighbourhood: 'Tanke',
    city: 'Ilorin',
    state: 'Kwara',
    lat: 8.4812,
    lng: 4.6145,
  },
  {
    address: 'Admiralty Way, Lekki Phase 1, Lagos',
    formattedAddress: 'Admiralty Way, Lekki Phase 1, Lagos, Nigeria',
    neighbourhood: 'Lekki Phase 1',
    city: 'Lagos',
    state: 'Lagos',
    lat: 6.4474,
    lng: 3.4723,
  },
  {
    address: 'Adetokunbo Ademola Crescent, Wuse II, Abuja',
    formattedAddress: 'Adetokunbo Ademola Cres, Wuse II, Abuja FCT, Nigeria',
    neighbourhood: 'Wuse II',
    city: 'Abuja',
    state: 'FCT',
    lat: 9.0765,
    lng: 7.4698,
  },
  {
    address: 'Bodija-UI Road, Old Bodija, Ibadan',
    formattedAddress: 'Old Bodija, Ibadan, Oyo, Nigeria',
    neighbourhood: 'Old Bodija',
    city: 'Ibadan',
    state: 'Oyo',
    lat: 7.4231,
    lng: 3.9087,
  },
  {
    address: 'Oke-Fia GRA, Osogbo',
    formattedAddress: 'Oke-Fia GRA, Osogbo, Osun, Nigeria',
    neighbourhood: 'Oke-Fia',
    city: 'Osogbo',
    state: 'Osun',
    lat: 7.7827,
    lng: 4.5418,
  },
];

export const PlaceAutocompleteInput: React.FC<PlaceAutocompleteInputProps> = ({
  id,
  value,
  onChange,
  onPlaceSelected,
  placeholder = 'Search Nigerian street, estate, or landmark...',
  ariaLabel = 'Search street address or landmark',
  className = '',
  inputClassName = '',
  clearable = true,
  required = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const { suggestions, isLoading, resetSession } = useAutocompleteSuggestions(value, {
    includedRegionCodes: ['ng'],
  });

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const fallbackMatches = React.useMemo(() => {
    if (suggestions.length > 0 || value.trim().length < 2) return [];
    const q = value.trim().toLowerCase();
    return FALLBACK_HUB_SUGGESTIONS.filter(
      (item) =>
        item.address.toLowerCase().includes(q) ||
        item.neighbourhood.toLowerCase().includes(q) ||
        (item.city && item.city.toLowerCase().includes(q))
    );
  }, [suggestions.length, value]);

  const handleSelectPrediction = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    const pred = suggestion.placePrediction;
    if (!pred) return;
    setSelecting(true);
    try {
      const place = pred.toPlace();
      await place.fetchFields({
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'addressComponents'],
      });

      const loc = place.location;
      const lat = loc ? loc.lat() : 6.4541;
      const lng = loc ? loc.lng() : 3.3947;
      const formatted = place.formattedAddress || pred.text.toString();
      const display =
        (typeof place.displayName === 'string' ? place.displayName : '') ||
        pred.mainText?.toString() ||
        formatted;

      let stateName: string | undefined;
      let neighbourhood = pred.mainText?.toString() || '';

      const comps = place.addressComponents || [];
      for (const comp of comps) {
        if (comp.types.includes('administrative_area_level_1') && comp.longText) {
          stateName = comp.longText.replace(/\s+State$/i, '');
        }
        if (
          (comp.types.includes('sublocality_level_1') ||
            comp.types.includes('neighborhood') ||
            comp.types.includes('locality')) &&
          comp.longText
        ) {
          neighbourhood = comp.longText;
        }
      }

      const detectedCity = inferNigerianHubCity(`${formatted} ${display} ${stateName || ''}`);
      onChange(formatted);
      setOpen(false);
      setActiveIndex(-1);
      resetSession();
      onPlaceSelected({
        address: display || formatted,
        formattedAddress: formatted,
        neighbourhood: neighbourhood || detectedCity || 'Central District',
        city: detectedCity,
        state: stateName || detectedCity,
        placeId: place.id,
        lat,
        lng,
      });
    } catch (err) {
      if (isMapsQuotaError(err)) {
        dispatchQuotaExceeded();
      } else if (isMapsNetworkError(err)) {
        dispatchMapsLoadFailed();
      }
    } finally {
      setSelecting(false);
    }
  };

  const handleSelectFallback = (item: SelectedPlaceResult) => {
    onChange(item.formattedAddress);
    setOpen(false);
    setActiveIndex(-1);
    resetSession();
    onPlaceSelected(item);
  };

  const totalCount = suggestions.length > 0 ? suggestions.length : fallbackMatches.length;
  const showMenu = open && value.trim().length >= 2 && (totalCount > 0 || isLoading);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showMenu || totalCount === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalCount);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? totalCount - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      if (suggestions.length > 0 && suggestions[activeIndex]) {
        void handleSelectPrediction(suggestions[activeIndex]);
      } else if (fallbackMatches[activeIndex]) {
        handleSelectFallback(fallbackMatches[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full min-w-0 ${className}`}>
      <div className="relative flex items-center">
        <MapPin className="pointer-events-none absolute left-3 h-4 w-4 shrink-0 text-violet-700 dark:text-violet-400" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={showMenu}
          aria-autocomplete="list"
          aria-label={ariaLabel}
          required={required}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`h-10 w-full rounded-xl border border-slate-200 bg-white pr-8 pl-9 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white ${inputClassName}`}
        />
        {(isLoading || selecting) ? (
          <Loader2 className="absolute right-2.5 h-3.5 w-3.5 animate-spin text-violet-600" />
        ) : (
          clearable &&
          value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                resetSession();
                setOpen(false);
              }}
              aria-label="Clear location query"
              className="absolute right-2 rounded-md p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )
        )}
      </div>

      {showMenu && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {isLoading && suggestions.length === 0 && (
            <li className="px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
              Searching Nigerian places & streets...
            </li>
          )}

          {suggestions.map((sug, index) => {
            const pred = sug.placePrediction;
            if (!pred) return null;
            const main = pred.mainText?.toString() || pred.text.toString();
            const secondary = pred.secondaryText?.toString() || '';
            const active = index === activeIndex;
            return (
              <li key={pred.placeId || `${main}-${index}`} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => void handleSelectPrediction(sug)}
                  className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-violet-50 text-violet-900 dark:bg-violet-950/60 dark:text-white'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5B21B6] dark:text-violet-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {main}
                    </div>
                    {secondary && (
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {secondary}
                      </div>
                    )}
                  </div>
                </button>
              </li>
            );
          })}

          {suggestions.length === 0 &&
            fallbackMatches.map((item, index) => {
              const active = index === activeIndex;
              return (
                <li key={item.formattedAddress} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onClick={() => handleSelectFallback(item)}
                    className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-violet-50 text-violet-900 dark:bg-violet-950/60 dark:text-white'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {item.address}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        Verified Nigerian Hub · {item.city}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
};
