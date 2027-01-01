import React, { useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  Eye,
  Layers,
  MapPin,
  Navigation,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Listing } from '../types/marketplace';
import { formatNaira } from '../utils/marketplace';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import {
  dispatchMapsLoadFailed,
  dispatchQuotaExceeded,
  GMP_ATTRIBUTION_ID,
  GMP_DEMO_MAP_ID,
  HAS_GOOGLE_MAPS_KEY,
  isMapsNetworkError,
  isMapsQuotaError,
  useMapsUnavailable,
} from '../utils/mapsQuota';
import { PlaceAutocompleteInput, SelectedPlaceResult } from './PlaceAutocompleteInput';
import { StreetViewInspector } from './StreetViewInspector';

interface InteractiveMapViewProps {
  listings: Listing[];
  title?: string;
  focusedListingId?: string;
  initialCenter?: { lat: number; lng: number } | null;
  initialSearchText?: string;
  heightClassName?: string;
}

const DEFAULT_NIGERIA_CENTER = { lat: 7.95, lng: 4.95 };

const ListingAdvancedPin: React.FC<{
  listing: Listing;
  isSelected: boolean;
  onSelect: () => void;
}> = ({ listing, isSelected, onSelect }) => {
  const { lat, lng } = listing.location.coordinates;
  const approved = isListingApprovedPublic(listing);

  return (
    <AdvancedMarker
      position={{ lat, lng }}
      title={`${listing.title} — ${formatNaira(listing.price, true)}`}
      onClick={onSelect}
      zIndex={isSelected ? 50 : 10}
    >
      <div
        className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold shadow-md transition-transform cursor-pointer border ${
          isSelected
            ? 'scale-110 bg-[#5B21B6] text-white border-white ring-2 ring-violet-400'
            : approved
              ? 'bg-white text-slate-900 border-emerald-600/40 hover:scale-105 dark:bg-slate-900 dark:text-white dark:border-emerald-500/50'
              : 'bg-amber-50 text-amber-900 border-amber-500/50 hover:scale-105'
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full shrink-0 ${
            isSelected ? 'bg-emerald-300' : approved ? 'bg-[#059669]' : 'bg-amber-500'
          }`}
        />
        <span>{formatNaira(listing.price, true)}</span>
      </div>
    </AdvancedMarker>
  );
};

const CameraFocusController: React.FC<{
  center: { lat: number; lng: number };
  zoom: number;
}> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center.lat, center.lng, zoom]);
  return null;
};

export const InteractiveMapView: React.FC<InteractiveMapViewProps> = ({
  listings,
  title = 'Live Nigerian Property Verification Map',
  focusedListingId,
  initialCenter = null,
  initialSearchText = '',
  heightClassName = 'h-[360px] sm:h-[460px]',
}) => {
  const { navigate } = useMarketplace();
  const streetViewLib = useMapsLibrary('streetView');
  const mapsUnavailable = useMapsUnavailable();

  const [selectedId, setSelectedId] = useState<string>(
    focusedListingId || listings[0]?.id || ''
  );
  const [searchPlaceText, setSearchPlaceText] = useState(initialSearchText);
  const [searchedPin, setSearchedPin] = useState<SelectedPlaceResult | null>(null);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [viewStreetMode, setViewStreetMode] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const [streetViewStatus, setStreetViewStatus] = useState<
    'checking' | 'available' | 'unavailable'
  >('checking');
  const [streetViewPanoId, setStreetViewPanoId] = useState<string | undefined>(undefined);
  const [streetViewDesc, setStreetViewDesc] = useState<string>('');

  const [searchedMarkerRef, searchedMarker] = useAdvancedMarkerRef();

  const selected = useMemo(
    () => listings.find((l) => l.id === selectedId) || listings[0] || null,
    [listings, selectedId]
  );

  useEffect(() => {
    if (focusedListingId && listings.some((l) => l.id === focusedListingId)) {
      setSelectedId(focusedListingId);
      setViewStreetMode(false);
    }
  }, [focusedListingId, listings]);

  const activeCoords = useMemo(() => {
    if (searchedPin) return { lat: searchedPin.lat, lng: searchedPin.lng };
    if (selected) return { lat: selected.location.coordinates.lat, lng: selected.location.coordinates.lng };
    if (initialCenter) return initialCenter;
    return DEFAULT_NIGERIA_CENTER;
  }, [searchedPin, selected, initialCenter]);

  const activeZoom = useMemo(() => {
    if (searchedPin || focusedListingId || selected) return 16;
    if (initialCenter) return 13;
    return 6;
  }, [searchedPin, focusedListingId, selected, initialCenter]);

  // Programmatic StreetViewService verification around the selected property / searched address
  useEffect(() => {
    if (!HAS_GOOGLE_MAPS_KEY || mapsUnavailable || !streetViewLib) {
      setStreetViewStatus('unavailable');
      return;
    }

    let cancelled = false;
    setStreetViewStatus('checking');
    setStreetViewPanoId(undefined);
    setStreetViewDesc('');

    try {
      const sv = new streetViewLib.StreetViewService();
      sv.getPanorama({
        location: activeCoords,
        radius: 350,
        preference: streetViewLib.StreetViewPreference.NEAREST,
        source: streetViewLib.StreetViewSource.DEFAULT,
      })
        .then((res: google.maps.StreetViewResponse) => {
          if (cancelled) return;
          const pano = res.data?.location?.pano;
          if (pano) {
            setStreetViewPanoId(pano);
            setStreetViewDesc(res.data?.location?.description || '');
            setStreetViewStatus('available');
          } else {
            setStreetViewStatus('unavailable');
          }
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          if (isMapsQuotaError(err)) {
            dispatchQuotaExceeded();
          } else if (isMapsNetworkError(err)) {
            dispatchMapsLoadFailed();
          }
          setStreetViewStatus('unavailable');
        });
    } catch (err) {
      if (isMapsNetworkError(err)) {
        dispatchMapsLoadFailed();
      }
      setStreetViewStatus('unavailable');
    }

    return () => {
      cancelled = true;
    };
  }, [streetViewLib, mapsUnavailable, activeCoords.lat, activeCoords.lng]);

  const handlePlaceSelected = (place: SelectedPlaceResult) => {
    setSearchedPin(place);
    setViewStreetMode(false);
    setInfoOpen(true);

    // Automatically highlight nearest listing within ~15km if available
    if (listings.length > 0) {
      let nearest = listings[0];
      let minDist = Infinity;
      for (const item of listings) {
        const dLat = item.location.coordinates.lat - place.lat;
        const dLng = item.location.coordinates.lng - place.lng;
        const dist = dLat * dLat + dLng * dLng;
        if (dist < minDist) {
          minDist = dist;
          nearest = item;
        }
      }
      if (minDist < 0.04) {
        setSelectedId(nearest.id);
      }
    }
  };

  const inspectLat = selected ? selected.location.coordinates.lat : activeCoords.lat;
  const inspectLng = selected ? selected.location.coordinates.lng : activeCoords.lng;
  const externalGoogleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${inspectLat},${inspectLng}`;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
      {/* Map Header & Address Autocomplete Bar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 px-3.5 py-3 sm:px-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {title}
            </h3>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#059669] dark:bg-emerald-950/50 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              Physical Verification Ready
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Search any Nigerian street or inspect Satellite & Street View to confirm a property physically exists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:min-w-[360px]">
          <div className="min-w-0 flex-1">
            <PlaceAutocompleteInput
              id="interactive-map-autocomplete"
              value={searchPlaceText}
              onChange={(val) => {
                setSearchPlaceText(val);
                if (!val.trim()) setSearchedPin(null);
              }}
              onPlaceSelected={handlePlaceSelected}
              placeholder="Jump to street, estate, or hotel..."
              ariaLabel="Jump to location on Google Map"
              inputClassName="h-9 text-xs"
            />
          </div>

          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-950 shrink-0">
            <button
              type="button"
              onClick={() => {
                setViewStreetMode(false);
                setMapTypeId('roadmap');
              }}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                !viewStreetMode && mapTypeId === 'roadmap'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Map
            </button>
            <button
              type="button"
              onClick={() => {
                setViewStreetMode(false);
                setMapTypeId('hybrid');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                !viewStreetMode && mapTypeId === 'hybrid'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Layers className="h-3 w-3" />
              Satellite
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Map + Verification Inspector */}
      <div className="grid lg:grid-cols-12">
        {/* Left: Real Google Map / Street View Canvas */}
        <div className="relative lg:col-span-8 bg-slate-100 dark:bg-slate-950">
          {!HAS_GOOGLE_MAPS_KEY || mapsUnavailable ? (
            <div
              className={`flex ${heightClassName} flex-col items-center justify-center p-6 text-center`}
            >
              <Compass className="h-9 w-9 text-[#5B21B6]" />
              <p className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                Interactive Map Preview Unavailable — GPS Active
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                Interactive map tiles are unavailable on this connection. You can inspect the verified GPS coordinates directly in Google Maps below.
              </p>
              {selected && (
                <a
                  href={externalGoogleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Verify Coordinates on Google Maps
                </a>
              )}
            </div>
          ) : viewStreetMode ? (
            <div className="relative">
              <StreetViewInspector
                lat={inspectLat}
                lng={inspectLng}
                panoId={streetViewPanoId}
                heightClassName={heightClassName}
              />
              <button
                type="button"
                onClick={() => setViewStreetMode(false)}
                className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-xl bg-slate-950/85 px-3 py-1.5 text-xs font-semibold text-white shadow-md backdrop-blur-xs hover:bg-slate-900"
              >
                <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                Back to Map View
              </button>
            </div>
          ) : (
            <div className={`relative w-full ${heightClassName}`}>
              <GoogleMap
                defaultCenter={activeCoords}
                defaultZoom={activeZoom}
                mapId={GMP_DEMO_MAP_ID}
                mapTypeId={mapTypeId}
                gestureHandling="greedy"
                streetViewControl
                mapTypeControl={false}
                fullscreenControl
                internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
                className="h-full w-full"
              >
                <CameraFocusController center={activeCoords} zoom={activeZoom} />

                {listings.map((item) => (
                  <ListingAdvancedPin
                    key={item.id}
                    listing={item}
                    isSelected={selected?.id === item.id && !searchedPin}
                    onSelect={() => {
                      setSearchedPin(null);
                      setSelectedId(item.id);
                      setViewStreetMode(false);
                    }}
                  />
                ))}

                {searchedPin && (
                  <>
                    <AdvancedMarker
                      ref={searchedMarkerRef}
                      position={{ lat: searchedPin.lat, lng: searchedPin.lng }}
                      title={searchedPin.formattedAddress}
                      onClick={() => setInfoOpen((prev) => !prev)}
                      zIndex={80}
                    >
                      <Pin
                        background="#5B21B6"
                        glyphColor="#FFFFFF"
                        borderColor="#FFFFFF"
                      />
                    </AdvancedMarker>

                    {infoOpen && searchedMarker && (
                      <InfoWindow
                        anchor={searchedMarker}
                        onCloseClick={() => setInfoOpen(false)}
                      >
                        <div className="max-w-[220px] p-1 text-slate-900">
                          <div className="text-xs font-bold">{searchedPin.address}</div>
                          <div className="mt-0.5 text-[11px] text-slate-600">
                            {searchedPin.formattedAddress}
                          </div>
                        </div>
                      </InfoWindow>
                    )}
                  </>
                )}
              </GoogleMap>

              {/* Floating Quick Satellite / Street View Verification Pill */}
              <div className="pointer-events-none absolute bottom-3 left-3 right-14 flex flex-wrap items-center gap-2">
                {streetViewStatus === 'available' && (
                  <button
                    type="button"
                    onClick={() => setViewStreetMode(true)}
                    className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-xs hover:bg-[#5B21B6]"
                  >
                    <Eye className="h-3.5 w-3.5 text-emerald-400" />
                    Inspect 360° Street View
                  </button>
                )}
                {mapTypeId !== 'hybrid' && (
                  <button
                    type="button"
                    onClick={() => setMapTypeId('hybrid')}
                    className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-lg hover:bg-violet-50"
                  >
                    <Layers className="h-3.5 w-3.5 text-[#5B21B6]" />
                    Aerial Rooftop Verification
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Property Authenticity & Location Verification Drawer */}
        <div className="flex flex-col justify-between border-t border-slate-200 p-4 lg:col-span-4 lg:border-t-0 lg:border-l dark:border-slate-800">
          {selected ? (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#5B21B6] dark:text-violet-400">
                  {selected.sector} LOCATION AUDIT
                </span>
                {isListingApprovedPublic(selected) ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#059669]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    GPS Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Pending Inspection
                  </span>
                )}
              </div>

              <div className="flex gap-3">
                <img
                  src={selected.images[0]}
                  alt={selected.title}
                  className="h-16 w-20 shrink-0 rounded-xl object-cover bg-slate-100 dark:bg-slate-800"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="line-clamp-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                    {selected.title}
                  </h4>
                  <div className="mt-0.5 font-mono text-sm font-extrabold text-[#5B21B6] tabular-nums dark:text-violet-400">
                    {formatNaira(selected.price)}{' '}
                    <span className="font-sans text-[11px] font-normal text-slate-500">
                      {selected.priceUnit}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5B21B6] dark:text-violet-400" />
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {selected.location.address}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selected.location.neighbourhood}, {selected.location.city},{' '}
                      {selected.location.state}
                      {selected.location.landmark ? ` · Near ${selected.location.landmark}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-2 font-mono text-[11px] text-slate-500 tabular-nums dark:border-slate-800">
                  <span>
                    {selected.location.coordinates.lat.toFixed(5)}°N,{' '}
                    {selected.location.coordinates.lng.toFixed(5)}°E
                  </span>
                  <span className="font-sans font-semibold text-[#059669]">Exact Pin</span>
                </div>
              </div>

              {/* Authenticity & Street View Status Box */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center justify-between gap-2 font-bold text-slate-900 dark:text-white">
                  <span className="inline-flex items-center gap-1.5">
                    <Navigation className="h-3.5 w-3.5 text-[#059669]" />
                    Physical Existence Check
                  </span>
                  {streetViewStatus === 'available' && (
                    <span className="text-[10px] font-bold text-[#059669]">Street View Match</span>
                  )}
                </div>

                {streetViewStatus === 'checking' ? (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Scanning Google Street View coverage near this property...
                  </p>
                ) : streetViewStatus === 'available' ? (
                  <div className="mt-1.5 space-y-2">
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      360° Street View imagery confirmed near{' '}
                      <span className="font-semibold">
                        {streetViewDesc || selected.location.neighbourhood}
                      </span>
                      . Inspect the street facade to verify authenticity.
                    </p>
                    <button
                      type="button"
                      onClick={() => setViewStreetMode((prev) => !prev)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {viewStreetMode ? 'Return to Map Pin' : 'Open 360° Street View Inspection'}
                    </button>
                  </div>
                ) : (
                  <div className="mt-1.5 space-y-2">
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Street View car imagery is unavailable on this inner estate road. Switch to Satellite Hybrid view to inspect the building roof/plot boundary directly.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setViewStreetMode(false);
                        setMapTypeId((prev) => (prev === 'hybrid' ? 'roadmap' : 'hybrid'));
                      }}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-[#5B21B6] hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {mapTypeId === 'hybrid' ? 'Switch to Road Map' : 'Inspect Satellite Imagery'}
                    </button>
                  </div>
                )}

                {selected.verificationNote && (
                  <p className="mt-2 flex items-start gap-1.5 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                    <span>{selected.verificationNote}</span>
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800">
              Tap any property pin on the map or search a street address above to verify its real-world location.
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            {selected && (
              <button
                type="button"
                onClick={() => navigate(`/listing/${selected.id}`)}
                className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                Inspect Listing & Documents
              </button>
            )}
            <a
              href={externalGoogleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Pin in Google Maps
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
