'use client';

import { useEffect, useState } from 'react';

import { getNextNameForType } from '@/lib/minigrid/nodeNaming';
import { haversineDistance } from '@/lib/minigrid/geo';
import type { MiniGridGraph } from '@/hooks/useMiniGridGraph';
import type { HistoryState } from '@/hooks/useMiniGridHistory';
import type { MiniGridNode } from '@/types/minigrid';

const MIN_DISTANCE_TO_EXISTING_METERS = 5;

export interface NewPointDetails {
  name: string;
  type: 'source' | 'terminal' | 'pole';
}

interface Options {
  map: google.maps.Map | null;
  graph: MiniGridGraph;
  poleCost: number;
  saveState: (_state: HistoryState) => void;
}

/** Click-to-add / search-to-add flow: pending location, dialog, and confirmation. */
export function useAddPoint({ map, graph, poleCost, saveState }: Options) {
  const {
    miniGridNodes,
    miniGridEdges,
    costBreakdown,
    solverOriginalCost,
    setMiniGridNodes,
    setCostBreakdown,
  } = graph;

  const [isAddPointDialogOpen, setIsAddPointDialogOpen] = useState(false);
  const [pendingPoint, setPendingPoint] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [newPointDetails, setNewPointDetails] = useState<NewPointDetails>({
    name: '',
    type: 'terminal',
  });

  useEffect(() => {
    if (!map) return;

    const clickListener = map.addListener(
      'click',
      (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;

        const lat = e.latLng.lat();
        const lng = e.latLng.lng();

        const tooClose = miniGridNodes.some(
          (n) =>
            haversineDistance(n.lat, n.lng, lat, lng) <
            MIN_DISTANCE_TO_EXISTING_METERS
        );
        if (tooClose) return;

        setPendingPoint({ lat, lng });
        setIsAddPointDialogOpen(true);
      }
    );

    return () => {
      google.maps.event.removeListener(clickListener);
    };
  }, [map, miniGridNodes]);

  // Default the type when the dialog opens: source first, terminal after
  useEffect(() => {
    if (!isAddPointDialogOpen) return;
    const hasSource = miniGridNodes.some((n) => n.type === 'source');
    setNewPointDetails((prev) => ({
      ...prev,
      type: hasSource ? 'terminal' : 'source',
    }));
    // Only when the dialog opens; later node edits must not reset the user's choice
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAddPointDialogOpen]);

  // Suggest the next default name ("Terminal 03") whenever the type changes
  useEffect(() => {
    if (!isAddPointDialogOpen) return;
    const nextName = getNextNameForType(miniGridNodes, newPointDetails.type);
    setNewPointDetails((prev) => ({ ...prev, name: nextName }));
  }, [isAddPointDialogOpen, newPointDetails.type, miniGridNodes]);

  const openForLocation = (lat: number, lng: number, name: string) => {
    setPendingPoint({ lat, lng });
    setNewPointDetails({ name, type: 'terminal' });
    setIsAddPointDialogOpen(true);
  };

  const resetAddPoint = () => {
    setPendingPoint(null);
    setIsAddPointDialogOpen(false);
    setNewPointDetails({ name: '', type: 'terminal' });
  };

  const confirmNewPoint = () => {
    if (!pendingPoint) return;
    if (
      newPointDetails.type === 'source' &&
      miniGridNodes.some((n) => n.type === 'source')
    ) {
      return;
    }

    const newLocation: MiniGridNode = {
      index: miniGridNodes.length + 1,
      name: newPointDetails.name,
      type: newPointDetails.type,
      lat: pendingPoint.lat,
      lng: pendingPoint.lng,
    };
    const updatedNodes = [...miniGridNodes, newLocation];

    setMiniGridNodes(updatedNodes);

    let updatedCostBreakdown = { ...costBreakdown };
    if (newPointDetails.type === 'pole') {
      const poleCount = updatedCostBreakdown.poleCount + 1;
      updatedCostBreakdown = {
        ...updatedCostBreakdown,
        poleCount,
        poleCost: poleCount * poleCost,
        grandTotal: updatedCostBreakdown.grandTotal + poleCost,
      };
      setCostBreakdown(updatedCostBreakdown);
    }

    saveState({
      miniGridNodes: updatedNodes,
      miniGridEdges: [...miniGridEdges],
      costBreakdown: updatedCostBreakdown,
      solverOriginalCost,
    });

    setIsAddPointDialogOpen(false);
    setPendingPoint(null);
  };

  return {
    isAddPointDialogOpen,
    setIsAddPointDialogOpen,
    newPointDetails,
    setNewPointDetails,
    openForLocation,
    resetAddPoint,
    confirmNewPoint,
  };
}
