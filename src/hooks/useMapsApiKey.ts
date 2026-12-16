'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';

import { ApiError } from '@/lib/api/client';
import { getMapsKey } from '@/lib/api/user';

import { useToast } from '@/hooks/use-toast';
import { logger } from '@/lib/logger';

function getFallbackMapsKey() {
  const runtimeKey =
    typeof window !== 'undefined'
      ? (window as unknown as { __APP_CONFIG__?: { mapsKey?: string } })
          .__APP_CONFIG__?.mapsKey
      : '';

  return runtimeKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';
}

/**
 * Resolves the Google Maps API key: the signed-in user's saved key, else the
 * runtime/env fallback. Listens for `maps-api-key-updated` window events.
 */
export function useMapsApiKey() {
  const { data: session, status: sessionStatus } = useSession();
  const userId = session?.user?.id;
  const { toast } = useToast();
  const [mapsApiKey, setMapsApiKey] = useState('');

  // Tracks the key that the <Script> tag was actually mounted with. The Google
  // Maps JS API cannot be safely reloaded with a different key once it has
  // already been injected into the document — doing so redefines the entire
  // `google.maps` namespace and leaves the already-created map instance out of
  // sync with it, causing "InvalidValueError: setMap: not an instance of Map".
  // So once a key has loaded the script, any change to the key triggers a full
  // page reload instead of swapping the <Script src> in place.
  const activeMapsApiKeyRef = useRef('');

  const applyMapsApiKey = useCallback((nextKey: string) => {
    const active = activeMapsApiKeyRef.current;
    if (active && nextKey && nextKey !== active) {
      window.location.reload();
      return;
    }
    if (!active && nextKey) {
      activeMapsApiKeyRef.current = nextKey;
    }
    setMapsApiKey(nextKey);
  }, []);

  const loadMapsApiKey = useCallback(async () => {
    const fallback = getFallbackMapsKey();

    if (sessionStatus === 'loading') return;

    if (!userId || userId === 'anonymous-user') {
      applyMapsApiKey(fallback);
      return;
    }

    try {
      const data = await getMapsKey();
      applyMapsApiKey(data.apiKey || fallback);
    } catch (error) {
      logger.error('Failed to load Google Maps API key:', error);
      toast({
        title: 'Could not load Google Maps API key',
        description:
          error instanceof ApiError
            ? error.message
            : 'Could not retrieve your saved API key. Please try again.',
        variant: 'destructive',
      });
      applyMapsApiKey(fallback);
    }
  }, [userId, sessionStatus, applyMapsApiKey, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadMapsApiKey();
  }, [loadMapsApiKey]);

  useEffect(() => {
    const onMapsKeyUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ apiKey?: string }>).detail;
      const providedApiKey = detail?.apiKey?.trim();

      if (providedApiKey !== undefined) {
        applyMapsApiKey(providedApiKey || getFallbackMapsKey());
      }
      void loadMapsApiKey();
    };

    window.addEventListener('maps-api-key-updated', onMapsKeyUpdated);
    return () => {
      window.removeEventListener('maps-api-key-updated', onMapsKeyUpdated);
    };
  }, [loadMapsApiKey, applyMapsApiKey]);

  const shouldShowLoginPrompt =
    !session || session.user?.id === 'anonymous-user';

  return { mapsApiKey, shouldShowLoginPrompt };
}
