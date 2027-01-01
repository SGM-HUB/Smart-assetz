import React, { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Layers, MapPin } from 'lucide-react';
import {
  GMP_ATTRIBUTION_ID,
  GMP_DEMO_MAP_ID,
  useMapsUnavailable,
} from '../utils/mapsQuota';

interface LocationMapPreviewProps {
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  heightClassName?: string;
  interactivePin?: boolean;
  onPinMove?: (lat: number, lng: number) => void;
  onInspectFullMap?: () => void;
}

const MiniCameraSync: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);
  return null;
};

export const LocationMapPreview: React.FC<LocationMapPreviewProps> = ({
  lat,
  lng,
  label,
  sublabel,
  heightClassName = 'h-48',
  interactivePin = false,
  onPinMove,
  onInspectFullMap,
}) => {
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const mapsUnavailable = useMapsUnavailable();
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  return (
    <div className="space-y-2">
      <div className={`relative w-full ${heightClassName} overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950`}>
        {mapsUnavailable ? (
          <div className="flex h-full flex-col items-center justify-center p-4 text-center">
            <MapPin className="h-6 w-6 text-[#5B21B6]" />
            <p className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">{label}</p>
            {sublabel && <p className="text-[11px] text-slate-500">{sublabel}</p>}
            <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
              {lat.toFixed(5)}°N, {lng.toFixed(5)}°E
            </p>
          </div>
        ) : (
          <GoogleMap
            defaultCenter={{ lat, lng }}
            defaultZoom={15}
            mapId={GMP_DEMO_MAP_ID}
            mapTypeId={mapTypeId}
            gestureHandling="greedy"
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
            onClick={(ev) => {
              if (!interactivePin || !onPinMove || !ev.detail.latLng) return;
              onPinMove(ev.detail.latLng.lat, ev.detail.latLng.lng);
            }}
            className="h-full w-full"
          >
            <MiniCameraSync lat={lat} lng={lng} />
            <AdvancedMarker position={{ lat, lng }} title={label}>
              <Pin background="#5B21B6" glyphColor="#FFFFFF" borderColor="#FFFFFF" />
            </AdvancedMarker>
          </GoogleMap>
        )}

        {!mapsUnavailable && (
          <div className="absolute top-2 right-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMapTypeId((p) => (p === 'roadmap' ? 'hybrid' : 'roadmap'))}
              className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-900 shadow-sm hover:bg-violet-50"
            >
              <Layers className="h-3 w-3 text-[#5B21B6]" />
              {mapTypeId === 'hybrid' ? 'Road Map' : 'Satellite'}
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
          {lat.toFixed(5)}° N, {lng.toFixed(5)}° E
          {interactivePin ? ' · Click map to fine-tune pin' : ''}
        </span>
        <div className="flex items-center gap-2">
          {onInspectFullMap && (
            <button
              type="button"
              onClick={onInspectFullMap}
              className="inline-flex items-center gap-1 rounded-lg bg-[#5B21B6] px-2.5 py-1 font-semibold text-white hover:bg-[#7C3AED]"
            >
              <MapPin className="h-3 w-3" />
              Track & Verify on Full Map
            </button>
          )}
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline dark:text-violet-400"
          >
            <ExternalLink className="h-3 w-3" />
            Google Maps
          </a>
        </div>
      </div>
    </div>
  );
};
