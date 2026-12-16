'use client';

import { useDialogs } from '@/components/layout/dialogs-provider';
import {
  useCallback,
  useEffect,
  useRef,
  type MutableRefObject,
  type RefObject,
} from 'react';

import { computeCostBreakdown } from '@/lib/minigrid/costBreakdown';
import { haversineDistance } from '@/lib/minigrid/geo';
import { adjustPolesAfterMove } from '@/lib/minigrid/poleAdjustment';
import {
  highVoltageColor,
  lowVoltageColor,
} from '@/components/minigrid-tool/map/constants';
import {
  buildMarkerContent,
  getMarkerTitle,
  setMarkerLabelVisible,
  toLiteral,
} from '@/components/minigrid-tool/map/markerElement';
import type { LiveMiniGridState } from '@/hooks/useGraphEdits';
import type { MiniGridGraph } from '@/hooks/useMiniGridGraph';
import type { MiniGridEdge, MiniGridNode } from '@/types/minigrid';

interface Options {
  map: google.maps.Map | null;
  graph: MiniGridGraph;
  live: RefObject<LiveMiniGridState>;
  polylinesRef: RefObject<google.maps.Polyline[]>;
  shouldAutoFit: MutableRefObject<boolean>;
  showMarkerLabels: boolean;
  removePointByName: (_name: string) => void;
}

const sameCoord = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** Renders nodes as draggable markers and applies drag results to the graph. */
export function useMarkerLayer({
  map,
  graph,
  live,
  polylinesRef,
  shouldAutoFit,
  showMarkerLabels,
  removePointByName,
}: Options) {
  const {
    miniGridNodes,
    setMiniGridNodes,
    setMiniGridEdges,
    setCostBreakdown,
  } = graph;
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  // "lat,lng" of the last accepted position during a drag; null when idle
  const markerDragRef = useRef<string | null>(null);

  // Moves attached polylines live and rejects moves that break the rules.
  const { confirm } = useDialogs();

  const handleDrag = useCallback(
    (
      marker: google.maps.marker.AdvancedMarkerElement,
      pointName: string,
      isPole: boolean
    ) => {
      const currentPos = toLiteral(marker.position);
      const prevStr = markerDragRef.current;
      if (!currentPos || !prevStr) return;

      const [prevLat, prevLng] = prevStr.split(',').map(Number);
      const state = live.current;

      // Terminals can only move if allowed
      if (!isPole && !state.allowDragTerminals) {
        marker.position = { lat: prevLat, lng: prevLng };
        return;
      }

      const { lat: targetLat, lng: targetLng } = currentPos;
      const lines = polylinesRef.current;

      // No attached edge may exceed its length limit
      let exceedsLimit = false;
      lines.forEach((line) => {
        const path = line.getPath();
        if (path.getLength() !== 2) return;

        const edgeData = line.get('edgeData') as MiniGridEdge | undefined;
        if (!edgeData) return;

        const isStart = edgeData.start.name === pointName;
        const isEnd = edgeData.end.name === pointName;
        if (!isStart && !isEnd) return;

        const otherNode = isStart ? path.getAt(1) : path.getAt(0);
        const distance = haversineDistance(
          targetLat,
          targetLng,
          otherNode.lat(),
          otherNode.lng()
        );

        const isHighVoltage = line.get('strokeColor') === highVoltageColor;
        const isPoleToPole =
          edgeData.start.type !== 'terminal' &&
          edgeData.end.type !== 'terminal';
        const limits = state.lengthConstraints[isHighVoltage ? 'high' : 'low'];
        const maxAllowedMeters = isPoleToPole
          ? limits.poleToPoleMaxLength
          : limits.poleToTerminalMaxLength;

        if (distance > maxAllowedMeters) exceedsLimit = true;
      });

      // Snap back, unless poles will be inserted on drop
      if (exceedsLimit && !state.insertPolesOnDrag) {
        marker.position = { lat: prevLat, lng: prevLng };
        return;
      }

      // Move the matching line endpoints and track the length change
      const costDiff = { low: 0, high: 0 };
      lines.forEach((line) => {
        const path = line.getPath();
        const start = path.getAt(0);
        const end = path.getAt(1);
        const lineType =
          line.get('strokeColor') === lowVoltageColor ? 'low' : 'high';
        const oldDist = haversineDistance(
          start.lat(),
          start.lng(),
          end.lat(),
          end.lng()
        );

        if (
          sameCoord(start.lat(), prevLat) &&
          sameCoord(start.lng(), prevLng)
        ) {
          line.setPath([{ lat: targetLat, lng: targetLng }, end]);
        } else if (
          sameCoord(end.lat(), prevLat) &&
          sameCoord(end.lng(), prevLng)
        ) {
          line.setPath([start, { lat: targetLat, lng: targetLng }]);
        } else {
          return;
        }

        const moved = line.getPath();
        costDiff[lineType] +=
          haversineDistance(
            moved.getAt(0).lat(),
            moved.getAt(0).lng(),
            moved.getAt(1).lat(),
            moved.getAt(1).lng()
          ) - oldDist;
      });

      const { lowVoltageCost, highVoltageCost } = state;
      setCostBreakdown((prev) => {
        const addedWireCost =
          costDiff.low * lowVoltageCost + costDiff.high * highVoltageCost;
        return {
          ...prev,
          lowVoltageMeters: prev.lowVoltageMeters + costDiff.low,
          highVoltageMeters: prev.highVoltageMeters + costDiff.high,
          totalMeters: prev.totalMeters + costDiff.low + costDiff.high,
          lowWireCost: prev.lowWireCost + costDiff.low * lowVoltageCost,
          highWireCost: prev.highWireCost + costDiff.high * highVoltageCost,
          wireCost: prev.wireCost + addedWireCost,
          grandTotal: prev.grandTotal + addedWireCost,
        };
      });

      markerDragRef.current = `${targetLat},${targetLng}`;
    },
    [live, polylinesRef, setCostBreakdown]
  );

  // Commits the final position, adding/removing auto poles, and records history.
  const handleDragEnd = useCallback(
    (marker: google.maps.marker.AdvancedMarkerElement, pointName: string) => {
      const prevStr = markerDragRef.current;
      // No active drag means this is a phantom event from unmounting; ignore it
      // so it can't wreck the undo stack.
      if (!prevStr) return;

      const [finalLat, finalLng] = prevStr.split(',').map(Number);
      marker.position = { lat: finalLat, lng: finalLng };

      const current = live.current;

      const updatedNodes = current.miniGridNodes.map((n) =>
        n.name === pointName ? { ...n, lat: finalLat, lng: finalLng } : n
      );

      const updatedEdges = current.miniGridEdges.map((edge) => {
        if (edge.start.name === pointName) {
          return {
            ...edge,
            start: { ...edge.start, lat: finalLat, lng: finalLng },
            lengthMeters: haversineDistance(
              finalLat,
              finalLng,
              edge.end.lat,
              edge.end.lng
            ),
          };
        }
        if (edge.end.name === pointName) {
          return {
            ...edge,
            end: { ...edge.end, lat: finalLat, lng: finalLng },
            lengthMeters: haversineDistance(
              edge.start.lat,
              edge.start.lng,
              finalLat,
              finalLng
            ),
          };
        }
        return edge;
      });

      // Over-long edges gain poles; shortened auto-pole chains collapse
      const adjustment = current.insertPolesOnDrag
        ? adjustPolesAfterMove({
            nodes: updatedNodes,
            edges: updatedEdges,
            movedNodeName: pointName,
            limits: current.lengthConstraints,
          })
        : null;
      const finalNodes = adjustment?.nodes ?? updatedNodes;
      const finalEdges = adjustment?.edges ?? updatedEdges;
      const finalCostBreakdown = adjustment?.changed
        ? computeCostBreakdown(
            finalNodes,
            finalEdges,
            current,
            current.costBreakdown.solverTerminalCount
          )
        : current.costBreakdown;

      setMiniGridNodes(finalNodes);
      setMiniGridEdges(finalEdges);
      if (finalCostBreakdown !== current.costBreakdown) {
        setCostBreakdown(finalCostBreakdown);
      }

      current.saveState({
        miniGridNodes: finalNodes,
        miniGridEdges: finalEdges,
        costBreakdown: finalCostBreakdown,
        solverOriginalCost: current.solverOriginalCost,
      });

      markerDragRef.current = null;
    },
    [live, setMiniGridNodes, setMiniGridEdges, setCostBreakdown]
  );

  const createMarker = useCallback(
    (point: MiniGridNode, targetMap: google.maps.Map) => {
      const isPole = point.type === 'pole';

      const marker = new google.maps.marker.AdvancedMarkerElement({
        position: { lat: point.lat, lng: point.lng },
        map: targetMap,
        content: buildMarkerContent({
          name: point.name,
          type: point.type,
          showLabel: live.current.showMarkerLabels,
          onDelete: async () => {
            const ok = await confirm({
              title: `Delete ${point.name}?`,
              confirmText: 'Delete',
              destructive: true,
            });
            if (ok) removePointByName(point.name);
          },
        }),
        title: getMarkerTitle(point.name, point.type),
        gmpDraggable: true,
      });

      marker.addEventListener('gmp-dragstart', () => {
        const literal = toLiteral(marker.position);
        if (literal) markerDragRef.current = `${literal.lat},${literal.lng}`;
      });
      marker.addEventListener('gmp-drag', () =>
        handleDrag(marker, point.name, isPole)
      );
      marker.addEventListener('gmp-dragend', () =>
        handleDragEnd(marker, point.name)
      );

      return marker;
    },
    [live, removePointByName, confirm, handleDrag, handleDragEnd]
  );

  useEffect(() => {
    markersRef.current.forEach((marker) =>
      setMarkerLabelVisible(marker, showMarkerLabels)
    );
  }, [showMarkerLabels]);

  useEffect(() => {
    if (!map || !(map instanceof google.maps.Map)) return;

    markersRef.current.forEach((marker) => {
      google.maps.event.clearInstanceListeners(marker);
      marker.map = null;
    });
    markersRef.current = [];

    // Later duplicates of a name win
    const pointsByName = new Map<string, MiniGridNode>();
    miniGridNodes.forEach((node) => {
      if (node?.name) pointsByName.set(node.name, node);
    });
    const pointsToShow = Array.from(pointsByName.values());
    if (pointsToShow.length === 0) return;

    const bounds = new google.maps.LatLngBounds();
    let hasValidPoints = false;

    pointsToShow.forEach((point) => {
      if (isNaN(point.lat) || isNaN(point.lng)) return;
      hasValidPoints = true;
      markersRef.current.push(createMarker(point, map));
      bounds.extend({ lat: point.lat, lng: point.lng });
    });

    let autoFitTimeout: ReturnType<typeof setTimeout> | undefined;
    if (hasValidPoints && shouldAutoFit.current) {
      autoFitTimeout = setTimeout(() => {
        map.fitBounds(bounds, { bottom: 80, left: 250, right: 20, top: 80 });
        map.setTilt(0); // flat view (no 3D tilt)
        map.setHeading(0); // north-up
      }, 50);
    }

    // eslint-disable-next-line react-hooks/immutability -- shared ref flag owned by the orchestrator
    shouldAutoFit.current = false;
    return () => {
      if (autoFitTimeout !== undefined) clearTimeout(autoFitTimeout);
    };
  }, [map, miniGridNodes, createMarker, shouldAutoFit]);

  const resetDrag = useCallback(() => {
    markerDragRef.current = null;
  }, []);

  return { resetDrag };
}
