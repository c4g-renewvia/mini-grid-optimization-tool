'use client';

import { useRef, type RefObject } from 'react';

import { useToast } from '@/hooks/use-toast';
import { createEmptyCostBreakdown } from '@/lib/minigrid/costBreakdown';
import {
  costBreakdownFromSolverResponse,
  normalizeSolverEdges,
} from '@/lib/minigrid/solverResponse';
import { localOptimize, solve } from '@/lib/api/solver';
import type { BaselineLayout } from '@/hooks/useBaselineLayout';
import type { MiniGridGraph } from '@/hooks/useMiniGridGraph';
import type { HistoryState } from '@/hooks/useMiniGridHistory';
import type {
  LengthConstraints,
  ParamValues,
  SolverRequest,
} from '@/types/minigrid';
import { logger } from '@/lib/logger';

interface Options {
  graph: MiniGridGraph;
  shouldAutoFit: RefObject<boolean>;
  selectedSolverName: string;
  paramValues: ParamValues;
  useExistingPoles: boolean;
  lengthConstraints: LengthConstraints;
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
  setAllowDragTerminals: (_allow: boolean) => void;
  captureBaseline: (_layout: BaselineLayout) => void;
  saveState: (_state: HistoryState) => void;
}

const MIN_POINTS = 2;
const roundTenth = (n: number) => Math.round(n * 10) / 10;

/** Full solve, reconnect (MST) and local optimization against the solver API. */
export function useSolverActions({
  graph,
  shouldAutoFit,
  selectedSolverName,
  paramValues,
  useExistingPoles,
  lengthConstraints,
  poleCost,
  lowVoltageCost,
  highVoltageCost,
  setAllowDragTerminals,
  captureBaseline,
  saveState,
}: Options) {
  const {
    miniGridNodes,
    miniGridEdges,
    costBreakdown,
    solverOriginalCost,
    setMiniGridNodes,
    setMiniGridEdges,
    setCostBreakdown,
    setSolverOriginalCost,
    setSolverSnapshot,
    setCalcError,
    setComputingMiniGrid,
    setSolverElapsedSeconds,
    setSolverElapsedDisplaySeconds,
  } = graph;
  const { toast } = useToast();
  const timerRef = useRef<number | null>(null);

  // The solvers are designed around a single power source
  const hasMultipleSources = () => {
    const count = miniGridNodes.filter((n) => n.type === 'source').length;
    if (count <= 1) return false;
    toast({
      title: 'Only one power source is supported',
      description: `Found ${count} sources. Delete the extras (see Network Check), then try again.`,
      variant: 'destructive',
    });
    return true;
  };

  const buildPayload = (
    overrides: Pick<SolverRequest, 'solver' | 'params' | 'nodes' | 'edges'> &
      Partial<SolverRequest>
  ): SolverRequest => ({
    voltageLevel: 'low',
    lengthConstraints,
    costs: {
      poleCost: poleCost || 0,
      lowVoltageCostPerMeter: lowVoltageCost || 0,
      highVoltageCostPerMeter: highVoltageCost || 0,
    },
    debug: 0,
    usePoles: true,
    ...overrides,
  });

  // Reconnect and local optimization share everything but the endpoint and inputs.
  const refineGraph = async (
    label: string,
    request: typeof solve,
    payload: SolverRequest
  ) => {
    if (miniGridNodes.length < MIN_POINTS) {
      toast({
        title: `Need at least 2 points to ${label}.`,
        variant: 'destructive',
      });
      return;
    }

    if (hasMultipleSources()) return;

    setComputingMiniGrid(true);
    setCalcError(null);

    try {
      const data = await request(payload);

      const nodes = data.nodes || [];
      const edges = normalizeSolverEdges(data.edges);
      const newCostBreakdown = costBreakdownFromSolverResponse(
        data,
        nodes.length,
        costBreakdown.solverTerminalCount
      );

      setMiniGridNodes(nodes);
      setMiniGridEdges(edges);
      setCostBreakdown(newCostBreakdown);
      saveState({
        miniGridNodes: nodes,
        miniGridEdges: edges,
        costBreakdown: newCostBreakdown,
        solverOriginalCost,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : `Failed to ${label}`;
      setCalcError(message);
      logger.error(`${label} error:`, err);
      toast({
        title: 'Solver error',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setComputingMiniGrid(false);
    }
  };

  const handleReconnectGraph = () =>
    refineGraph(
      'reconnect the graph',
      solve,
      buildPayload({
        solver: 'SimpleMSTSolver',
        params: { steinerize: true },
        nodes: miniGridNodes,
        edges: [],
      })
    );

  const handleLocalOptimization = () =>
    refineGraph(
      'run local optimization',
      localOptimize,
      buildPayload({
        solver: 'SimpleMSTSolver',
        params: paramValues,
        nodes: miniGridNodes,
        edges: miniGridEdges,
      })
    );

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleRunSolver = async () => {
    if (hasMultipleSources()) return;

    if (miniGridNodes.length < MIN_POINTS) {
      toast({
        title: 'Need at least 2 points to run solver.',
        variant: 'destructive',
      });
      return;
    }

    setComputingMiniGrid(true);
    setSolverOriginalCost(0);
    setMiniGridEdges([]);
    setCostBreakdown(createEmptyCostBreakdown());
    setCalcError(null);
    setSolverElapsedSeconds(null);
    setSolverElapsedDisplaySeconds(0);

    const startedAt = performance.now();
    const elapsed = () => (performance.now() - startedAt) / 1000;

    const payload = buildPayload({
      solver: selectedSolverName,
      params: paramValues,
      nodes: useExistingPoles
        ? miniGridNodes
        : miniGridNodes.filter((n) => n.type !== 'pole'),
      edges: [],
      usePoles: useExistingPoles,
    });

    try {
      timerRef.current = window.setInterval(
        () => setSolverElapsedDisplaySeconds(elapsed()),
        100
      );

      const data = await solve(payload);

      stopTimer();
      setSolverElapsedSeconds(elapsed());
      setSolverElapsedDisplaySeconds(elapsed());

      if (data.error) {
        setCalcError(data.error);
        logger.error('Solver error:', data.error);
        setAllowDragTerminals(false);
        return;
      }

      const {
        totalLowVoltageMeters = 0,
        totalHighVoltageMeters = 0,
        numPolesUsed = 0,
        poleCostEstimate = 0,
        lowWireCostEstimate = 0,
        highWireCostEstimate = 0,
        totalWireCostEstimate = 0,
        totalCostEstimate = 0,
        pointCount = 0,
        usedCosts,
      } = data;

      const nodes = data.nodes || [];
      const edges = normalizeSolverEdges(data.edges);

      const newCostBreakdown = {
        solverTerminalCount: miniGridNodes.filter((n) => n.type === 'terminal')
          .length,
        lowVoltageMeters: totalLowVoltageMeters,
        highVoltageMeters: totalHighVoltageMeters,
        totalMeters: totalLowVoltageMeters + totalHighVoltageMeters,
        lowWireCost: lowWireCostEstimate,
        highWireCost: highWireCostEstimate,
        wireCost: totalWireCostEstimate,
        poleCount: numPolesUsed,
        poleCost: poleCostEstimate,
        pointCount,
        grandTotal: totalCostEstimate,
        usedPoleCost: usedCosts?.poleCost,
        usedLowCostPerMeter: usedCosts?.lowVoltageCostPerMeter,
        usedHighCostPerMeter: usedCosts?.highVoltageCostPerMeter,
      };

      const poleUnit = usedCosts?.poleCost ?? poleCost;
      const lowUnit = usedCosts?.lowVoltageCostPerMeter ?? lowVoltageCost;
      const highUnit = usedCosts?.highVoltageCostPerMeter ?? highVoltageCost;
      const lowMeters = roundTenth(totalLowVoltageMeters);
      const highMeters = roundTenth(totalHighVoltageMeters);

      // Re-priced from 1-decimal meters so the baseline matches the Live Cost formula
      const baselineCost =
        numPolesUsed * poleUnit + lowMeters * lowUnit + highMeters * highUnit;
      newCostBreakdown.grandTotal = baselineCost;

      setMiniGridNodes(nodes);
      setMiniGridEdges(edges);
      setCostBreakdown(newCostBreakdown);
      setSolverOriginalCost(baselineCost);
      setSolverSnapshot({
        total: baselineCost,
        poleCount: numPolesUsed,
        lowMeters,
        highMeters,
        terminalCount: newCostBreakdown.solverTerminalCount,
        poleUnit,
        lowUnit,
        highUnit,
      });

      captureBaseline({
        nodes,
        edges,
        costBreakdown: newCostBreakdown,
        solverOriginalCost: baselineCost,
      });
      saveState({
        miniGridNodes: nodes,
        miniGridEdges: edges,
        costBreakdown: newCostBreakdown,
        solverOriginalCost: baselineCost,
      });

      shouldAutoFit.current = true;

      requestAnimationFrame(() =>
        document
          .getElementById('cost-summary')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      );
    } catch (err) {
      stopTimer();
      setSolverElapsedSeconds(elapsed());
      setCalcError(err instanceof Error ? err.message : 'Failed to run solver');
      logger.error('Solver error:', err);
    } finally {
      setComputingMiniGrid(false);
    }
    setAllowDragTerminals(false);
  };

  return { handleRunSolver, handleReconnectGraph, handleLocalOptimization };
}
