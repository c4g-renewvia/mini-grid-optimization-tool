'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { initialMapView } from '@/components/minigrid-tool/map/constants';

declare global {
  interface Window {
    __initMiniGridMap?: () => void;
  }
}

/**
 * Owns the Google Map instance. The Maps <Script> calls `__initMiniGridMap`
 * once loaded; if the script is already present (client navigation) the map
 * is created on mount instead.
 */
export function useGoogleMap() {
  const mapRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  // Set to refit the viewport the next time markers are rendered
  const shouldAutoFit = useRef(true);

  const initMap = useCallback(async () => {
    if (!window.google?.maps?.importLibrary || !mapRef.current || map) return;

    const { Map, MapTypeControlStyle } =
      await google.maps.importLibrary('maps');

    if (!mapRef.current || map) return;

    setMap(
      new Map(mapRef.current, {
        ...initialMapView,
        mapTypeId: 'satellite' as google.maps.MapTypeId,
        fullscreenControl: false,
        streetViewControl: false,
        mapId: 'DEMO_MAP_ID',
        mapTypeControl: true,
        mapTypeControlOptions: {
          style: MapTypeControlStyle.DEFAULT,
          position: google.maps.ControlPosition.TOP_RIGHT,
        },
      })
    );
  }, [map]);

  useEffect(() => {
    window.__initMiniGridMap = () => {
      void initMap();
    };

    return () => {
      delete window.__initMiniGridMap;
    };
  }, [initMap]);

  useEffect(() => {
    if (window.google?.maps && mapRef.current && !map) {
      void initMap();
    }
  }, [initMap, map]);

  return { mapRef, map, shouldAutoFit };
}
