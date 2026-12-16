'use client';

import { useState } from 'react';

import { createEmptyCostBreakdown } from '@/lib/minigrid/costBreakdown';
import type { SolverSnapshot } from '@/components/minigrid-tool/export-summary/ExportSummary';
import type {
  CostBreakdown,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';

/** The network being edited, the file it came from, and the status of any running computation. */
export function useMiniGridGraph() {
  const [miniGridNodes, setMiniGridNodes] = useState<MiniGridNode[]>([]);
  const [miniGridEdges, setMiniGridEdges] = useState<MiniGridEdge[]>([]);
  const [originalMiniGridNodes, setOriginalMiniGridNodes] = useState<
    MiniGridNode[]
  >([]);
  const [originalFileName, setOriginalFileName] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const [costBreakdown, setCostBreakdown] = useState<CostBreakdown>(
    createEmptyCostBreakdown
  );
  const [solverOriginalCost, setSolverOriginalCost] = useState(0);
  const [solverSnapshot, setSolverSnapshot] = useState<SolverSnapshot | null>(
    null
  );

  const [error, setError] = useState<string | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [computingMiniGrid, setComputingMiniGrid] = useState(false);
  const [solverElapsedSeconds, setSolverElapsedSeconds] = useState<
    number | null
  >(null);
  const [solverElapsedDisplaySeconds, setSolverElapsedDisplaySeconds] =
    useState(0);

  return {
    miniGridNodes,
    setMiniGridNodes,
    miniGridEdges,
    setMiniGridEdges,
    originalMiniGridNodes,
    setOriginalMiniGridNodes,
    originalFileName,
    setOriginalFileName,
    fileName,
    setFileName,
    costBreakdown,
    setCostBreakdown,
    solverOriginalCost,
    setSolverOriginalCost,
    solverSnapshot,
    setSolverSnapshot,
    error,
    setError,
    calcError,
    setCalcError,
    loading,
    setLoading,
    computingMiniGrid,
    setComputingMiniGrid,
    solverElapsedSeconds,
    setSolverElapsedSeconds,
    solverElapsedDisplaySeconds,
    setSolverElapsedDisplaySeconds,
  };
}

export type MiniGridGraph = ReturnType<typeof useMiniGridGraph>;
