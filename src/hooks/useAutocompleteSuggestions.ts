import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  dispatchMapsLoadFailed,
  dispatchQuotaExceeded,
  HAS_GOOGLE_MAPS_KEY,
  isMapsNetworkError,
  isMapsQuotaError,
  useMapsUnavailable,
} from '../utils/mapsQuota';

export interface UseAutocompleteSuggestionsResult {
  suggestions: google.maps.places.AutocompleteSuggestion[];
  isLoading: boolean;
  resetSession: () => void;
}

export function useAutocompleteSuggestions(
  inputString: string,
  requestOptions: Partial<google.maps.places.AutocompleteRequest> = {}
): UseAutocompleteSuggestionsResult {
  const placesLib = useMapsLibrary('places');
  const mapsUnavailable = useMapsUnavailable();

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const requestOptionsRef = useRef(requestOptions);
  requestOptionsRef.current = requestOptions;

  const regionKey = requestOptions.includedRegionCodes?.join(',') ?? '';
  const typeKey = requestOptions.includedPrimaryTypes?.join(',') ?? '';

  useEffect(() => {
    if (!HAS_GOOGLE_MAPS_KEY || mapsUnavailable || !placesLib) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    const trimmed = inputString.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      lastFetchedKeyRef.current = null;
      return;
    }

    const fetchKey = `${trimmed}|${regionKey}|${typeKey}`;
    if (lastFetchedKeyRef.current === fetchKey) {
      return;
    }

    try {
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }
    } catch {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        lastFetchedKeyRef.current = fetchKey;
        const { AutocompleteSuggestion } = placesLib;
        const request: google.maps.places.AutocompleteRequest = {
          input: trimmed,
          includedRegionCodes: ['ng'],
          ...requestOptionsRef.current,
          sessionToken: sessionTokenRef.current || undefined,
        };
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
        if (!cancelled) {
          setSuggestions(res.suggestions || []);
        }
      } catch (err) {
        if (!cancelled) {
          setSuggestions([]);
          if (isMapsQuotaError(err)) {
            dispatchQuotaExceeded();
          } else if (isMapsNetworkError(err)) {
            dispatchMapsLoadFailed();
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, mapsUnavailable, inputString, regionKey, typeKey]);

  return {
    suggestions,
    isLoading,
    resetSession: () => {
      sessionTokenRef.current = null;
      lastFetchedKeyRef.current = null;
      setSuggestions([]);
    },
  };
}
