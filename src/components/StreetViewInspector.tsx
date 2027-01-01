import React, { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { EyeOff } from 'lucide-react';
import {
  dispatchMapsLoadFailed,
  dispatchQuotaExceeded,
  isMapsNetworkError,
  isMapsQuotaError,
  useMapsUnavailable,
} from '../utils/mapsQuota';

interface StreetViewInspectorProps {
  lat: number;
  lng: number;
  panoId?: string;
  heightClassName?: string;
}

export const StreetViewInspector: React.FC<StreetViewInspectorProps> = ({
  lat,
  lng,
  panoId,
  heightClassName = 'h-[340px] sm:h-[440px]',
}) => {
  const streetViewLib = useMapsLibrary('streetView');
  const mapsUnavailable = useMapsUnavailable();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panoInstanceRef = useRef<google.maps.StreetViewPanorama | null>(null);

  useEffect(() => {
    if (mapsUnavailable || !streetViewLib || !containerRef.current) return;

    try {
      const options: google.maps.StreetViewPanoramaOptions = panoId
        ? {
            pano: panoId,
            visible: true,
            pov: { heading: 100, pitch: 0 },
            addressControl: true,
            linksControl: true,
            panControl: true,
            zoomControl: true,
            fullscreenControl: true,
            enableCloseButton: false,
            motionTracking: false,
            motionTrackingControl: false,
          }
        : {
            position: { lat, lng },
            visible: true,
            pov: { heading: 100, pitch: 0 },
            addressControl: true,
            linksControl: true,
            panControl: true,
            zoomControl: true,
            fullscreenControl: true,
            enableCloseButton: false,
            motionTracking: false,
            motionTrackingControl: false,
          };

      const pano = new streetViewLib.StreetViewPanorama(containerRef.current, options);
      panoInstanceRef.current = pano;

      return () => {
        pano.setVisible(false);
        panoInstanceRef.current = null;
      };
    } catch (err) {
      if (isMapsQuotaError(err)) {
        dispatchQuotaExceeded();
      } else if (isMapsNetworkError(err)) {
        dispatchMapsLoadFailed();
      }
      return undefined;
    }
  }, [streetViewLib, mapsUnavailable, lat, lng, panoId]);

  if (mapsUnavailable || !streetViewLib) {
    return (
      <div
        className={`flex ${heightClassName} w-full flex-col items-center justify-center gap-2 rounded-xl bg-slate-100 p-4 text-center text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300`}
      >
        <EyeOff className="h-5 w-5 text-slate-400" />
        <span>
          {mapsUnavailable
            ? '360° Street View unavailable while offline. Open Google Maps to inspect coordinates.'
            : 'Loading 360° Street View verification...'}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label="Interactive Google Street View location verification"
      className={`${heightClassName} w-full min-h-[240px] rounded-xl overflow-hidden bg-slate-900`}
    />
  );
};
