'use client';

import { useCallback, type RefObject } from 'react';

import { useDialogs } from '@/components/layout/dialogs-provider';
import { removeEdge, removePoint } from '@/lib/minigrid/graphEdits';
import { formatMeters } from '@/lib/minigrid/format';
import type { HistoryState } from '@/hooks/useMiniGridHistory';
import type { MiniGridGraph } from '@/hooks/useMiniGridGraph';
import type {
  CostBreakdown,
  LengthConstraints,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';

/**
 * Always-current snapshot read by long-lived map listeners (marker drags,
 * polyline clicks) that would otherwise close over stale state.
 */
export interface LiveMiniGridState {
  miniGridNodes: MiniGridNode[];
  miniGridEdges: MiniGridEdge[];
  costBreakdown: CostBreakdown;
  solverOriginalCost: number;
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
  lengthConstraints: LengthConstraints;
  allowDragTerminals: boolean;
  insertPolesOnDrag: boolean;
  showMarkerLabels: boolean;
  saveState: (_state: HistoryState) => void;
}

interface Options {
  graph: MiniGridGraph;
  live: RefObject<LiveMiniGridState>;
}

/** Deleting a point or an edge from the map, with undo history. */
export function useGraphEdits({ graph, live }: Options) {
  const { setMiniGridNodes, setMiniGridEdges, setCostBreakdown } = graph;
  const { confirm } = useDialogs();

  const removePointByName = useCallback(
    (pointName: string) => {
      const current = live.current;
      const next = removePoint(
        {
          nodes: current.miniGridNodes,
          edges: current.miniGridEdges,
          costBreakdown: current.costBreakdown,
        },
        pointName,
        current
      );

      setMiniGridNodes(next.nodes);
      setMiniGridEdges(next.edges);
      setCostBreakdown(next.costBreakdown);

      current.saveState({
        miniGridNodes: next.nodes,
        miniGridEdges: next.edges,
        costBreakdown: next.costBreakdown,
        solverOriginalCost: current.solverOriginalCost,
      });
    },
    [live, setMiniGridNodes, setMiniGridEdges, setCostBreakdown]
  );

  const deleteEdge = useCallback(
    async (clickedEdge: MiniGridEdge) => {
      const ok = await confirm({
        title: `Delete this ${clickedEdge.voltage.toUpperCase()} edge?`,
        description: `Length: ${formatMeters(clickedEdge.lengthMeters)} m`,
        confirmText: 'Delete',
        destructive: true,
      });
      if (!ok) return;

      const current = live.current;
      const next = removeEdge(
        {
          nodes: current.miniGridNodes,
          edges: current.miniGridEdges,
          costBreakdown: current.costBreakdown,
        },
        clickedEdge,
        current
      );

      setMiniGridEdges(next.edges);
      setCostBreakdown(next.costBreakdown);

      current.saveState({
        miniGridNodes: next.nodes,
        miniGridEdges: next.edges,
        costBreakdown: next.costBreakdown,
        solverOriginalCost: current.solverOriginalCost,
      });
    },
    [live, confirm, setMiniGridEdges, setCostBreakdown]
  );

  return { removePointByName, deleteEdge };
}
