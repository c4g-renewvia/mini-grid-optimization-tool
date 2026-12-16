'use client';

import { useEffect, useRef } from 'react';

import { useLatestRef } from '@/hooks/useLatestRef';
import { formatMeters } from '@/lib/minigrid/format';
import {
  highVoltageColor,
  lowVoltageColor,
} from '@/components/minigrid-tool/map/constants';
import { buildEdgeLengthLabel } from '@/components/minigrid-tool/map/markerElement';
import type { MiniGridEdge } from '@/types/minigrid';

interface Options {
  map: google.maps.Map | null;
  edges: MiniGridEdge[];
  showEdgeLengths: boolean;
  onEdgeClick: (_edge: MiniGridEdge) => void | Promise<void>;
}

/** Draws edges as polylines, with a length label at each midpoint. */
export function useEdgeLayer({
  map,
  edges,
  showEdgeLengths,
  onEdgeClick,
}: Options) {
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lengthLabelsRef = useRef<google.maps.marker.AdvancedMarkerElement[]>(
    []
  );
  const showEdgeLengthsRef = useLatestRef(showEdgeLengths);
  const onEdgeClickRef = useLatestRef(onEdgeClick);

  useEffect(() => {
    // Guard against a stale map instance left over from a previous Google
    // Maps script load (e.g. if the Maps API key changed mid-session and the
    // `google.maps` namespace was redefined). Without this check, passing a
    // stale instance to Polyline/AdvancedMarkerElement throws
    // "InvalidValueError: setMap: not an instance of Map".
    if (!map || !(map instanceof google.maps.Map)) return;

    polylinesRef.current.forEach((line) => line.setMap(null));
    polylinesRef.current = [];
    lengthLabelsRef.current.forEach((label) => {
      label.map = null;
    });
    lengthLabelsRef.current = [];

    edges.forEach((edge) => {
      if (!edge.start || !edge.end) return;

      const isHigh = edge.voltage === 'high';
      const polyline = new google.maps.Polyline({
        path: [edge.start, edge.end],
        geodesic: true,
        strokeColor: isHigh ? highVoltageColor : lowVoltageColor,
        strokeOpacity: 0.9,
        strokeWeight: isHigh ? 6 : 4,
        map,
      });

      polyline.set('edgeData', { ...edge });
      polyline.addListener('click', () => {
        const edgeData = polyline.get('edgeData') as MiniGridEdge | undefined;
        if (edgeData) onEdgeClickRef.current(edgeData);
      });
      polylinesRef.current.push(polyline);

      lengthLabelsRef.current.push(
        new google.maps.marker.AdvancedMarkerElement({
          position: {
            lat: (edge.start.lat + edge.end.lat) / 2,
            lng: (edge.start.lng + edge.end.lng) / 2,
          },
          map: showEdgeLengthsRef.current ? map : null,
          content: buildEdgeLengthLabel(`${formatMeters(edge.lengthMeters)} m`),
          zIndex: 10, // above polylines
        })
      );
    });
  }, [map, edges, onEdgeClickRef, showEdgeLengthsRef]);

  useEffect(() => {
    lengthLabelsRef.current.forEach((label) => {
      label.map = showEdgeLengths ? map : null;
    });
  }, [showEdgeLengths, map, edges]);

  useEffect(() => {
    const labels = lengthLabelsRef;
    return () => {
      labels.current.forEach((label) => {
        label.map = null;
      });
    };
  }, []);

  return { polylinesRef };
}
