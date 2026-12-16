'use client';

import { useCallback, type RefObject } from 'react';

import { useToast } from '@/hooks/use-toast';
import { createEmptyCostBreakdown } from '@/lib/minigrid/costBreakdown';
import { initialMapView } from '@/components/minigrid-tool/map/constants';
import type { useBaselineLayout } from '@/hooks/useBaselineLayout';
import type { useLengthLimits } from '@/hooks/useLengthLimits';
import type { useMapDisplayOptions } from '@/hooks/useMapDisplayOptions';
import type { MiniGridGraph } from '@/hooks/useMiniGridGraph';
import type { HistoryState } from '@/hooks/useMiniGridHistory';
import {
  useMiniGridWorkspacePersistence,
  type PersistedMiniGridWorkspace,
} from '@/hooks/useMiniGridWorkspacePersistence';
import type { useSolverCatalog } from '@/hooks/useSolverCatalog';
import type { useUnitCosts } from '@/hooks/useUnitCosts';
import type { MiniGridEdge, MiniGridRun } from '@/types/minigrid';

interface Options {
  map: google.maps.Map | null;
  graph: MiniGridGraph;
  unitCosts: ReturnType<typeof useUnitCosts>;
  limits: ReturnType<typeof useLengthLimits>;
  display: ReturnType<typeof useMapDisplayOptions>;
  catalog: ReturnType<typeof useSolverCatalog>;
  baseline: ReturnType<typeof useBaselineLayout>;
  selectedCount: number;
  setSelectedCount: (_count: number) => void;
  useExistingPoles: boolean;
  setUseExistingPoles: (_use: boolean) => void;
  shouldAutoFit: RefObject<boolean>;
  saveState: (_state: HistoryState, _currentState?: HistoryState) => void;
  resetMarkerDrag: () => void;
  onCleared: () => void;
}

/** Whole-workspace operations: persistence, undo/redo application, clear, reset, baseline and saved runs. */
export function useWorkspaceActions({
  map,
  graph,
  unitCosts,
  limits,
  display,
  catalog,
  baseline,
  selectedCount,
  setSelectedCount,
  useExistingPoles,
  setUseExistingPoles,
  shouldAutoFit,
  saveState,
  resetMarkerDrag,
  onCleared,
}: Options) {
  const { toast } = useToast();
  const {
    miniGridNodes,
    miniGridEdges,
    originalMiniGridNodes,
    originalFileName,
    fileName,
    costBreakdown,
    solverOriginalCost,
    error,
    calcError,
    solverElapsedSeconds,
    solverElapsedDisplaySeconds,
    setMiniGridNodes,
    setMiniGridEdges,
    setOriginalMiniGridNodes,
    setOriginalFileName,
    setFileName,
    setCostBreakdown,
    setSolverOriginalCost,
    setError,
    setCalcError,
    setComputingMiniGrid,
    setSolverElapsedSeconds,
    setSolverElapsedDisplaySeconds,
  } = graph;
  const { baselineLayout, setBaselineLayout, captureBaseline, clearBaseline } =
    baseline;

  const restoreWorkspace = useCallback(
    (workspace: PersistedMiniGridWorkspace) => {
      setMiniGridNodes(workspace.miniGridNodes);
      setMiniGridEdges(workspace.miniGridEdges);
      setOriginalMiniGridNodes(workspace.originalMiniGridNodes);
      setOriginalFileName(workspace.originalFileName);
      setFileName(workspace.fileName);
      setCostBreakdown({
        ...workspace.costBreakdown,
        solverTerminalCount:
          workspace.costBreakdown.solverTerminalCount ??
          workspace.originalMiniGridNodes.filter((n) => n.type === 'terminal')
            .length,
      });
      setSolverOriginalCost(workspace.solverOriginalCost);
      unitCosts.setPoleCost(workspace.poleCost);
      unitCosts.setLowVoltageCost(workspace.lowVoltageCost);
      unitCosts.setHighVoltageCost(workspace.highVoltageCost);
      limits.setLowVoltagePoleToPoleLengthConstraint(
        workspace.lowVoltagePoleToPoleMaxLength
      );
      limits.setLowVoltagePoleToTerminalLengthConstraint(
        workspace.lowVoltagePoleToTerminalMaxLength
      );
      limits.setLowVoltagePoleToTerminalMinimumLength(
        workspace.lowVoltagePoleToTerminalMinLength
      );
      limits.setHighVoltagePoleToPoleLengthConstraint(
        workspace.highVoltagePoleToPoleLengthConstraint
      );
      limits.setHighVoltagePoleToTerminalLengthConstraint(
        workspace.highVoltagePoleToTerminalMaxLength
      );
      limits.setHighVoltagePoleToTerminalMinimumLength(
        workspace.highVoltagePoleToTerminalMinLength
      );
      setSelectedCount(workspace.selectedCount);
      display.setAllowDragTerminals(workspace.allowDragTerminals);
      display.setInsertPolesOnDrag(workspace.insertPolesOnDrag ?? true);
      display.setShowEdgeLengths(workspace.showEdgeLengths);
      catalog.restoreSelection(
        workspace.selectedSolverName,
        workspace.paramValues
      );
      setUseExistingPoles(workspace.useExistingPoles);
      setBaselineLayout(workspace.baselineLayout ?? null);
      shouldAutoFit.current = true;
    },
    // The setters and ref are stable; hook objects are only used for their setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useMiniGridWorkspacePersistence({
    workspace: {
      version: 1,
      miniGridNodes,
      miniGridEdges,
      originalMiniGridNodes,
      originalFileName,
      fileName,
      costBreakdown,
      solverOriginalCost,
      poleCost: unitCosts.poleCost,
      lowVoltageCost: unitCosts.lowVoltageCost,
      highVoltageCost: unitCosts.highVoltageCost,
      lowVoltagePoleToPoleMaxLength: limits.lowVoltagePoleToPoleMaxLength,
      lowVoltagePoleToTerminalMaxLength:
        limits.lowVoltagePoleToTerminalMaxLength,
      lowVoltagePoleToTerminalMinLength:
        limits.lowVoltagePoleToTerminalMinLength,
      highVoltagePoleToPoleLengthConstraint:
        limits.highVoltagePoleToPoleLengthConstraint,
      highVoltagePoleToTerminalMaxLength:
        limits.highVoltagePoleToTerminalMaxLength,
      highVoltagePoleToTerminalMinLength:
        limits.highVoltagePoleToTerminalMinLength,
      selectedCount,
      allowDragTerminals: display.allowDragTerminals,
      insertPolesOnDrag: display.insertPolesOnDrag,
      showEdgeLengths: display.showEdgeLengths,
      selectedSolverName: catalog.selectedSolverName,
      paramValues: catalog.paramValues,
      useExistingPoles,
      baselineLayout,
    },
    onRestore: restoreWorkspace,
    onError: setError,
  });

  const captureState = (
    overrides: Partial<HistoryState> = {}
  ): HistoryState => ({
    miniGridNodes,
    miniGridEdges,
    costBreakdown,
    solverOriginalCost,
    ...overrides,
  });

  const applyHistoryState = useCallback(
    (state: HistoryState) => {
      setMiniGridNodes(state.miniGridNodes);
      setMiniGridEdges(state.miniGridEdges);
      setCostBreakdown(state.costBreakdown);
      setSolverOriginalCost(state.solverOriginalCost ?? 0);
      if (state.workspace) {
        setOriginalMiniGridNodes(state.workspace.originalMiniGridNodes);
        setOriginalFileName(state.workspace.originalFileName);
        setFileName(state.workspace.fileName);
        setError(state.workspace.error);
        setCalcError(state.workspace.calcError);
        setSolverElapsedSeconds(state.workspace.solverElapsedSeconds);
        setSolverElapsedDisplaySeconds(
          state.workspace.solverElapsedDisplaySeconds
        );
      }
      if (state.mapView) {
        shouldAutoFit.current = state.miniGridNodes.length === 0;
        map?.moveCamera(state.mapView);
      }
    },
    [
      map,
      shouldAutoFit,
      setMiniGridNodes,
      setMiniGridEdges,
      setCostBreakdown,
      setSolverOriginalCost,
      setOriginalMiniGridNodes,
      setOriginalFileName,
      setFileName,
      setError,
      setCalcError,
      setSolverElapsedSeconds,
      setSolverElapsedDisplaySeconds,
    ]
  );

  const canClear =
    miniGridNodes.length > 0 ||
    miniGridEdges.length > 0 ||
    originalMiniGridNodes.length > 0 ||
    Object.values(costBreakdown).some(
      (value) => value !== undefined && value !== 0
    ) ||
    solverOriginalCost !== 0 ||
    fileName !== null ||
    originalFileName !== null ||
    solverElapsedSeconds !== null ||
    solverElapsedDisplaySeconds !== 0 ||
    error !== null ||
    calcError !== null;

  const handleClearMap = () => {
    const clearedState: HistoryState = {
      miniGridNodes: [],
      miniGridEdges: [],
      costBreakdown: createEmptyCostBreakdown(),
      solverOriginalCost: 0,
      mapView: initialMapView,
      workspace: {
        originalMiniGridNodes: [],
        originalFileName: null,
        fileName: null,
        error: null,
        calcError: null,
        solverElapsedSeconds: null,
        solverElapsedDisplaySeconds: 0,
      },
    };

    // The pre-clear snapshot (with camera and file metadata) lets undo restore everything
    saveState(
      clearedState,
      captureState({
        mapView: {
          center: map?.getCenter()?.toJSON() ?? initialMapView.center,
          zoom: map?.getZoom() ?? initialMapView.zoom,
          tilt: map?.getTilt() ?? initialMapView.tilt,
          heading: map?.getHeading() ?? initialMapView.heading,
        },
        workspace: {
          originalMiniGridNodes,
          originalFileName,
          fileName,
          error,
          calcError,
          solverElapsedSeconds,
          solverElapsedDisplaySeconds,
        },
      })
    );
    applyHistoryState(clearedState);
    clearBaseline();
    resetMarkerDrag();
    shouldAutoFit.current = true;
    onCleared();
  };

  const canRestoreBaseline =
    baselineLayout !== null &&
    baselineLayout.solverOriginalCost === solverOriginalCost;

  const handleRestoreBaseline = () => {
    if (!baselineLayout) return;
    const restored = structuredClone(baselineLayout);

    setMiniGridNodes(restored.nodes);
    setMiniGridEdges(restored.edges);
    setCostBreakdown(restored.costBreakdown);
    setSolverOriginalCost(restored.solverOriginalCost);
    resetMarkerDrag();

    saveState({
      miniGridNodes: restored.nodes,
      miniGridEdges: restored.edges,
      costBreakdown: restored.costBreakdown,
      solverOriginalCost: restored.solverOriginalCost,
    });
  };

  // Back to the imported points, discarding edges, poles and costs
  const handleResetMap = () => {
    setSolverOriginalCost(0);
    clearBaseline();
    // A fresh array so React re-renders markers even when nothing else changed
    setMiniGridNodes([...originalMiniGridNodes]);
    setMiniGridEdges([]);
    setCostBreakdown(createEmptyCostBreakdown());
    setCalcError(null);
    setError(null);
    setFileName(originalFileName);
    setComputingMiniGrid(false);
    shouldAutoFit.current = true;
  };

  const loadSavedRun = (run: MiniGridRun) => {
    const savedCostBreakdown = {
      ...run.costBreakdown,
      solverTerminalCount:
        run.costBreakdown.solverTerminalCount ??
        run.miniGridNodes.filter((n) => n.type === 'terminal').length,
    };
    const nodes = run.miniGridNodes || [];
    const edges = (run.miniGridEdges || []).map((e: MiniGridEdge) => ({
      start: e.start,
      end: e.end,
      lengthMeters: Number(e.lengthMeters) || 0,
      voltage: e.voltage || 'low',
    }));
    const savedTotal = run.costBreakdown?.grandTotal || 0;

    setMiniGridNodes(nodes);
    setMiniGridEdges(edges);
    setCostBreakdown(savedCostBreakdown);
    setSolverOriginalCost(savedTotal);
    setFileName(run.fileName || null);
    unitCosts.setPoleCost(Number(run.poleCost) || 100);
    unitCosts.setLowVoltageCost(Number(run.lowVoltageCost) || 10);
    unitCosts.setHighVoltageCost(Number(run.highVoltageCost) || 20);
    if (run.lengthConstraints) limits.applyConstraints(run.lengthConstraints);
    shouldAutoFit.current = true;

    captureBaseline({
      nodes,
      edges,
      costBreakdown: savedCostBreakdown,
      solverOriginalCost: savedTotal,
    });
    saveState({
      miniGridNodes: nodes,
      miniGridEdges: edges,
      costBreakdown: savedCostBreakdown,
      solverOriginalCost: savedTotal,
    });

    toast({ title: `Loaded: ${run.name || 'Mini-grid run'}` });
  };

  return {
    applyHistoryState,
    canClear,
    handleClearMap,
    canRestoreBaseline,
    handleRestoreBaseline,
    handleResetMap,
    loadSavedRun,
  };
}
