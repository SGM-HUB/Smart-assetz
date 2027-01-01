import React, { useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Check,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  Layers,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';
import { Listing } from '../types/marketplace';
import {
  GMP_ATTRIBUTION_ID,
  GMP_DEMO_MAP_ID,
  GOOGLE_MAPS_API_KEY,
  HAS_GOOGLE_MAPS_KEY,
  useMapsUnavailable,
} from '../utils/mapsQuota';
import { StreetViewInspector } from './StreetViewInspector';

interface InspectionLocationProofProps {
  listing: Listing;
  compact?: boolean;
  heading?: string;
  onInspectFullMap?: () => void;
}

const MiniCameraSync: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);
  return null;
};

export function buildStreetViewThumbnailUrl(lat: number, lng: number): string {
  const url = new URL('https://maps.googleapis.com/maps/api/streetview');
  url.searchParams.set('location', `${lat},${lng}`);
  url.searchParams.set('size', '600x360');
  url.searchParams.set('fov', '85');
  url.searchParams.set('pitch', '0');
  url.searchParams.set('radius', '150');
  url.searchParams.set('return_error_code', 'true');
  url.searchParams.set('source', 'outdoor');
  url.searchParams.set('key', GOOGLE_MAPS_API_KEY);
  url.searchParams.set('solution_id', GMP_ATTRIBUTION_ID);
  return url.toString();
}

export const InspectionLocationProof: React.FC<InspectionLocationProofProps> = ({
  listing,
  compact = false,
  heading = 'Verified Location Pin & Street View Preview',
  onInspectFullMap,
}) => {
  const lat = listing.location.coordinates.lat;
  const lng = listing.location.coordinates.lng;
  const hasValidCoords =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0);

  const mapsUnavailable = useMapsUnavailable();
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [infoOpen, setInfoOpen] = useState(false);
  const [show360View, setShow360View] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [svImgStatus, setSvImgStatus] = useState<'loading' | 'loaded' | 'error'>(
    HAS_GOOGLE_MAPS_KEY && !mapsUnavailable && hasValidCoords ? 'loading' : 'error'
  );
  const [markerRef, marker] = useAdvancedMarkerRef();

  const streetViewUrl = useMemo(() => {
    if (!HAS_GOOGLE_MAPS_KEY || !hasValidCoords) return '';
    return buildStreetViewThumbnailUrl(lat, lng);
  }, [lat, lng, hasValidCoords]);

  useEffect(() => {
    setInfoOpen(false);
    setShow360View(false);
    setCopiedCoords(false);
    setSvImgStatus(
      HAS_GOOGLE_MAPS_KEY && !mapsUnavailable && hasValidCoords ? 'loading' : 'error'
    );
  }, [listing.id, lat, lng, mapsUnavailable, hasValidCoords]);

  const coordsText = hasValidCoords
    ? `${lat.toFixed(5)}°, ${lng.toFixed(5)}°`
    : 'Coordinates unavailable';
  const rawGpsString = hasValidCoords ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : '';
  const googleMapsPinUrl = hasValidCoords
    ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
    : '#';
  const googleDirectionsUrl = hasValidCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
    : '#';
  const googleStreetViewExternalUrl = hasValidCoords
    ? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`
    : '#';

  const panelHeightClass = compact ? 'h-40 sm:h-44' : 'h-44 sm:h-48';

  const handleCopyCoords = async () => {
    if (!rawGpsString) return;
    try {
      await navigator.clipboard.writeText(rawGpsString);
      setCopiedCoords(true);
      window.setTimeout(() => setCopiedCoords(false), 2000);
    } catch {
      // Ignore clipboard permission denials in embedded contexts
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/70">
      {/* Header Row */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
          <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
            {heading}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {hasValidCoords && (
            <button
              type="button"
              onClick={handleCopyCoords}
              title="Copy exact GPS coordinates"
              className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums transition-colors hover:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {copiedCoords ? (
                <>
                  <Check className="h-3 w-3 text-[#059669]" />
                  Copied GPS
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 text-slate-400" />
                  {coordsText}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Interactive 360° Street View Expanded Mode OR Side-by-Side Map Pin + Street View Thumbnail */}
      {show360View && hasValidCoords ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] text-white">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Eye className="h-3.5 w-3.5 text-emerald-400" />
              Interactive 360° Street View · {listing.location.address}
            </span>
            <button
              type="button"
              onClick={() => setShow360View(false)}
              className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 font-semibold text-white hover:bg-white/25"
            >
              <X className="h-3 w-3" />
              Back to Map &amp; Thumbnail
            </button>
          </div>
          <StreetViewInspector
            lat={lat}
            lng={lng}
            heightClassName="h-56 sm:h-64"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {/* Interactive Map Pin Panel */}
          <div
            className={`relative w-full ${panelHeightClass} overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900`}
          >
            {!mapsUnavailable && HAS_GOOGLE_MAPS_KEY && hasValidCoords ? (
              <>
                <GoogleMap
                  key={`insp-map-${listing.id}`}
                  defaultCenter={{ lat, lng }}
                  defaultZoom={16}
                  mapId={GMP_DEMO_MAP_ID}
                  mapTypeId={mapTypeId}
                  gestureHandling="greedy"
                  mapTypeControl={false}
                  streetViewControl={false}
                  fullscreenControl={false}
                  internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
                  className="h-full w-full"
                >
                  <MiniCameraSync lat={lat} lng={lng} />
                  <AdvancedMarker
                    ref={markerRef}
                    position={{ lat, lng }}
                    title={`${listing.title} (${rawGpsString})`}
                    onClick={() => setInfoOpen((prev) => !prev)}
                  >
                    <Pin
                      background="#5B21B6"
                      glyphColor="#FFFFFF"
                      borderColor="#FFFFFF"
                    />
                  </AdvancedMarker>

                  {infoOpen && marker && (
                    <InfoWindow
                      anchor={marker}
                      maxWidth={220}
                      onCloseClick={() => setInfoOpen(false)}
                    >
                      <div className="p-0.5 text-slate-900">
                        <div className="text-[11px] font-bold leading-tight">
                          {listing.title}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-600">
                          {listing.location.address}, {listing.location.city}
                        </div>
                        <div className="mt-1 font-mono text-[10px] font-semibold text-[#5B21B6] tabular-nums">
                          GPS: {lat.toFixed(5)}° N, {lng.toFixed(5)}° E
                        </div>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>

                {/* Top-Right Road/Satellite Toggle */}
                <button
                  type="button"
                  onClick={() =>
                    setMapTypeId((p) => (p === 'roadmap' ? 'hybrid' : 'roadmap'))
                  }
                  className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[10px] font-bold text-slate-900 shadow-xs hover:bg-violet-50"
                >
                  <Layers className="h-3 w-3 text-[#5B21B6]" />
                  {mapTypeId === 'hybrid' ? 'Road' : 'Satellite'}
                </button>

                {/* Bottom-Left Pin Coordinate Overlay */}
                <button
                  type="button"
                  onClick={() => setInfoOpen((prev) => !prev)}
                  className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-lg bg-slate-950/80 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-xs hover:bg-slate-950"
                >
                  <MapPin className="h-3 w-3 text-emerald-400" />
                  <span className="font-mono tabular-nums">
                    {lat.toFixed(4)}, {lng.toFixed(4)}
                  </span>
                  <span className="text-slate-300">· Pin Info</span>
                </button>
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-3 text-center">
                <MapPin className="h-5 w-5 text-[#5B21B6] dark:text-violet-400" />
                <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                  {listing.location.address}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {listing.location.neighbourhood}, {listing.location.city}
                </p>
                <p className="mt-1 font-mono text-[11px] font-semibold text-[#059669] tabular-nums">
                  GPS {coordsText}
                </p>
              </div>
            )}
          </div>

          {/* Street View Thumbnail Panel */}
          <div
            className={`relative w-full ${panelHeightClass} overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800`}
          >
            {HAS_GOOGLE_MAPS_KEY &&
            !mapsUnavailable &&
            hasValidCoords &&
            svImgStatus !== 'error' ? (
              <>
                {svImgStatus === 'loading' && (
                  <div className="absolute inset-0 animate-pulse bg-slate-200 dark:bg-slate-800" />
                )}
                <img
                  src={streetViewUrl}
                  alt={`Street View thumbnail for ${listing.location.address}, ${listing.location.city}`}
                  onLoad={() => setSvImgStatus('loaded')}
                  onError={() => setSvImgStatus('error')}
                  className={`h-full w-full object-cover transition-opacity duration-300 ${
                    svImgStatus === 'loaded' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />

                <div className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-lg bg-slate-950/75 px-2 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                  <Eye className="h-3 w-3 text-emerald-400" />
                  Street View Preview
                </div>

                <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2">
                  <span className="truncate text-[10px] font-medium text-slate-200">
                    {listing.location.neighbourhood}, {listing.location.city}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShow360View(true)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-900 shadow-xs hover:bg-violet-50"
                  >
                    <Compass className="h-3 w-3 text-[#5B21B6]" />
                    360° View
                  </button>
                </div>
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center bg-slate-100 p-3 text-center dark:bg-slate-900">
                <Eye className="h-5 w-5 text-slate-400" />
                <p className="mt-1 text-xs font-bold text-slate-800 dark:text-slate-200">
                  {mapsUnavailable || !HAS_GOOGLE_MAPS_KEY
                    ? 'Street View Preview Offline'
                    : 'No Street-Level Photo at Pin'}
                </p>
                <p className="mt-0.5 max-w-[220px] text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                  {mapsUnavailable || !HAS_GOOGLE_MAPS_KEY
                    ? 'Use Google Maps link below to inspect exact coordinates.'
                    : 'Private gated lane or unmapped road — inspect Satellite view on the map pin.'}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                  {!mapsUnavailable && HAS_GOOGLE_MAPS_KEY && (
                    <button
                      type="button"
                      onClick={() => setMapTypeId('hybrid')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-800 hover:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <Layers className="h-3 w-3 text-[#5B21B6] dark:text-violet-400" />
                      Satellite View
                    </button>
                  )}
                  {hasValidCoords && (
                    <a
                      href={googleStreetViewExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-800 hover:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Google Street View
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer Address & Navigation Links */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0 flex-1 truncate font-medium text-slate-700 dark:text-slate-300">
          {listing.location.address}, {listing.location.neighbourhood},{' '}
          {listing.location.city}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {onInspectFullMap && (
            <button
              type="button"
              onClick={onInspectFullMap}
              className="inline-flex items-center gap-1 rounded-lg bg-[#5B21B6] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#7C3AED]"
            >
              <Navigation className="h-3 w-3" />
              Full Map
            </button>
          )}
          {hasValidCoords && (
            <a
              href={googleDirectionsUrl || googleMapsPinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ExternalLink className="h-3 w-3" />
              Directions
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
