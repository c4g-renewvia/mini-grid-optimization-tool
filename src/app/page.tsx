'use client';

import React, {
  ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Script from 'next/script';
import Papa from 'papaparse';
import { signIn, useSession } from 'next-auth/react';
import { useToast } from '@/hooks/use-toast';

import {
  useMiniGridHistory,
  type HistoryState,
} from '@/hooks/useMiniGridHistory';
import { useBaselineLayout } from '@/hooks/useBaselineLayout';
import { useLatestRef } from '@/hooks/useLatestRef';
import { computeCostBreakdown } from '@/lib/minigrid/costBreakdown';
import { haversineDistance } from '@/lib/minigrid/geo';
import { EXAMPLE_CSV, EXAMPLE_FILE_NAME } from '@/lib/minigrid/exampleData';
import { adjustPolesAfterMove } from '@/lib/minigrid/poleAdjustment';
import {
  useMiniGridWorkspacePersistence,
  type PersistedMiniGridWorkspace,
} from '@/hooks/useMiniGridWorkspacePersistence';

import AddPointDialog from '@/components/minigrid-tool/define-markers/AddPointDialog';
import DefineMarkersSection from '@/components/minigrid-tool/define-markers/DefineMarkersSection';

import CostsSection from '@/components/minigrid-tool/costs-solver/CostsSection';
import SolverSection from '@/components/minigrid-tool/costs-solver/SolverSection';

import ExportAndSummarySection from '@/components/minigrid-tool/export-summary/ExportAndSummarySection';
import { computeLiveTotal } from '@/components/minigrid-tool/export-summary/costs';
import type { SolverSnapshot } from '@/components/minigrid-tool/export-summary/ExportSummary';

import NetworkValidationSection from '@/components/minigrid-tool/network-validation/NetworkValidationSection';
import SavedGridsSection from '@/components/minigrid-tool/SavedGridsSection';

import MapControls from '@/components/minigrid-tool/MapControls';
import HelpDialog, {
  HelpButton,
} from '@/components/minigrid-tool/onboarding/HelpDialog';
import { useOnboardingTour } from '@/components/minigrid-tool/onboarding/useOnboardingTour';

import type {
  CostBreakdown,
  LengthConstraints,
  MiniGridEdge,
  MiniGridNode,
  MiniGridRun,
  SolverRequest,
  Solvers,
} from '@/types/minigrid';
import { SidebarUserMenu } from '@/components/minigrid-tool/SidebarUserMenu';

declare global {
  interface Window {
    __initMiniGridMap?: () => void;
  }
}

function getFallbackMapsKey() {
  const runtimeKey =
    typeof window !== 'undefined'
      ? (window as unknown as { __APP_CONFIG__?: { mapsKey?: string } })
          .__APP_CONFIG__?.mapsKey
      : '';

  return runtimeKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';
}

function toLiteral(
  pos: google.maps.marker.AdvancedMarkerElement['position']
): google.maps.LatLngLiteral | null {
  if (!pos) return null;
  if (typeof pos.lat === 'function' && typeof pos.lng === 'function') {
    return { lat: pos.lat(), lng: pos.lng() };
  }
  return { lat: pos.lat as number, lng: pos.lng as number };
}

const formatMeters = (m: number) =>
  m.toLocaleString(undefined, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

const highVoltageColor = '#8B5CF6';
const lowVoltageColor = '#3B82F6';
const initialMapView = {
  center: { lat: 39.8283, lng: -98.5795 },
  zoom: 4,
  tilt: 0,
  heading: 0,
};

// ==================== MAIN COMPONENT ====================
export default function MiniGridToolPage() {
  const mapRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const markerDragRef = useRef<string | null>(null);
  const shouldAutoFit = useRef(true);
  const restoredSolverName = useRef<string | null>(null);

  const [miniGridEdges, setMiniGridEdges] = useState<MiniGridEdge[]>([]);
  const [miniGridNodes, setMiniGridNodes] = useState<MiniGridNode[]>([]);
  const [originalMiniGridNodes, setOriginalMiniGridNodes] = useState<
    MiniGridNode[]
  >([]);
  const [originalFileName, setOriginalFileName] = useState<string | null>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [computingMiniGrid, setComputingMiniGrid] = useState(false);

  const [poleCost, setPoleCost] = useState<number>(1000);
  const [lowVoltageCost, setLowVoltageCost] = useState<number>(20);
  const [highVoltageCost, setHighVoltageCost] = useState<number>(0);

  const [
    lowVoltagePoleToPoleMaxLength,
    setLowVoltagePoleToPoleLengthConstraint,
  ] = useState<number>(30);
  const [
    lowVoltagePoleToTerminalMaxLength,
    setLowVoltagePoleToTerminalLengthConstraint,
  ] = useState<number>(20);

  const [
    lowVoltagePoleToTerminalMinLength,
    setLowVoltagePoleToTerminalMinimumLength,
  ] = useState<number>(2);

  const [
    highVoltagePoleToPoleLengthConstraint,
    setHighVoltagePoleToPoleLengthConstraint,
  ] = useState<number>(0);
  const [
    highVoltagePoleToTerminalMaxLength,
    setHighVoltagePoleToTerminalLengthConstraint,
  ] = useState<number>(0);

  const [
    highVoltagePoleToTerminalMinLength,
    setHighVoltagePoleToTerminalMinimumLength,
  ] = useState<number>(0);

  const [costBreakdown, setCostBreakdown] = useState<CostBreakdown>({
    lowVoltageMeters: 0,
    highVoltageMeters: 0,
    totalMeters: 0,
    lowWireCost: 0,
    highWireCost: 0,
    wireCost: 0,
    poleCount: 0,
    poleCost: 0,
    pointCount: 0,
    grandTotal: 0,
  });

  const [solverOriginalCost, setSolverOriginalCost] = useState<number>(0);
  const { baselineLayout, setBaselineLayout, captureBaseline, clearBaseline } =
    useBaselineLayout();
  const [solverSnapshot, setSolverSnapshot] = useState<SolverSnapshot | null>(
    null
  );

  const [selectedCount, setSelectedCount] = useState<number>(10);
  const [isDragOver, setIsDragOver] = useState(false);
  const [allowDragTerminals, setAllowDragTerminals] = useState(true);
  const allowDragTerminalsRef = useRef(true); // Add this line
  const [insertPolesOnDrag, setInsertPolesOnDrag] = useState(true);
  const insertPolesOnDragRef = useLatestRef(insertPolesOnDrag);
  const lengthConstraintsRef = useLatestRef<LengthConstraints>({
    low: {
      poleToPoleMaxLength: lowVoltagePoleToPoleMaxLength,
      poleToTerminalMaxLength: lowVoltagePoleToTerminalMaxLength,
      poleToTerminalMinLength: lowVoltagePoleToTerminalMinLength,
    },
    high: {
      poleToPoleMaxLength: highVoltagePoleToPoleLengthConstraint,
      poleToTerminalMaxLength: highVoltagePoleToTerminalMaxLength,
      poleToTerminalMinLength: highVoltagePoleToTerminalMinLength,
    },
  });
  const [showEdgeLengths, setShowEdgeLengths] = useState(true); // ← NEW
  const [showMarkerLabels, setShowMarkerLabels] = useState(true);
  const showMarkerLabelsRef = useRef(true);
  const showEdgeLengthsRef = useRef(true);

  const [isAddPointDialogOpen, setIsAddPointDialogOpen] = useState(false);
  const [pendingPoint, setPendingPoint] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [newPointDetails, setNewPointDetails] = useState({
    name: '',
    type: 'terminal' as 'source' | 'terminal' | 'pole',
  });

  const [solvers, setSolvers] = useState<Solvers[]>([]);
  const [selectedSolverName, setSelectedSolverName] = useState<string>(
    'DiskBasedSteinerSolver'
  );

  const selectedSolver = solvers.find((s) => s.name === selectedSolverName);
  const [paramValues, setParamValues] = useState<Record<string, any>>({});
  const [useExistingPoles, setUseExistingPoles] = useState(false);

  const [calcError, setCalcError] = useState<string | null>(null);
  const [solverElapsedSeconds, setSolverElapsedSeconds] = useState<
    number | null
  >(null);
  const [solverElapsedDisplaySeconds, setSolverElapsedDisplaySeconds] =
    useState<number>(0);

  const lengthLabelsRef = useRef<google.maps.marker.AdvancedMarkerElement[]>(
    []
  );

  const [savedRuns, setSavedRuns] = useState<MiniGridRun[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const { startTour } = useOnboardingTour(() => setSidebarOpen(true));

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
      setPoleCost(workspace.poleCost);
      setLowVoltageCost(workspace.lowVoltageCost);
      setHighVoltageCost(workspace.highVoltageCost);
      setLowVoltagePoleToPoleLengthConstraint(
        workspace.lowVoltagePoleToPoleMaxLength
      );
      setLowVoltagePoleToTerminalLengthConstraint(
        workspace.lowVoltagePoleToTerminalMaxLength
      );
      setLowVoltagePoleToTerminalMinimumLength(
        workspace.lowVoltagePoleToTerminalMinLength
      );
      setHighVoltagePoleToPoleLengthConstraint(
        workspace.highVoltagePoleToPoleLengthConstraint
      );
      setHighVoltagePoleToTerminalLengthConstraint(
        workspace.highVoltagePoleToTerminalMaxLength
      );
      setHighVoltagePoleToTerminalMinimumLength(
        workspace.highVoltagePoleToTerminalMinLength
      );
      setSelectedCount(workspace.selectedCount);
      setAllowDragTerminals(workspace.allowDragTerminals);
      setInsertPolesOnDrag(workspace.insertPolesOnDrag ?? true);
      setShowEdgeLengths(workspace.showEdgeLengths);
      restoredSolverName.current = workspace.selectedSolverName;
      setSelectedSolverName(workspace.selectedSolverName);
      setParamValues(workspace.paramValues);
      setUseExistingPoles(workspace.useExistingPoles);
      setBaselineLayout(workspace.baselineLayout ?? null);
      shouldAutoFit.current = true;
    },
    [setBaselineLayout]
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
      poleCost,
      lowVoltageCost,
      highVoltageCost,
      lowVoltagePoleToPoleMaxLength,
      lowVoltagePoleToTerminalMaxLength,
      lowVoltagePoleToTerminalMinLength,
      highVoltagePoleToPoleLengthConstraint,
      highVoltagePoleToTerminalMaxLength,
      highVoltagePoleToTerminalMinLength,
      selectedCount,
      allowDragTerminals,
      insertPolesOnDrag,
      showEdgeLengths,
      selectedSolverName,
      paramValues,
      useExistingPoles,
      baselineLayout,
    },
    onRestore: restoreWorkspace,
    onError: setError,
  });

  const { saveState, undo, redo, canUndo, canRedo } = useMiniGridHistory({
    miniGridNodes: [],
    miniGridEdges: [],
    costBreakdown: {
      lowVoltageMeters: 0,
      highVoltageMeters: 0,
      totalMeters: 0,
      lowWireCost: 0,
      highWireCost: 0,
      wireCost: 0,
      poleCount: 0,
      poleCost: 0,
      pointCount: 0,
      grandTotal: 0,
    },
    solverOriginalCost: 0,
  });

  // 1. Add this near your other refs
  const stateRef = useRef({
    miniGridNodes,
    miniGridEdges,
    costBreakdown,
    solverOriginalCost,
    lowVoltageCost,
    highVoltageCost,
    poleCost,
    saveState,
  });

  // 2. Add this effect to sync it automatically
  useEffect(() => {
    stateRef.current = {
      miniGridNodes,
      miniGridEdges,
      costBreakdown,
      solverOriginalCost, // ← NEW
      lowVoltageCost,
      highVoltageCost,
      poleCost,
      saveState,
    };
  }, [
    miniGridNodes,
    miniGridEdges,
    costBreakdown,
    solverOriginalCost, // ← NEW
    lowVoltageCost,
    highVoltageCost,
    poleCost,
    saveState,
  ]);

  // Helper to bundle current state for the hook
  const captureState = (overrides = {}) => ({
    miniGridNodes,
    miniGridEdges,
    costBreakdown,
    solverOriginalCost, // ← NEW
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
    [map]
  );

  // ==================== KEYBOARD SHORTCUTS ====================
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Guard: Do not trigger if the user is typing inside an input box
      if (
        e
          .composedPath()
          .some(
            (target) =>
              target instanceof HTMLElement &&
              ([
                'INPUT',
                'TEXTAREA',
                'SELECT',
                'GMP-PLACE-AUTOCOMPLETE',
              ].includes(target.tagName) ||
                target.isContentEditable)
          )
      ) {
        return;
      }

      // 2. Detect Ctrl (Windows/Linux) or Cmd (Mac)
      const isModifierPressed = e.metaKey || e.ctrlKey;

      if (isModifierPressed && e.key.toLowerCase() === 'z') {
        e.preventDefault(); // Stop the browser's default text undo behavior

        if (e.shiftKey) {
          // REDO: Cmd/Ctrl + Shift + Z
          if (canRedo) {
            const s = redo();
            if (s) {
              applyHistoryState(s);
            }
          }
        } else {
          // UNDO: Cmd/Ctrl + Z
          if (canUndo) {
            const s = undo();
            if (s) {
              applyHistoryState(s);
            }
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    // Cleanup the event listener when the component unmounts or state changes
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canUndo, canRedo, undo, redo, applyHistoryState]); // Keep dependencies updated

  const { data: session, status: sessionStatus } = useSession();
  const { toast } = useToast();
  const shouldShowMapsKeyLoginPrompt =
    !session || session.user?.id === 'anonymous-user';
  const [mapsApiKey, setMapsApiKey] = useState<string>('');
  // Tracks the key that the <Script> tag was actually mounted with. The Google
  // Maps JS API cannot be safely reloaded with a different key once it has
  // already been injected into the document — doing so redefines the entire
  // `google.maps` namespace and leaves the already-created map instance out of
  // sync with it, causing "InvalidValueError: setMap: not an instance of Map".
  // So once a key has loaded the script, any change to the key triggers a full
  // page reload instead of swapping the <Script src> in place.
  const activeMapsApiKeyRef = useRef<string>('');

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

    if (sessionStatus === 'loading') {
      return;
    }

    if (!session?.user?.id || session.user.id === 'anonymous-user') {
      applyMapsApiKey(fallback);
      return;
    }

    try {
      const response = await fetch('/api/users/maps-key', {
        method: 'GET',
        cache: 'no-store',
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        toast({
          title: 'Could not load Google Maps API key',
          description: data.error || 'Please try again.',
          variant: 'destructive',
        });
        applyMapsApiKey(fallback);
        return;
      }

      const data = (await response.json()) as {
        hasKey: boolean;
        apiKey?: string;
      };
      applyMapsApiKey(data.apiKey || fallback);
    } catch (error) {
      console.error('Failed to load Google Maps API key:', error);
      toast({
        title: 'Could not load Google Maps API key',
        description: 'Could not retrieve your saved API key. Please try again.',
        variant: 'destructive',
      });
      applyMapsApiKey(fallback);
    }
  }, [session?.user?.id, sessionStatus, applyMapsApiKey, toast]);

  useEffect(() => {
    void loadMapsApiKey();
  }, [loadMapsApiKey]);

  useEffect(() => {
    const onMapsKeyUpdated = (event: Event) => {
      const fallback = getFallbackMapsKey();
      const detail = (event as CustomEvent<{ apiKey?: string }>).detail;
      const providedApiKey = detail?.apiKey?.trim();

      if (providedApiKey !== undefined) {
        applyMapsApiKey(providedApiKey || fallback);
      }
      void loadMapsApiKey();
    };

    window.addEventListener('maps-api-key-updated', onMapsKeyUpdated);
    return () => {
      window.removeEventListener('maps-api-key-updated', onMapsKeyUpdated);
    };
  }, [loadMapsApiKey, applyMapsApiKey]);

  useEffect(() => {
    showMarkerLabelsRef.current = showMarkerLabels;
    markersRef.current.forEach((marker) => {
      const label = (
        marker.content as HTMLElement | null
      )?.querySelector<HTMLElement>('[data-marker-label]');
      if (label) label.style.display = showMarkerLabels ? '' : 'none';
    });
  }, [showMarkerLabels]);

  useEffect(() => {
    allowDragTerminalsRef.current = allowDragTerminals;
  }, [allowDragTerminals]);

  useEffect(() => {
    showEdgeLengthsRef.current = showEdgeLengths;
    lengthLabelsRef.current.forEach((label) => {
      if (label) {
        label.map = showEdgeLengths ? map : null;
      }
    });
  }, [showEdgeLengths, map, miniGridEdges]);

  // ==================== MAP CLICK TO ADD MARKER ====================
  useEffect(() => {
    if (!map) return;

    const clickListener = map.addListener(
      'click',
      (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;

        const lat = e.latLng.lat();
        const lng = e.latLng.lng();

        // Optional: ignore clicks that are very close to existing markers
        const tooClose = miniGridNodes.some(
          (n) => haversineDistance(n.lat, n.lng, lat, lng) < 5
        );

        if (tooClose) return;

        setPendingPoint({ lat, lng });
        setIsAddPointDialogOpen(true);
      }
    );

    // Cleanup
    return () => {
      google.maps.event.removeListener(clickListener);
    };
  }, [map, miniGridNodes]); // Re-attach if points change (optional)

  const handleRemovePoint = useCallback(
    (pointName: string) => {
      // 1. Get the latest state from the Ref to avoid stale closures
      const current = stateRef.current;

      // console.log(
      //   'number of nodes before deletion',
      //   current.miniGridNodes.length
      // );
      // console.log(
      //   'number of edges before deletion',
      //   current.miniGridEdges.length
      // );

      // 2. Filter out the point
      const updatedNodes = current.miniGridNodes.filter(
        (n) => n.name !== pointName
      );

      // 3. Remove any edges connected to this point
      const updatedEdges = current.miniGridEdges.filter((edge) => {
        const startExists = updatedNodes.some(
          (n) => n.name === edge.start.name
        );
        const endExists = updatedNodes.some((n) => n.name === edge.end.name);
        return startExists && endExists;
      });

      // === RECALCULATE COST BREAKDOWN FROM SCRATCH ===
      const remainingPoles = updatedNodes.filter(
        (n) => n.type === 'pole'
      ).length;
      const newPoleCostTotal = remainingPoles * (current.poleCost || 0);

      let lowVoltageMeters = 0;
      let highVoltageMeters = 0;

      updatedEdges.forEach((edge) => {
        const meters = edge.lengthMeters || 0;
        if (edge.voltage === 'low') {
          lowVoltageMeters += meters;
        } else if (edge.voltage === 'high') {
          highVoltageMeters += meters;
        }
      });

      const totalMeters = lowVoltageMeters + highVoltageMeters;
      const lowWireCost = lowVoltageMeters * (current.lowVoltageCost || 0);
      const highWireCost = highVoltageMeters * (current.highVoltageCost || 0);
      const wireCost = lowWireCost + highWireCost;

      const newCostBreakdown: CostBreakdown = {
        solverTerminalCount: current.costBreakdown.solverTerminalCount,
        lowVoltageMeters,
        highVoltageMeters,
        totalMeters,
        lowWireCost,
        highWireCost,
        wireCost,
        poleCount: remainingPoles,
        poleCost: newPoleCostTotal,
        pointCount: updatedNodes.length,
        grandTotal: wireCost + newPoleCostTotal,
      };

      // 4. Update React State
      setMiniGridNodes(updatedNodes);
      setMiniGridEdges(updatedEdges);
      setCostBreakdown(newCostBreakdown);

      // 5. Push to History (with freshly calculated costs)
      current.saveState({
        miniGridNodes: updatedNodes,
        miniGridEdges: updatedEdges,
        costBreakdown: newCostBreakdown,
        solverOriginalCost: current.solverOriginalCost,
      });
    },
    [saveState]
  );

  const handleDeleteEdge = useCallback((clickedEdge: MiniGridEdge) => {
    const current = stateRef.current;

    if (
      !window.confirm(
        `Delete this ${clickedEdge.voltage.toUpperCase()} edge (${formatMeters(
          clickedEdge.lengthMeters
        )} m)?`
      )
    ) {
      return;
    }

    // Remove the edge (handles both forward and reverse direction)
    const updatedEdges = current.miniGridEdges.filter((e) => {
      const sameForward =
        e.start.name === clickedEdge.start.name &&
        e.end.name === clickedEdge.end.name;

      const sameReverse =
        e.start.name === clickedEdge.end.name &&
        e.end.name === clickedEdge.start.name;

      return !(sameForward || sameReverse);
    });

    // Calculate cost delta
    const isLow = clickedEdge.voltage === 'low';
    const deltaMeters = clickedEdge.lengthMeters;
    const deltaWire =
      deltaMeters * (isLow ? current.lowVoltageCost : current.highVoltageCost);

    const newCostBreakdown: CostBreakdown = {
      ...current.costBreakdown,
      lowVoltageMeters:
        current.costBreakdown.lowVoltageMeters - (isLow ? deltaMeters : 0),
      highVoltageMeters:
        current.costBreakdown.highVoltageMeters - (isLow ? 0 : deltaMeters),
      totalMeters: current.costBreakdown.totalMeters - deltaMeters,
      lowWireCost: current.costBreakdown.lowWireCost - (isLow ? deltaWire : 0),
      highWireCost:
        current.costBreakdown.highWireCost - (isLow ? 0 : deltaWire),
      wireCost: current.costBreakdown.wireCost - deltaWire,
      grandTotal: current.costBreakdown.grandTotal - deltaWire,
    };

    // Update React state
    setMiniGridEdges(updatedEdges);
    setCostBreakdown(newCostBreakdown);

    // Save to history
    current.saveState({
      miniGridNodes: current.miniGridNodes,
      miniGridEdges: updatedEdges,
      costBreakdown: newCostBreakdown,
      solverOriginalCost: current.solverOriginalCost,
    });
  }, []); // no extra deps needed — everything comes from the live ref

  const createMarker = useCallback(
    (
      point: {
        lat: number;
        lng: number;
        name: string;
        type?: 'source' | 'terminal' | 'pole' | 'info' | 'pme';
      },
      map: google.maps.Map
    ) => {
      const type = point.type || 'terminal';

      let displayTitle = point.name;
      if (point.type && !point.name.toLowerCase().includes(`(${point.type}`)) {
        displayTitle = `${point.name} (${point.type})`;
      }

      let iconUrl = 'http://maps.google.com/mapfiles/ms/icons/';
      let labelColor = 'white';
      let scaledSize = new google.maps.Size(36, 36);
      let fontSize = '13px';

      switch (type) {
        case 'source':
          iconUrl += 'green-dot.png';
          labelColor = '#00ff00';
          scaledSize = new google.maps.Size(40, 40);
          break;
        case 'terminal':
          iconUrl += 'blue-dot.png';
          labelColor = 'white';
          scaledSize = new google.maps.Size(25, 25);
          fontSize = '8';
          break;
        case 'pole':
          iconUrl += 'yellow-dot.png';
          scaledSize = new google.maps.Size(28, 28);
          fontSize = '11px';
          labelColor = '#ffff99';
          break;
        default:
          iconUrl += 'red-dot.png';
      }

      // === Build custom content properly ===
      const content = document.createElement('div');
      content.style.display = 'flex';
      content.style.flexDirection = 'column';
      content.style.alignItems = 'center';
      content.style.position = 'relative';
      content.style.pointerEvents = 'auto'; // Important for clicks

      // Icon wrapper with delete button
      const iconWrapper = document.createElement('div');
      iconWrapper.style.position = 'relative';
      iconWrapper.style.width = '44px';
      iconWrapper.style.height = '44px';
      iconWrapper.style.display = 'flex';
      iconWrapper.style.alignItems = 'center';
      iconWrapper.style.justifyContent = 'center';

      const iconImg = document.createElement('img');
      iconImg.src = iconUrl;
      iconImg.style.width = `${scaledSize.width}px`;
      iconImg.style.height = `${scaledSize.height}px`;
      iconImg.style.pointerEvents = 'none'; // Let wrapper handle events

      iconWrapper.appendChild(iconImg);

      // ==================== DELETE BUTTON (HOVER ONLY) ====================
      const deleteBtn = document.createElement('button');
      deleteBtn.textContent = '×';
      deleteBtn.style.position = 'absolute';
      deleteBtn.style.top = '-4px';
      deleteBtn.style.right = '-4px';
      deleteBtn.style.background = '#ef4444';
      deleteBtn.style.color = 'white';
      deleteBtn.style.border = 'none';
      deleteBtn.style.borderRadius = '9999px';
      deleteBtn.style.width = '18px';
      deleteBtn.style.height = '18px';
      deleteBtn.style.fontSize = '14px';
      deleteBtn.style.lineHeight = '1';
      deleteBtn.style.cursor = 'pointer';
      deleteBtn.style.boxShadow = '0 2px 6px rgba(0,0,0,0.4)';
      deleteBtn.style.zIndex = '100';
      deleteBtn.style.pointerEvents = 'auto';
      deleteBtn.style.opacity = '0'; // ← Hidden by default
      deleteBtn.style.transition = 'opacity 0.2s ease-in-out';

      // Show on hover (works over icon AND label)
      content.addEventListener('mouseenter', () => {
        deleteBtn.style.opacity = '1';
      });

      content.addEventListener('mouseleave', () => {
        deleteBtn.style.opacity = '0';
      });

      deleteBtn.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        e.preventDefault();

        if (window.confirm(`Delete ${point.name}?`)) {
          handleRemovePoint(point.name);
        }
      });

      iconWrapper.appendChild(deleteBtn);
      // =================================================================

      // Label below the icon
      const labelSpan = document.createElement('span');
      labelSpan.textContent = point.name;
      labelSpan.style.color = labelColor;
      labelSpan.style.fontSize = fontSize;
      labelSpan.style.fontWeight = 'bold';
      labelSpan.style.textShadow = '0 0 3px black';
      labelSpan.style.pointerEvents = 'none';
      labelSpan.dataset.markerLabel = 'true';
      if (!showMarkerLabelsRef.current) labelSpan.style.display = 'none';

      // Assemble in correct order
      content.appendChild(iconWrapper);
      content.appendChild(labelSpan);

      content.style.position = 'relative';
      content.style.transform = 'translate(0%, 25%)';

      const marker = new google.maps.marker.AdvancedMarkerElement({
        position: { lat: point.lat, lng: point.lng },
        map,
        content,
        title: displayTitle,
        gmpDraggable: true,
      });

      // === Drag logic remains mostly the same ===
      // (your existing dragstart, drag, dragend listeners go here)

      marker.addEventListener('gmp-dragstart', () => {
        const literal = toLiteral(marker.position);
        if (literal) {
          markerDragRef.current = `${literal.lat},${literal.lng}`;
        }
      });

      marker.addEventListener('gmp-drag', () => {
        const currentPos = toLiteral(marker.position);
        const prevStr = markerDragRef.current;
        if (!currentPos || !prevStr) return;

        const [prevLat, prevLng] = prevStr.split(',').map(Number);
        const isPole = point.type === 'pole';

        // 1. RULE: Terminals can only move if allowDragTerminals is true
        // We use the Ref version of the state if you have one, or ensure this
        // function is recreated when allowDragTerminals changes.
        if (!isPole && !allowDragTerminalsRef.current) {
          marker.position = { lat: prevLat, lng: prevLng };
          return;
        }

        let exceedsLimit = false;
        const targetLat = currentPos.lat;
        const targetLng = currentPos.lng;

        // 2. RULE: No edge can exceed 30m
        // We check every polyline connected to this specific marker
        polylinesRef.current.forEach((line) => {
          const path = line.getPath();
          if (path.getLength() !== 2) return;

          const start = path.getAt(0);
          const end = path.getAt(1);

          // NEW: Get the full edge data we attached when creating the polyline
          // (now contains complete MiniGridNode objects for start and end)
          const edgeData = line.get('edgeData') as MiniGridEdge | undefined;
          if (!edgeData) return;

          // Identify if this line is attached to the marker we are dragging
          const isStart = edgeData.start.name === point.name;
          const isEnd = edgeData.end.name === point.name;

          if (isStart || isEnd) {
            const otherNode = isStart ? end : start;
            const distance = haversineDistance(
              targetLat,
              targetLng,
              otherNode.lat(),
              otherNode.lng()
            );

            const isHighVoltage = line.get('strokeColor') === highVoltageColor;

            // Simplified — we can now read the type directly from the full nodes!
            const isPoleToPole =
              edgeData.start.type !== 'terminal' &&
              edgeData.end.type !== 'terminal';

            const voltageLimits =
              lengthConstraintsRef.current[isHighVoltage ? 'high' : 'low'];
            const maxAllowedMeters = isPoleToPole
              ? voltageLimits.poleToPoleMaxLength
              : voltageLimits.poleToTerminalMaxLength;

            if (distance > maxAllowedMeters) {
              exceedsLimit = true;
            }
          }
        });

        // 3. ENFORCEMENT: snap back, unless poles will be inserted on drop
        if (exceedsLimit && !insertPolesOnDragRef.current) {
          marker.position = { lat: prevLat, lng: prevLng };
          return;
        }

        // 4. UPDATE VISUALS: If rules are passed, move the lines and update solver
        const costDiff = { low: 0, high: 0 };

        polylinesRef.current.forEach((line) => {
          const path = line.getPath();
          const start = path.getAt(0);
          const end = path.getAt(1);
          const lineType =
            line.get('strokeColor') === lowVoltageColor ? 'low' : 'high';

          let isMatched = false;
          const oldDist = haversineDistance(
            start.lat(),
            start.lng(),
            end.lat(),
            end.lng()
          );

          if (
            Math.abs(start.lat() - prevLat) < 1e-9 &&
            Math.abs(start.lng() - prevLng) < 1e-9
          ) {
            line.setPath([{ lat: targetLat, lng: targetLng }, end]);
            isMatched = true;
          } else if (
            Math.abs(end.lat() - prevLat) < 1e-9 &&
            Math.abs(end.lng() - prevLng) < 1e-9
          ) {
            line.setPath([start, { lat: targetLat, lng: targetLng }]);
            isMatched = true;
          }

          if (isMatched) {
            const newDist = haversineDistance(
              line.getPath().getAt(0).lat(),
              line.getPath().getAt(0).lng(),
              line.getPath().getAt(1).lat(),
              line.getPath().getAt(1).lng()
            );
            costDiff[lineType] += newDist - oldDist;
          }
        });

        // 5. UPDATE STATE: Apply cost changes to the UI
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

        // Update the reference for the next 'drag' tick
        markerDragRef.current = `${targetLat},${targetLng}`;
      });

      // 5. Enforce final snap back when the user lets go of the mouse
      marker.addEventListener('gmp-dragend', () => {
        const prevStr = markerDragRef.current;

        // 1. GUARD: Prevent phantom events from destroying the undo stack
        // If there is no active drag reference, this is a phantom event from unmounting.
        if (!prevStr) return;

        // The prevStr holds the final valid position from the last 'drag' tick
        const [finalLat, finalLng] = prevStr.split(',').map(Number);

        // Snap the visual marker to ensure it rests exactly on the valid coords
        marker.position = { lat: finalLat, lng: finalLng };

        // 2. Grab the absolute latest state to avoid stale closures
        const current = stateRef.current;

        // 2. Calculate newly updated arrays synchronously
        const updatedNodes = current.miniGridNodes.map((n) =>
          n.name === point.name ? { ...n, lat: finalLat, lng: finalLng } : n
        );

        const updatedEdges = current.miniGridEdges.map((edge) => {
          if (edge.start.name === point.name) {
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
          if (edge.end.name === point.name) {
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
        const adjustment = insertPolesOnDragRef.current
          ? adjustPolesAfterMove({
              nodes: updatedNodes,
              edges: updatedEdges,
              movedNodeName: point.name,
              limits: lengthConstraintsRef.current,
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

        // 3. Update React State with the newly calculated arrays
        setMiniGridNodes(finalNodes);
        setMiniGridEdges(finalEdges);
        if (finalCostBreakdown !== current.costBreakdown) {
          setCostBreakdown(finalCostBreakdown);
        }

        // 4. Save to History EXACTLY the fresh state you just calculated
        current.saveState({
          miniGridNodes: finalNodes,
          miniGridEdges: finalEdges,
          costBreakdown: finalCostBreakdown,
          solverOriginalCost: current.solverOriginalCost,
        });

        markerDragRef.current = null;
      });

      return marker;
    },
    [handleRemovePoint]
  );

  const [sidebarWidth, setSidebarWidth] = useState(500); // default width, resized to 1/3 of the screen on mount

  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    if (window.innerWidth >= 768) {
      setSidebarWidth(Math.max(420, Math.round(window.innerWidth / 3)));
    }
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isResizing) return;

    const newWidth = e.clientX; // ← Changed: now uses left position (clientX)

    if (newWidth >= 360 && newWidth <= window.innerWidth * 0.75) {
      setSidebarWidth(newWidth);
    }
  };

  const handleMouseUp = () => {
    setIsResizing(false);
    document.body.style.cursor = 'default';
    document.body.style.userSelect = '';
  };

  const getNextNameForType = (type: 'source' | 'terminal' | 'pole'): string => {
    const allPoints = [...miniGridNodes];

    const existingNumbers = allPoints
      .filter((p) => p.type === type)
      .map((p) => {
        const match = p.name.match(/(\d+)$/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter((n) => !isNaN(n));

    const maxNumber =
      existingNumbers.length > 0 ? Math.max(...existingNumbers) : 0;
    const nextNumber = maxNumber + 1;

    const typeLabel = type.charAt(0).toUpperCase() + type.slice(1);
    return `${typeLabel} ${String(nextNumber).padStart(2, '0')}`;
  };

  const validationLimits = useMemo(
    () => ({
      poleToPoleMax: lowVoltagePoleToPoleMaxLength,
      poleToTerminalMax: lowVoltagePoleToTerminalMaxLength,
      poleToTerminalMin: lowVoltagePoleToTerminalMinLength,
    }),
    [
      lowVoltagePoleToPoleMaxLength,
      lowVoltagePoleToTerminalMaxLength,
      lowVoltagePoleToTerminalMinLength,
    ]
  );

  const focusNodes = (indices: number[]) => {
    if (!map || indices.length === 0) return;
    const pts = miniGridNodes.filter((n) => indices.includes(n.index));
    if (pts.length === 0) return;
    if (pts.length === 1) {
      map.panTo({ lat: pts[0].lat, lng: pts[0].lng });
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    pts.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
    map.fitBounds(bounds, 120);
  };

  // Default the type when the dialog opens: source first, terminal after
  useEffect(() => {
    if (!isAddPointDialogOpen) return;
    const hasSource = miniGridNodes.some((n) => n.type === 'source');
    setNewPointDetails((prev) => ({
      ...prev,
      type: hasSource ? 'terminal' : 'source',
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAddPointDialogOpen]);

  // Inside MiniGridToolPage component, near your other useEffects
  // Replace the old useEffect with this one
  useEffect(() => {
    if (!isAddPointDialogOpen) return;
    const nextName = getNextNameForType(newPointDetails.type);
    setNewPointDetails((prev) => ({ ...prev, name: nextName }));
  }, [isAddPointDialogOpen, newPointDetails.type, miniGridNodes]);

  // 1. Wrap initMap in useCallback to stabilize it
  const initMap = useCallback(async () => {
    if (!window.google?.maps?.importLibrary || !mapRef.current || map) return;

    const { Map, MapTypeControlStyle } =
      await google.maps.importLibrary('maps');

    if (!mapRef.current || map) return;

    const googleMap = new Map(mapRef.current, {
      ...initialMapView,
      mapTypeId: 'satellite' as google.maps.MapTypeId,
      fullscreenControl: false,
      streetViewControl: false,
      mapId: 'DEMO_MAP_ID',
      mapTypeControl: true, // ensure it's visible
      mapTypeControlOptions: {
        style: MapTypeControlStyle.DEFAULT, // or HORIZONTAL_BAR, DROPDOWN_MENU
        position: google.maps.ControlPosition.TOP_RIGHT,
      },
    });

    setMap(googleMap);
  }, [map]);

  useEffect(() => {
    window.__initMiniGridMap = () => {
      void initMap();
    };

    return () => {
      delete window.__initMiniGridMap;
    };
  }, [initMap]);

  // 2. Add this effect to catch cases where the script is already loaded (navigation back)
  useEffect(() => {
    if (window.google?.maps && mapRef.current && !map) {
      void initMap();
    }
  }, [initMap, map]);

  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  });
  // ==================== SOLVERS & PARAMETERS ====================
  const updateParam = (paramName: string, value: any) => {
    const paramDef = selectedSolver?.params.find((p) => p.name === paramName);
    if (!paramDef) return;

    let parsedValue = value;

    if (paramDef.type === 'bool') {
      parsedValue = Boolean(value); // safely convert to boolean
    } else if (paramDef.type === 'int' || paramDef.type === 'float') {
      parsedValue = Number(value);
      if (isNaN(parsedValue)) return;
    } else {
      parsedValue = String(value);
    }

    setParamValues((prev) => ({ ...prev, [paramName]: parsedValue }));
  };

  // ==================== MAP EFFECTS (Markers + Lines) ====================
  useEffect(() => {
    // Guard against a stale map instance left over from a previous Google
    // Maps script load (e.g. if the Maps API key changed mid-session and the
    // `google.maps` namespace was redefined). Without this check, passing a
    // stale instance to Polyline/AdvancedMarkerElement throws
    // "InvalidValueError: setMap: not an instance of Map".
    if (!map || !(map instanceof google.maps.Map)) return;

    // Clear old polylines
    polylinesRef.current.forEach((line) => line.setMap(null));
    polylinesRef.current = [];

    // Clear old length labels
    lengthLabelsRef.current.forEach((label) => {
      label.map = null;
    });
    lengthLabelsRef.current = [];

    miniGridEdges.forEach((edge) => {
      if (!edge.start || !edge.end) return;

      const color =
        edge.voltage === 'high' ? highVoltageColor : lowVoltageColor;
      const weight = edge.voltage === 'high' ? 6 : 4;

      const polyline = new google.maps.Polyline({
        path: [edge.start, edge.end],
        geodesic: true,
        strokeColor: color,
        strokeOpacity: 0.9,
        strokeWeight: weight,
        map,
      });

      polyline.set('edgeData', { ...edge });
      polyline.addListener('click', () => {
        const edgeData = polyline.get('edgeData') as MiniGridEdge;
        if (edgeData) handleDeleteEdge(edgeData);
      });

      polylinesRef.current.push(polyline);

      // === NEW: Add length label at midpoint ===
      const midLat = (edge.start.lat + edge.end.lat) / 2;
      const midLng = (edge.start.lng + edge.end.lng) / 2;

      const labelContent = document.createElement('div');
      labelContent.className = 'edge-length-label';
      labelContent.style.cssText = `
      background: rgba(0, 0, 0, 0.75);
      color: white;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 6px;
      border-radius: 9999px;
      white-space: nowrap;
      pointer-events: none;
      user-select: none;
      box-shadow: 0 1px 3px rgba(0,0,0,0.4);
      border: 1px solid rgba(255,255,255,0.2);
    `;
      labelContent.textContent = `${formatMeters(edge.lengthMeters)} m`;

      const lengthLabel = new google.maps.marker.AdvancedMarkerElement({
        position: { lat: midLat, lng: midLng },
        map: showEdgeLengthsRef.current ? map : null,
        content: labelContent,
        zIndex: 10, // above polylines
      });

      lengthLabelsRef.current.push(lengthLabel);
    });
  }, [map, miniGridEdges]);

  useEffect(() => {
    return () => {
      lengthLabelsRef.current.forEach((label) => {
        label.map = null;
      });
    };
  }, []);

  // ==================== FILE HANDLING, SOLVER, etc. ====================
  const getSolversURL = '/api/solver/solvers';

  useEffect(() => {
    if (!session?.user?.id) return;

    const fetchSaved = async () => {
      setLoadingSaved(true);
      try {
        const res = await fetch('/api/minigrids');
        if (res.ok) {
          const data = await res.json();
          setSavedRuns(data);
        }
      } catch (err) {
        console.error('Failed to load saved runs', err);
      } finally {
        setLoadingSaved(false);
      }
    };

    fetchSaved();
  }, [session?.user?.id]);

  // ==================== MARKER RENDERING ====================
  useEffect(() => {
    if (!map || !(map instanceof google.maps.Map)) return;

    // Clear old markers safely
    markersRef.current.forEach((marker) => {
      google.maps.event.clearInstanceListeners(marker);
      marker.map = null;
    });
    markersRef.current = [];

    // Combine points - miniGridNodes has priority
    const allPointsMap = new Map<string, MiniGridNode>();

    miniGridNodes.forEach((node) => {
      if (node?.name) allPointsMap.set(node.name, node);
    });

    const pointsToShow = Array.from(allPointsMap.values());

    if (pointsToShow.length === 0) return;

    const bounds = new google.maps.LatLngBounds();
    let hasValidPoints = false;

    pointsToShow.forEach((point) => {
      if (isNaN(point.lat) || isNaN(point.lng)) return;

      hasValidPoints = true;

      const marker = createMarker(
        {
          lat: point.lat,
          lng: point.lng,
          name: point.name,
          type: point.type,
        },
        map
      );

      markersRef.current.push(marker);
      bounds.extend({ lat: point.lat, lng: point.lng });
    });

    // Auto-fit when appropriate
    let autoFitTimeout: ReturnType<typeof setTimeout> | undefined;
    if (hasValidPoints && shouldAutoFit.current) {
      autoFitTimeout = setTimeout(() => {
        map.fitBounds(bounds, { bottom: 80, left: 250, right: 20, top: 80 });
        map.setTilt(0); // force flat view (no 3D tilt)
        map.setHeading(0); // force north-up (no rotation)
      }, 50);
    }

    shouldAutoFit.current = false;
    return () => {
      if (autoFitTimeout !== undefined) clearTimeout(autoFitTimeout);
    };
  }, [map, miniGridNodes, createMarker]);

  // ==================== FETCH SOLVERS ====================
  useEffect(() => {
    const fetchSolvers = async () => {
      try {
        // 1. ADD A CACHE BUSTER TO THE URL
        const cacheBusterUrl = `${getSolversURL}?t=${Date.now()}`;

        const res = await fetch(cacheBusterUrl, {
          method: 'GET',
          cache: 'no-store', // Force fresh response
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
            Expires: '0',
          },
        });

        if (!res.ok) {
          const data = (await res.json()) as { detail?: string };
          throw new Error(data.detail || `HTTP error! status: ${res.status}`);
        }

        const rawData = await res.json();

        let solversList: any[] = [];

        if (Array.isArray(rawData)) {
          solversList = rawData;
        } else if (rawData.solvers && Array.isArray(rawData.solvers)) {
          solversList = rawData.solvers;
        } else if (rawData.data) {
          solversList = Array.isArray(rawData.data) ? rawData.data : [];
        }

        // Final cleaning
        const cleanedSolvers = solversList.map((s: any) => ({
          name: s.name || String(s),
          params: Array.isArray(s.params) ? s.params : [],
          info: s.info ?? null,
        }));

        setSolvers(cleanedSolvers);
      } catch (err) {
        console.error('❌ Failed to fetch solvers:', err);

        setSolvers([]);
        toast({
          title: 'Could not load solvers',
          description:
            err instanceof Error
              ? err.message
              : 'Solver backend is unavailable.',
          variant: 'destructive',
        });
      }
    };

    fetchSolvers();
  }, [getSolversURL, toast]);

  // ==================== INITIALIZE PARAM VALUES ====================
  useEffect(() => {
    if (!selectedSolver) {
      setParamValues({});
      return;
    }

    if (restoredSolverName.current === selectedSolverName) {
      restoredSolverName.current = null;
      return;
    }

    const initial: Record<string, any> = {};

    selectedSolver.params.forEach((param) => {
      // Use the default value as-is (boolean, number, string, etc.)
      initial[param.name] = param.default;
    });

    setParamValues(initial);
  }, [selectedSolver, selectedSolverName]);

  const handleConfirmNewPoint = () => {
    if (!pendingPoint) return;

    const newLocation: MiniGridNode = {
      index: miniGridNodes.length + 1,
      name: newPointDetails.name,
      type: newPointDetails.type,
      lat: pendingPoint.lat,
      lng: pendingPoint.lng,
    };

    const updatedNodes: MiniGridNode[] = [...miniGridNodes, newLocation];

    // Update React State
    setMiniGridNodes(updatedNodes);

    // --- START COST RECALCULATION ---
    let updatedCostBreakdown = { ...costBreakdown };

    if (newPointDetails.type === 'pole') {
      const newPoleCount = updatedCostBreakdown.poleCount + 1;
      const newPoleCostTotal = newPoleCount * poleCost;

      updatedCostBreakdown = {
        ...updatedCostBreakdown,
        poleCount: newPoleCount,
        poleCost: newPoleCostTotal,
        // Update grand total by adding a single pole's cost
        grandTotal: updatedCostBreakdown.grandTotal + poleCost,
      };

      // Update state so the UI reflects the change immediately
      setCostBreakdown(updatedCostBreakdown);
    }

    // Save to History (Pass the updated arrays directly)
    saveState(
      captureState({
        miniGridNodes: updatedNodes,
        miniGridEdges: [...miniGridEdges],
        costBreakdown: { ...updatedCostBreakdown },
      })
    );

    setIsAddPointDialogOpen(false);
    setPendingPoint(null);
  };

  // ====================== parseKml FUNCTION ======================

  const parseKml = (
    text: string
  ): {
    nodes: MiniGridNode[];
    edges: MiniGridEdge[];
    costBreakdown: CostBreakdown;
  } => {
    const sanitizeKml = (raw: string): string =>
      raw
        // Fix common malformed gx payloads seen in field exports.
        .replace(/<\s*gx:drawOrder[^<]*<\/\s*gx:drawOrder\s*>/gi, '')
        .replace(/<\s*gx:altitudeMode[^<]*<\/\s*gx:altitudeMode\s*>/gi, '')
        // Remove remaining gx namespaced tags (open/close/self-closing).
        .replace(/<\s*\/?\s*gx:[^>]*>/gi, '');

    const parser = new DOMParser();
    const xml = parser.parseFromString(sanitizeKml(text), 'application/xml');

    if (xml.getElementsByTagName('parsererror').length > 0) {
      const parserErrorText =
        xml.getElementsByTagName('parsererror')[0]?.textContent?.trim() ||
        'Unknown XML parser error';
      console.error('KML parsing error:', parserErrorText);
      return {
        nodes: [],
        edges: [],
        costBreakdown: {
          lowVoltageMeters: 0,
          highVoltageMeters: 0,
          totalMeters: 0,
          lowWireCost: 0,
          highWireCost: 0,
          wireCost: 0,
          poleCount: 0,
          poleCost: 0,
          pointCount: 0,
          grandTotal: 0,
        },
      };
    }

    const placemarks = Array.from(xml.getElementsByTagName('Placemark'));
    const folders = Array.from(xml.getElementsByTagName('Folder'));
    const nodes: MiniGridNode[] = [];
    const edges: MiniGridEdge[] = [];

    // ←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←
    // CRITICAL FIX: Declare costBreakdown BEFORE the loop
    // ←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←
    const costBreakdown: CostBreakdown = {
      lowVoltageMeters: 0,
      highVoltageMeters: 0,
      totalMeters: 0,
      lowWireCost: 0,
      highWireCost: 0,
      wireCost: 0,
      poleCount: 0,
      poleCost: 0,
      pointCount: 0,
      grandTotal: 0,
      // Optional fields we'll populate from the summary
      usedPoleCost: undefined,
      usedLowCostPerMeter: undefined,
      usedHighCostPerMeter: undefined,
    };

    const folderNameByPlacemark = new Map<Element, string>();
    folders.forEach((folder) => {
      const folderName =
        folder
          .getElementsByTagName('name')[0]
          ?.textContent?.trim()
          .toLowerCase() || '';
      Array.from(folder.getElementsByTagName('Placemark')).forEach((pm) => {
        if (!folderNameByPlacemark.has(pm))
          folderNameByPlacemark.set(pm, folderName);
      });
    });

    console.log('folderNameByPlacemark:', folderNameByPlacemark);
    console.log('folders:', folders);
    console.log('placemarks:', placemarks);

    placemarks.forEach((pm) => {
      const nameEl = pm.getElementsByTagName('name')[0];
      const name = nameEl?.textContent?.trim() || '';
      const folderName = folderNameByPlacemark.get(pm) || '';

      const descEl = pm.getElementsByTagName('description')[0];
      let descText = descEl?.textContent?.trim() || '';

      // Clean description text
      descText = descText
        .replace(/<[^>]+>/g, '')
        .replace(/\xa0/g, ' ')
        .replace(/• /g, '')
        .trim();

      const pointEl = pm.getElementsByTagName('Point')[0];
      const lineEl = pm.getElementsByTagName('LineString')[0];

      // ==================== SUMMARY PLACEMARK (COST DATA) ====================
      if (name === 'Mini-Grid Cost Summary') {
        console.log('Found Mini-Grid Cost Summary');
        console.log('Desc:', descText);
        const lines = descText
          .split(/\n+/)
          .map((l) => l.trim())
          .filter((l) => l);

        lines.forEach((line) => {
          if (line.startsWith('Grand Total:')) {
            costBreakdown.grandTotal =
              parseFloat(line.split(':')[1].replace(/[^0-9.]/g, '')) || 0;
          } else if (line.startsWith('Wire:')) {
            costBreakdown.wireCost =
              parseFloat(line.split(':')[1].replace(/[^0-9.]/g, '')) || 0;
          } else if (line.startsWith('Low:')) {
            const parts = line.split('→');
            if (parts[0]) {
              costBreakdown.lowVoltageMeters =
                parseFloat(parts[0].replace(/[^0-9.]/g, '')) || 0;
            }
            if (parts[1]) {
              costBreakdown.lowWireCost =
                parseFloat(parts[1].replace(/[^0-9.]/g, '')) || 0;
            }
          } else if (line.startsWith('High:')) {
            const parts = line.split('→');
            if (parts[0]) {
              costBreakdown.highVoltageMeters =
                parseFloat(parts[0].replace(/[^0-9.]/g, '')) || 0;
            }
            if (parts[1]) {
              costBreakdown.highWireCost =
                parseFloat(parts[1].replace(/[^0-9.]/g, '')) || 0;
            }
          } else if (line.startsWith('Poles:')) {
            const parts = line.split(':')[1].split('×');
            if (parts[0]) {
              costBreakdown.poleCount = parseInt(parts[0].trim()) || 0;
            }
            if (parts[1]) {
              costBreakdown.usedPoleCost =
                parseFloat(parts[1].replace(/[^0-9.]/g, '')) || 0;
            }
            costBreakdown.poleCost =
              costBreakdown.poleCount * (costBreakdown.usedPoleCost || 0);
          } else if (line.startsWith('Nodes:')) {
            costBreakdown.pointCount =
              parseInt(line.split(':')[1].split('•')[0].trim()) || 0;
          }
        });

        // Calculate and store original per-unit costs (this is what you asked for)
        if (costBreakdown.lowVoltageMeters > 0) {
          costBreakdown.usedLowCostPerMeter =
            costBreakdown.lowWireCost / costBreakdown.lowVoltageMeters;
        }
        if (costBreakdown.highVoltageMeters > 0) {
          costBreakdown.usedHighCostPerMeter =
            costBreakdown.highWireCost / costBreakdown.highVoltageMeters;
        }

        return;
      }

      if (pointEl) {
        const coordsText =
          pointEl.getElementsByTagName('coordinates')[0]?.textContent?.trim() ||
          '';
        if (!coordsText) return;

        const [lngStr, latStr] = coordsText.split(',');
        const lng = parseFloat(lngStr);
        const lat = parseFloat(latStr);
        if (isNaN(lat) || isNaN(lng)) return;

        // Regular node (source/terminal/pole/info) + folder-based fallback typing
        const descLines = descText.split(/\n+/).map((l) => l.trim());
        let type: 'source' | 'terminal' | 'pole' | 'info' | 'pme' = 'terminal';
        let index = -1;

        descLines.forEach((l) => {
          if (l.startsWith('Type:')) {
            const parsedType = l.split(':')[1].trim().toLowerCase();
            if (
              parsedType === 'source' ||
              parsedType === 'terminal' ||
              parsedType === 'pole' ||
              parsedType === 'info' ||
              parsedType === 'pme'
            ) {
              type = parsedType;
            }
          }
          if (l.startsWith('Index:')) {
            index = parseInt(l.split(':')[1].trim());
          }
        });

        const lowerName = name.toLowerCase();
        const sourceContext = `${folderName} ${lowerName}`;

        if (folderName.includes('design information')) {
          type = 'info';
        } else if (folderName.includes('pme')) {
          type = 'pme';
        } else if (
          folderName.includes('poles') ||
          folderName.includes('nodes') ||
          folderName.includes('power') ||
          /^p\d+$/i.test(name)
        ) {
          if (lowerName.includes('power') || lowerName.includes('generation')) {
            type = 'source';
          } else if (lowerName.startsWith('p')) {
            type = 'pole';
          }
        }

        nodes.push({ index, lat, lng, name, type });
      } else if (lineEl) {
        // Edge parsing
        const coordsText =
          lineEl.getElementsByTagName('coordinates')[0]?.textContent?.trim() ||
          '';
        const coords = coordsText.split(/\s+/).filter((c) => c);
        if (coords.length < 2) return;

        const findNode = (lat: number, lng: number) =>
          nodes.find(
            (n) => Math.abs(n.lat - lat) < 1e-9 && Math.abs(n.lng - lng) < 1e-9
          );

        let voltage: 'low' | 'high' = 'low';
        const lineScope = `${name.toLowerCase()} ${folderName}`;
        if (
          lineScope.includes('(high)') ||
          lineScope.includes('hv') ||
          lineScope.includes('high')
        ) {
          voltage = 'high';
        }

        let lengthMeters = 0;
        const descLines = descText.split(/\n+/).map((l) => l.trim());
        descLines.forEach((l) => {
          if (l.startsWith('Length:')) {
            lengthMeters =
              parseFloat(l.split(':')[1].replace(/[^0-9.]/g, '')) || 0;
          }
        });

        for (let i = 0; i < coords.length - 1; i++) {
          const [startLngStr, startLatStr] = coords[i].split(',');
          const [endLngStr, endLatStr] = coords[i + 1].split(',');
          const start = findNode(
            parseFloat(startLatStr),
            parseFloat(startLngStr)
          );
          const end = findNode(parseFloat(endLatStr), parseFloat(endLngStr));
          if (!start || !end) continue;

          edges.push({
            start,
            end,
            lengthMeters:
              lengthMeters > 0 ? lengthMeters / (coords.length - 1) : 0,
            voltage,
          });
        }
      }
    });

    // Final safety net
    costBreakdown.totalMeters =
      costBreakdown.lowVoltageMeters + costBreakdown.highVoltageMeters;

    return { nodes, edges, costBreakdown };
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow uploading the same file name again
    if (!file) return;

    processFile(file);
    setAllowDragTerminals(true);
  };

  const processFile = (file: File) => {
    // Clear old visuals immediately (no saveState yet)
    setMiniGridEdges([]);
    setMiniGridNodes([]);
    setCostBreakdown({
      lowVoltageMeters: 0,
      highVoltageMeters: 0,
      totalMeters: 0,
      lowWireCost: 0,
      highWireCost: 0,
      wireCost: 0,
      poleCount: 0,
      poleCost: 0,
      pointCount: 0,
      grandTotal: 0,
    });
    setCalcError(null);
    setError(null);
    setFileName(file.name);
    setOriginalFileName(file.name);
    setLoading(true);

    setSolverOriginalCost(0);

    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith('.kml')) {
      // ── KML branch ─────────────────────────────────────
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        try {
          const parsed = parseKml(text);

          if (parsed.nodes.length === 0 && parsed.edges.length === 0) {
            setError('No valid data found in the KML file.');
            setLoading(false);
            return;
          }

          // Filter and prepare the exact state we will save
          const validNodes = parsed.nodes
            .filter((n) => !isNaN(n.lat) && !isNaN(n.lng))
            .map((n, idx) => ({
              ...n,
              index: n.index >= 0 ? n.index : idx,
            }));

          const originalPoints: MiniGridNode[] = validNodes
            .filter((n) => n.type !== 'pole')
            .map((n) => ({
              index: n.index,
              name: n.name,
              type: n.type,
              lat: n.lat,
              lng: n.lng,
            }));

          const newCostBreakdown: CostBreakdown = parsed.costBreakdown || {
            lowVoltageMeters: 0,
            highVoltageMeters: 0,
            totalMeters: 0,
            lowWireCost: 0,
            highWireCost: 0,
            wireCost: 0,
            poleCount: 0,
            poleCost: 0,
            pointCount: 0,
            grandTotal: 0,
          };
          newCostBreakdown.solverTerminalCount = validNodes.filter(
            (n) => n.type === 'terminal'
          ).length;

          // ─────────────────────────────────────────────────────
          // UPDATE UI STATE
          // ─────────────────────────────────────────────────────
          setMiniGridNodes(validNodes);
          setMiniGridEdges(parsed.edges);
          setOriginalMiniGridNodes(originalPoints);
          setCostBreakdown(newCostBreakdown);
          setSolverOriginalCost(newCostBreakdown.grandTotal);

          // Restore per-unit costs if they were saved in the KML
          if (parsed.costBreakdown) {
            const cb = parsed.costBreakdown;

            // Prefer the explicitly stored unit costs (most accurate)
            if (cb.usedPoleCost !== undefined && cb.usedPoleCost > 0) {
              setPoleCost(cb.usedPoleCost);
            } else if (cb.poleCount > 0 && cb.poleCost > 0) {
              setPoleCost(Math.round(cb.poleCost / cb.poleCount));
            }

            const lowM = cb.lowVoltageMeters || 0;
            if (lowM > 0) {
              const restoredLow =
                cb.usedLowCostPerMeter ?? cb.lowWireCost / lowM;
              setLowVoltageCost(Number(restoredLow.toFixed(2)));
            }

            const highM = cb.highVoltageMeters || 0;
            if (highM > 0) {
              const restoredHigh =
                cb.usedHighCostPerMeter ?? cb.highWireCost / highM;
              setHighVoltageCost(Number(restoredHigh.toFixed(2)));
            }
          }

          shouldAutoFit.current = true;
          // ─────────────────────────────────────────────────────
          // SAVE THE CORRECT NEW STATE TO HISTORY (this fixes redo)
          // ─────────────────────────────────────────────────────
          captureBaseline({
            nodes: validNodes,
            edges: parsed.edges,
            costBreakdown: newCostBreakdown,
            solverOriginalCost: newCostBreakdown.grandTotal,
          });
          saveState({
            miniGridNodes: validNodes,
            miniGridEdges: parsed.edges,
            costBreakdown: newCostBreakdown,
            solverOriginalCost: newCostBreakdown.grandTotal,
          });
        } catch (err) {
          setError('Error parsing KML file.');
          console.error(err);
        } finally {
          setLoading(false);
        }
      };

      reader.onerror = () => {
        setError('Failed to read KML file.');
        setLoading(false);
      };
      reader.readAsText(file);
    } else {
      // ── CSV branch ─────────────────────────────────────
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        transformHeader: (h) => h.trim().toLowerCase(),
        complete: (result) => {
          try {
            const rows = result.data as Record<string, string>[];

            let counter = 0; // overall index counter (if needed)
            const nameCounter = new Map<string, number>(); // tracks how many times each name appeared

            const parsedPoints: MiniGridNode[] = rows
              .map((row) => {
                // Parse basic fields
                const rawName = (
                  row.name?.trim() ||
                  row['name'] ||
                  'Unnamed'
                ).trim();
                const typeStr = row.type?.trim() || row['type'] || 'terminal';
                const latStr = row.latitude || row.lat || '';
                const lngStr = row.longitude || row.lng || '';

                const lat = parseFloat(latStr);
                const lng = parseFloat(lngStr);

                if (isNaN(lat) || isNaN(lng)) return null;

                const type = typeStr.toLowerCase();

                // === Name with intelligent counter logic ===
                let displayName = rawName;

                if (nameCounter.has(rawName)) {
                  // Name has been seen before → increment counter
                  const count = nameCounter.get(rawName)! + 1;
                  nameCounter.set(rawName, count);
                  displayName = `${rawName} ${count}`;
                } else {
                  // First time seeing this name
                  nameCounter.set(rawName, 1);
                  // Keep original name (no number)
                }

                // Optional: still keep an overall index if you need it
                const index: number = Number(row.index?.trim()) || counter++;

                return {
                  index,
                  name: displayName,
                  lat,
                  lng,
                  type,
                };
              })
              .filter((p): p is MiniGridNode => p !== null);

            if (parsedPoints.length === 0) {
              setError(
                'No valid rows found. Expected columns: Name, Type (source/terminal), Latitude, Longitude.'
              );
            } else {
              // ─────────────────────────────────────────────────────
              // UPDATE UI STATE
              // ─────────────────────────────────────────────────────
              setOriginalMiniGridNodes(parsedPoints);
              setMiniGridNodes(parsedPoints);
              shouldAutoFit.current = true;

              // ─────────────────────────────────────────────────────
              // SAVE THE CORRECT NEW STATE TO HISTORY (this fixes redo)
              // ─────────────────────────────────────────────────────
              saveState({
                miniGridNodes: [], // CSV has no poles/edges yet
                miniGridEdges: [],
                costBreakdown: {
                  lowVoltageMeters: 0,
                  highVoltageMeters: 0,
                  totalMeters: 0,
                  lowWireCost: 0,
                  highWireCost: 0,
                  wireCost: 0,
                  poleCount: 0,
                  poleCost: 0,
                  pointCount: 0,
                  grandTotal: 0,
                },
                solverOriginalCost: 0,
              });
            }
          } catch (err) {
            setError('Error parsing CSV file.');
            console.error(err);
          } finally {
            setLoading(false);
          }
        },
        error: (err) => {
          setError('Failed to read file.');
          console.error(err);
          setLoading(false);
        },
      });
    }
  };

  const handleGenerateTestData = async () => {
    setLoading(true);
    setError(null);

    try {
      // Use selectedCount from state instead of a parameter
      await generateTestData(selectedCount);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to generate test data';
      setError(msg);
      console.error('Test data generation failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const generateTestData = (count: number) => {
    // First, clear old derived state (but do NOT save yet)
    setMiniGridEdges([]);
    setSolverOriginalCost(0);
    setCostBreakdown({
      lowVoltageMeters: 0,
      highVoltageMeters: 0,
      totalMeters: 0,
      lowWireCost: 0,
      highWireCost: 0,
      wireCost: 0,
      poleCount: 0,
      poleCost: 0,
      pointCount: 0,
      grandTotal: 0,
    });
    setCalcError(null);
    setError(null);
    setFileName(null);

    // Generate the new points
    const centerLat = 33.77728650419152;
    const centerLng = -84.39617097270636;
    const latRange = 0.001;
    const lngRange = 0.001 / Math.cos((centerLat * Math.PI) / 180);

    const newMiniGridNodes: MiniGridNode[] = [];
    const maxAttempts = count * 10;
    let attempts = 0;

    while (newMiniGridNodes.length < count && attempts < maxAttempts) {
      const latOffset = (Math.random() - 0.5) * latRange * 2;
      const lngOffset = (Math.random() - 0.5) * lngRange * 2;

      const lat = parseFloat((centerLat + latOffset).toFixed(8));
      const lng = parseFloat((centerLng + lngOffset).toFixed(8));

      const isDuplicate = newMiniGridNodes.some(
        (point) =>
          Math.abs(point.lat - lat) < 0.0001 &&
          Math.abs(point.lng - lng) < 0.0001
      );

      if (!isDuplicate) {
        const type = newMiniGridNodes.length === 0 ? 'source' : 'terminal';
        const name =
          newMiniGridNodes.length === 0
            ? 'Source 01'
            : `Terminal ${String(newMiniGridNodes.length).padStart(2, '0')}`;

        const index = newMiniGridNodes.length;

        newMiniGridNodes.push({ index, name, lat, lng, type });
      }
      attempts++;
    }

    if (newMiniGridNodes.length < count) {
      throw new Error(`Could not generate ${count} unique markers.`);
    }

    const newOriginalDataPoints = newMiniGridNodes;

    const newState = {
      miniGridNodes: newMiniGridNodes,
      miniGridEdges: [],
      costBreakdown: {
        lowVoltageMeters: 0,
        highVoltageMeters: 0,
        totalMeters: 0,
        lowWireCost: 0,
        highWireCost: 0,
        wireCost: 0,
        poleCount: 0,
        poleCost: 0,
        pointCount: 0,
        grandTotal: 0,
      },
      solverOriginalCost: 0,
    };

    // Now update the UI
    setOriginalMiniGridNodes(newOriginalDataPoints);
    setMiniGridNodes(newMiniGridNodes);
    setMiniGridEdges([]);
    setCostBreakdown(newState.costBreakdown);
    setFileName(null);

    setAllowDragTerminals(true);
    shouldAutoFit.current = true;

    // Save the CORRECT new state
    saveState(newState);
  };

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
      costBreakdown: {
        lowVoltageMeters: 0,
        highVoltageMeters: 0,
        totalMeters: 0,
        lowWireCost: 0,
        highWireCost: 0,
        wireCost: 0,
        poleCount: 0,
        poleCost: 0,
        pointCount: 0,
        grandTotal: 0,
      },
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
    markerDragRef.current = null;
    shouldAutoFit.current = true;
    setPendingPoint(null);
    setIsAddPointDialogOpen(false);
    setNewPointDetails({ name: '', type: 'terminal' });
    setIsDragOver(false);
  };

  const canRestoreBaseline =
    baselineLayout !== null &&
    baselineLayout.solverOriginalCost === solverOriginalCost;

  const handleRestoreBaseline = () => {
    if (!baselineLayout) return;
    const restored = JSON.parse(JSON.stringify(baselineLayout));

    setMiniGridNodes(restored.nodes);
    setMiniGridEdges(restored.edges);
    setCostBreakdown(restored.costBreakdown);
    setSolverOriginalCost(restored.solverOriginalCost);
    markerDragRef.current = null;

    saveState({
      miniGridNodes: restored.nodes,
      miniGridEdges: restored.edges,
      costBreakdown: restored.costBreakdown,
      solverOriginalCost: restored.solverOriginalCost,
    });
  };

  const handleResetMap = () => {
    // Clear map visuals
    markersRef.current.forEach((marker) => {
      marker.map = null;
    });
    markersRef.current = [];

    polylinesRef.current.forEach((line) => {
      line.setMap(null);
    });
    polylinesRef.current = [];

    // Reset state
    setSolverOriginalCost(0);
    clearBaseline();
    setMiniGridNodes(originalMiniGridNodes);
    setMiniGridEdges([]);
    setCostBreakdown({
      lowVoltageMeters: 0,
      highVoltageMeters: 0,
      totalMeters: 0,
      lowWireCost: 0,
      highWireCost: 0,
      wireCost: 0,
      poleCount: 0,
      poleCost: 0,
      pointCount: 0,
      grandTotal: 0,
    });
    setCalcError(null);
    setError(null);
    setFileName(originalFileName);
    setComputingMiniGrid(false);

    shouldAutoFit.current = true;
  };

  const handleReconnectGraph = async () => {
    if (miniGridNodes.length < 2) {
      alert('Need at least 2 points to reconnect the graph.');
      return;
    }

    setComputingMiniGrid(true);
    setCalcError(null);

    const backendUrl = '/api/solver/solve';

    const payload: SolverRequest = {
      solver: 'SimpleMSTSolver',
      params: { steinerize: true },
      nodes: miniGridNodes,
      edges: [],
      voltageLevel: 'low',
      lengthConstraints: {
        low: {
          poleToPoleMaxLength: lowVoltagePoleToPoleMaxLength,
          poleToTerminalMaxLength: lowVoltagePoleToTerminalMaxLength,
          poleToTerminalMinLength: lowVoltagePoleToTerminalMinLength,
        },
        high: {
          poleToPoleMaxLength: highVoltagePoleToPoleLengthConstraint,
          poleToTerminalMaxLength: highVoltagePoleToTerminalMaxLength,
          poleToTerminalMinLength: highVoltagePoleToTerminalMinLength,
        },
      },
      costs: {
        poleCost: poleCost || 0,
        lowVoltageCostPerMeter: lowVoltageCost || 0,
        highVoltageCostPerMeter: highVoltageCost || 0,
      },
      debug: 0,
      usePoles: true,
    };

    try {
      const res = await fetch(backendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || 'Reconnect failed');
      }

      const data = await res.json();

      // Same parsing logic as handleRunSolver
      const newMiniGridNodes = data.nodes || [];
      const newMiniGridEdges = (data.edges || []).map((e: MiniGridEdge) => ({
        start: e.start as MiniGridNode,
        end: e.end as MiniGridNode,
        lengthMeters: e.lengthMeters ?? 0,
        voltage: e.voltage ?? 'low',
      }));

      const newCostBreakdown = {
        solverTerminalCount: costBreakdown.solverTerminalCount,
        lowVoltageMeters: data.totalLowVoltageMeters || 0,
        highVoltageMeters: data.totalHighVoltageMeters || 0,
        totalMeters:
          (data.totalLowVoltageMeters || 0) +
          (data.totalHighVoltageMeters || 0),
        lowWireCost: data.lowWireCostEstimate || 0,
        highWireCost: data.highWireCostEstimate || 0,
        wireCost: data.totalWireCostEstimate || 0,
        poleCount: data.numPolesUsed || 0,
        poleCost: data.poleCostEstimate || 0,
        pointCount: newMiniGridNodes.length,
        grandTotal: data.totalCostEstimate || 0,
      };

      setMiniGridNodes(newMiniGridNodes);
      setMiniGridEdges(newMiniGridEdges);
      setCostBreakdown(newCostBreakdown);
      // Save to history
      saveState({
        miniGridNodes: newMiniGridNodes,
        miniGridEdges: newMiniGridEdges,
        costBreakdown: newCostBreakdown,
        solverOriginalCost: solverOriginalCost,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Reconnect graph failed';
      setCalcError(message);
      console.error('Reconnect error:', err);
      alert(message);
    } finally {
      setComputingMiniGrid(false);
    }
  };

  const handleLocalOptimization = async () => {
    if (miniGridNodes.length < 2) {
      alert('Need at least 2 points to run local optimization.');
      return;
    }

    setComputingMiniGrid(true);
    setCalcError(null);

    const backendUrl = '/api/solver/local_optimization';

    const payload: SolverRequest = {
      solver: 'SimpleMSTSolver',
      params: paramValues,
      nodes: miniGridNodes,
      edges: miniGridEdges,
      voltageLevel: 'low',
      lengthConstraints: {
        low: {
          poleToPoleMaxLength: lowVoltagePoleToPoleMaxLength,
          poleToTerminalMaxLength: lowVoltagePoleToTerminalMaxLength,
          poleToTerminalMinLength: lowVoltagePoleToTerminalMinLength,
        },
        high: {
          poleToPoleMaxLength: highVoltagePoleToPoleLengthConstraint,
          poleToTerminalMaxLength: highVoltagePoleToTerminalMaxLength,
          poleToTerminalMinLength: highVoltagePoleToTerminalMinLength,
        },
      },
      costs: {
        poleCost: poleCost || 0,
        lowVoltageCostPerMeter: lowVoltageCost || 0,
        highVoltageCostPerMeter: highVoltageCost || 0,
      },
      debug: 0,
      usePoles: true,
    };

    try {
      const res = await fetch(backendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || 'Local optimization failed');
      }

      const data = await res.json();

      // Update state with optimized result
      const newMiniGridNodes = data.nodes || [];
      const newMiniGridEdges = (data.edges || []).map((e: any) => ({
        start: e.start as MiniGridNode,
        end: e.end as MiniGridNode,
        lengthMeters: e.lengthMeters ?? 0,
        voltage: e.voltage ?? 'low',
      }));

      const newCostBreakdown = {
        solverTerminalCount: costBreakdown.solverTerminalCount,
        lowVoltageMeters: data.totalLowVoltageMeters || 0,
        highVoltageMeters: data.totalHighVoltageMeters || 0,
        totalMeters:
          (data.totalLowVoltageMeters || 0) +
          (data.totalHighVoltageMeters || 0),
        lowWireCost: data.lowWireCostEstimate || 0,
        highWireCost: data.highWireCostEstimate || 0,
        wireCost: data.totalWireCostEstimate || 0,
        poleCount: data.numPolesUsed || 0,
        poleCost: data.poleCostEstimate || 0,
        pointCount: newMiniGridNodes.length,
        grandTotal: data.totalCostEstimate || 0,
      };

      setMiniGridNodes(newMiniGridNodes);
      setMiniGridEdges(newMiniGridEdges);
      setCostBreakdown(newCostBreakdown);

      // Save to history
      saveState({
        miniGridNodes: newMiniGridNodes,
        miniGridEdges: newMiniGridEdges,
        costBreakdown: newCostBreakdown,
        solverOriginalCost: captureState().solverOriginalCost, // keep original cost for comparison
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Local optimization failed';
      setCalcError(message);
      console.error('Local optimization error:', err);
      alert(message);
    } finally {
      setComputingMiniGrid(false);
    }
  };

  const handleRunSolver = async () => {
    // console.log(
    //   `[handleRunSolver] Sending ${miniGridNodes.length} points to backend`
    // );
    // console.log(
    //   `[handleRunSolver] Using existing poles? ${useExistingPoles && hasPoles ? 'YES' : 'NO'} (${miniGridNodes.filter((p) => p.type === 'pole').length} poles)`
    // );

    if (miniGridNodes.length < 2) {
      alert('Need at least 2 points to run solver.');
      return;
    }

    setComputingMiniGrid(true);
    setSolverOriginalCost(0);
    setMiniGridEdges([]);
    setCostBreakdown({
      lowVoltageMeters: 0,
      highVoltageMeters: 0,
      totalMeters: 0,
      lowWireCost: 0,
      highWireCost: 0,
      wireCost: 0,
      poleCount: 0,
      poleCost: 0,
      pointCount: 0,
      grandTotal: 0,
    }); //  clear previous breakdown
    setCalcError(null);
    setSolverElapsedSeconds(null);
    const solverTimerStart = performance.now();
    setSolverElapsedDisplaySeconds(0);

    const backendUrl = '/api/solver/solve';

    const startTime = performance.now();
    const debug = 0;

    // console.log("nodes", miniGridNodes);
    // console.log("edges", miniGridEdges);

    const payload: SolverRequest = {
      solver: selectedSolverName,
      params: paramValues,
      nodes: useExistingPoles
        ? miniGridNodes
        : miniGridNodes.filter((n) => n.type !== 'pole'),
      edges: [], // or miniGridEdges if you want to send them
      voltageLevel: 'low',
      lengthConstraints: {
        low: {
          poleToPoleMaxLength: lowVoltagePoleToPoleMaxLength,
          poleToTerminalMaxLength: lowVoltagePoleToTerminalMaxLength,
          poleToTerminalMinLength: lowVoltagePoleToTerminalMinLength,
        },
        high: {
          poleToPoleMaxLength: highVoltagePoleToPoleLengthConstraint,
          poleToTerminalMaxLength: highVoltagePoleToTerminalMaxLength,
          poleToTerminalMinLength: highVoltagePoleToTerminalMinLength,
        },
      },
      costs: {
        poleCost: poleCost || 0,
        lowVoltageCostPerMeter: lowVoltageCost || 0,
        highVoltageCostPerMeter: highVoltageCost || 0,
      },
      usePoles: useExistingPoles,
      debug: 0,
    };

    try {
      const intervalId = window.setInterval(() => {
        const elapsed = (performance.now() - solverTimerStart) / 1000;
        setSolverElapsedDisplaySeconds(elapsed);
      }, 100);

      const res = await fetch(backendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || errData.error || 'Solve failed');
      }

      const endTime = performance.now();
      const durationMs = endTime - startTime;
      const durationSec = (durationMs / 1000).toFixed(2);
      const elapsedSeconds = (endTime - solverTimerStart) / 1000;
      setSolverElapsedSeconds(elapsedSeconds);
      setSolverElapsedDisplaySeconds(elapsedSeconds);
      window.clearInterval(intervalId);

      console.log(
        `%c[API Request] Solve took ${durationMs.toFixed(0)} ms (${durationSec} sec)`,
        'background: #1e293b; color: #60a5fa; padding: 4px 8px; border-radius: 4px;'
      );

      const data = await res.json();

      if (debug) {
        console.log('Solver result:', data);
      }

      if (data.error) throw new Error(data.error);

      // Use pre-computed values from backend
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
        usedCosts, // optional – for display/debug
      } = data;

      // ─────────────────────────────────────────────────────────────
      //  BUILD THE NEW STATE SNAPSHOT FIRST (before any setState)
      // ─────────────────────────────────────────────────────────────
      const newMiniGridNodes = data.nodes || [];
      const newMiniGridEdges = (data.edges || []).map((e: MiniGridEdge) => ({
        start: e.start as MiniGridNode,
        end: e.end as MiniGridNode,
        lengthMeters: e.lengthMeters ?? 0,
        voltage: e.voltage ?? 'low',
      }));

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
        pointCount: pointCount,
        grandTotal: totalCostEstimate,
        usedPoleCost: usedCosts?.poleCost,
        usedLowCostPerMeter: usedCosts?.lowVoltageCostPerMeter,
        usedHighCostPerMeter: usedCosts?.highVoltageCostPerMeter,
      };

      // Re-price meters rounded to 1 decimal so the baseline matches the Live Cost formula.
      const baselineCost =
        numPolesUsed * (usedCosts?.poleCost ?? poleCost) +
        (Math.round(totalLowVoltageMeters * 10) / 10) *
          (usedCosts?.lowVoltageCostPerMeter ?? lowVoltageCost) +
        (Math.round(totalHighVoltageMeters * 10) / 10) *
          (usedCosts?.highVoltageCostPerMeter ?? highVoltageCost);
      newCostBreakdown.grandTotal = baselineCost;

      // Now update React state
      setMiniGridNodes(newMiniGridNodes);
      setMiniGridEdges(newMiniGridEdges);
      setCostBreakdown(newCostBreakdown);
      setSolverOriginalCost(baselineCost);
      setSolverSnapshot({
        total: baselineCost,
        poleCount: numPolesUsed,
        lowMeters: Math.round(totalLowVoltageMeters * 10) / 10,
        highMeters: Math.round(totalHighVoltageMeters * 10) / 10,
        terminalCount: newCostBreakdown.solverTerminalCount,
        poleUnit: usedCosts?.poleCost ?? poleCost,
        lowUnit: usedCosts?.lowVoltageCostPerMeter ?? lowVoltageCost,
        highUnit: usedCosts?.highVoltageCostPerMeter ?? highVoltageCost,
      });

      captureBaseline({
        nodes: newMiniGridNodes,
        edges: newMiniGridEdges,
        costBreakdown: newCostBreakdown,
        solverOriginalCost: baselineCost,
      });

      // Save the CORRECT solved state to history
      saveState({
        miniGridNodes: newMiniGridNodes,
        miniGridEdges: newMiniGridEdges,
        costBreakdown: newCostBreakdown,
        solverOriginalCost: baselineCost,
      });

      shouldAutoFit.current = true;

      requestAnimationFrame(() =>
        document
          .getElementById('cost-summary')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      );
    } catch (err: unknown) {
      setSolverElapsedSeconds((performance.now() - solverTimerStart) / 1000);
      const message =
        err instanceof Error ? err.message : 'Failed to run solver';
      setCalcError(message);
      console.error('Solver error:', err);
    } finally {
      setComputingMiniGrid(false);
    }
    setAllowDragTerminals(false);
  };

  const generateRandomCosts = () => {
    // Generate realistic cost ranges for mini-grid components
    const poleCost = Math.round((100 + Math.random() * 200) * 100) / 100; // $100-300
    const lowVoltageCost = Math.round((1.5 + Math.random() * 3) * 100) / 100; // $1.50-4.50/m
    const highVoltageCost = Math.round((3 + Math.random() * 4) * 100) / 100; // $3-7/m

    setPoleCost(poleCost);
    setLowVoltageCost(lowVoltageCost);
    setHighVoltageCost(highVoltageCost);
  };

  const downloadExcel = async () => {
    const { buildWorkbook } =
      await import('@/components/minigrid-tool/export-summary/buildWorkbook');
    const wb = await buildWorkbook({
      nodes: miniGridNodes,
      edges: miniGridEdges,
      solverName: selectedSolverName,
      limits: validationLimits,
      poleCost,
      lowVoltageCost,
      highVoltageCost,
      baseline:
        solverSnapshot &&
        Math.abs(solverSnapshot.total - solverOriginalCost) < 0.01
          ? solverSnapshot
          : null,
      generatedAt: new Date(),
    });
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `minigrid_${new Date().toISOString().slice(0, 10)}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadKml = () => {
    const escapeXml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

    const formatCost = (v: number) =>
      v.toLocaleString(undefined, {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      });

    const kmlStyles = `
    <Style id="source">
      <IconStyle><color>ff00cc00</color><scale>1.5</scale></IconStyle>
      <LabelStyle><color>ff00ff00</color><scale>1.1</scale></LabelStyle>
    </Style>
    <Style id="terminal">
      <IconStyle><color>ff3366ff</color><scale>1.3</scale></IconStyle>
      <LabelStyle><scale>1.0</scale></LabelStyle>
    </Style>
    <Style id="pole">
      <IconStyle><color>ffffff66</color><scale>1.1</scale></IconStyle>
      <LabelStyle><color>ffffffff</color><scale>0.85</scale></LabelStyle>
    </Style>
    <Style id="lowVoltage">
      <LineStyle><color>aa3b82f6</color><width>5</width></LineStyle>
    </Style>
    <Style id="highVoltage">
      <LineStyle><color>aa8b5cf6</color><width>7</width></LineStyle>
    </Style>
    <Style id="summary">
      <BalloonStyle>
        <text><![CDATA[<h3>$[name]</h3><p>$[description]</p>]]></text>
      </BalloonStyle>
    </Style>
  `;

    // Nodes
    let nodesKml = '';
    miniGridNodes.forEach((node) => {
      const styleId =
        node.type === 'source'
          ? 'source'
          : node.type === 'terminal'
            ? 'terminal'
            : 'pole';
      const displayName =
        node.type === 'pole'
          ? `Pole ${String(node.index).padStart(3, '0')}`
          : escapeXml(node.name);

      nodesKml += `
      <Placemark>
        <name>${displayName}</name>
        <styleUrl>#${styleId}</styleUrl>
        <description><![CDATA[
          <b>${escapeXml(node.name)}</b><br/>
          Type: ${node.type}<br/>
          Index: ${node.index}<br/>
          Lat,Lng: ${node.lat.toFixed(7)}, ${node.lng.toFixed(7)}
        ]]></description>
        <Point>
          <coordinates>${node.lng.toFixed(8)},${node.lat.toFixed(8)},0</coordinates>
        </Point>
      </Placemark>`;
    });

    // Edges
    let linesKml = '';
    miniGridEdges.forEach((edge, i) => {
      const styleId = edge.voltage === 'high' ? 'highVoltage' : 'lowVoltage';
      const lengthM = Math.round(edge.lengthMeters);
      const costPerM =
        edge.voltage === 'high' ? highVoltageCost : lowVoltageCost;
      const edgeCost = Math.round(lengthM * costPerM);

      linesKml += `
      <Placemark>
        <name>Line ${i + 1} (${edge.voltage})</name>
        <styleUrl>#${styleId}</styleUrl>
        <description><![CDATA[
          <b>Segment ${i + 1}</b><br/>
          Voltage: ${edge.voltage}<br/>
          Length: ${lengthM.toLocaleString()} m<br/>
          Est. cost: ${formatCost(edgeCost)}
        ]]></description>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>
            ${edge.start.lng.toFixed(8)},${edge.start.lat.toFixed(8)},0
            ${edge.end.lng.toFixed(8)},${edge.end.lat.toFixed(8)},0
          </coordinates>
        </LineString>
      </Placemark>`;
    });

    // Summary
    const summaryDescription = costBreakdown
      ? `
    <b>Grand Total:</b> ${formatCost(costBreakdown.grandTotal)}<br/>
    <b>Wire:</b> ${formatCost(costBreakdown.wireCost)}<br/>
      • Low: ${formatMeters(costBreakdown.lowVoltageMeters)} m → ${formatCost(costBreakdown.lowWireCost)}<br/>
      • High: ${formatMeters(costBreakdown.highVoltageMeters)} m → ${formatCost(costBreakdown.highWireCost)}<br/>
    <b>Poles:</b> ${costBreakdown.poleCount} × ${formatCost(costBreakdown.usedPoleCost ?? poleCost)}<br/>
    <br/>Nodes: ${miniGridNodes.length} • Segments: ${miniGridEdges.length}
  `
      : 'No cost data available';

    let summaryLat = 0;
    let summaryLng = 0;

    // Find the source node
    const sourceNode = miniGridNodes.find((node) => node.type === 'source');
    if (sourceNode) {
      summaryLat = sourceNode.lat;
      summaryLng = sourceNode.lng;
    } else {
      // Fallback: use the first node if no explicit source (rare)
      if (miniGridNodes.length > 0) {
        summaryLat = miniGridNodes[0].lat;
        summaryLng = miniGridNodes[0].lng;
      }
      console.warn(
        'No source node found — using first node for summary position'
      );
    }

    const offsetMeters = 3; // ~15 meters north-east
    const offsetLat = summaryLat + offsetMeters / 111111; // rough 1° lat ≈ 111 km
    const offsetLng =
      summaryLng +
      offsetMeters / (111111 * Math.cos((summaryLat * Math.PI) / 180));

    const summaryPlacemark = `
    <Placemark>
      <name>Mini-Grid Cost Summary</name>
      <styleUrl>#summary</styleUrl>
      <description><![CDATA[${summaryDescription}]]></description>
      <Point>
        <coordinates>${offsetLng.toFixed(8)},${offsetLat.toFixed(8)},0</coordinates>
      </Point>
    </Placemark>
  `;

    // Assemble final KML
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Mini-Grid • ${miniGridEdges.length > 0 ? 'Solved' : ''}</name>
    <open>1</open>

    ${kmlStyles}

    <Folder>
      <name>Nodes and Poles</name>
      <open>1</open>
      ${nodesKml}
    </Folder>

    <Folder>
      <name>Power Lines</name>
      <open>1</open>
      ${linesKml}
    </Folder>

    <Folder>
      <name>Summary</name>
      ${summaryPlacemark}
    </Folder>

  </Document>
</kml>`;

    // Download
    const blob = new Blob([kml], {
      type: 'application/vnd.google-earth.kml+xml',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `minigrid_${new Date().toISOString().slice(0, 10)}.kml`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const loadSavedRun = (run: MiniGridRun) => {
    const savedCostBreakdown = {
      ...run.costBreakdown,
      solverTerminalCount:
        run.costBreakdown.solverTerminalCount ??
        run.miniGridNodes.filter((n) => n.type === 'terminal').length,
    };
    // console.log('Loading saved mini-grid:', run.id, run.name || '(no name)');

    // Log what we actually received (for debugging)
    // console.log('Saved solver:', {
    //   poleCost: run.poleCost,
    //   lowVoltageCost: run.lowVoltageCost,
    //   highVoltageCost: run.highVoltageCost,
    // });

    // Reset and load core data
    setMiniGridNodes(run.miniGridNodes || []);
    setMiniGridEdges(
      (run.miniGridEdges || []).map((e: MiniGridEdge) => ({
        start: e.start, // already a full node after type change
        end: e.end,
        lengthMeters: Number(e.lengthMeters) || 0,
        voltage: e.voltage || 'low',
      }))
    );

    setPoleCost(Number(run.poleCost) || 100);
    setLowVoltageCost(Number(run.lowVoltageCost) || 10);
    setHighVoltageCost(Number(run.highVoltageCost) || 20);

    // Load cost breakdown if it exists
    setCostBreakdown(savedCostBreakdown);

    setSolverOriginalCost(run.costBreakdown?.grandTotal || 0);

    // Restore file name / metadata
    setFileName(run.fileName || null);

    shouldAutoFit.current = true;

    const newState = {
      miniGridNodes: run.miniGridNodes || [],
      miniGridEdges: run.miniGridEdges || [],
      costBreakdown: savedCostBreakdown,
      solverOriginalCost: run.costBreakdown?.grandTotal || 0,
    };

    captureBaseline({
      nodes: newState.miniGridNodes,
      edges: newState.miniGridEdges,
      costBreakdown: newState.costBreakdown,
      solverOriginalCost: newState.solverOriginalCost,
    });

    // 1. Update React State
    setMiniGridNodes(newState.miniGridNodes);
    setMiniGridEdges(newState.miniGridEdges);
    setCostBreakdown(newState.costBreakdown);
    setSolverOriginalCost(run.costBreakdown?.grandTotal || 0);

    // 2. IMPORTANT: If your useMiniGridHistory hook has a 'reset' or 'clear' method,
    // use it here. Otherwise, pushing a new state via saveState()
    // will ALWAYS clear the Redo stack by design.
    saveState(newState);

    alert(`Loaded: ${run.name || 'Mini-grid run'}`);
  };

  const handleDeleteRun = async (runId: string, runName?: string) => {
    if (
      !confirm(
        `Are you sure you want to delete "${runName || 'this mini-grid'}"?`
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/minigrids/${runId}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to delete');
      }

      // Remove from local state (optimistic update)
      setSavedRuns((prev) => prev.filter((r) => r.id !== runId));

      alert('Mini-grid deleted successfully');
    } catch (err) {
      console.error('Delete error:', err);
      alert(
        'Failed to delete mini-grid: ' +
          (err instanceof Error ? err.message : 'Unknown error')
      );
    }
  };

  const handleSaveToDatabase = async () => {
    if (!session?.user?.id) {
      alert('Please sign in to save your mini-grid.');
      return;
    }

    if (miniGridNodes.length === 0) {
      alert('No solver results to save yet.');
      return;
    }

    // Quick client-side check (optimistic)
    if (savedRuns.length >= 10) {
      alert(
        'You have reached the maximum of 10 saved mini-grids.\n\n' +
          'Please delete one of your existing runs before saving a new one.'
      );
      return;
    }

    const name =
      prompt('Name for this mini-grid run (optional):') ||
      `MiniGrid ${new Date().toLocaleDateString()}`;

    const payload = {
      name,
      fileName: fileName || null,
      miniGridNodes,
      miniGridEdges,
      costBreakdown,
      poleCost,
      lowVoltageCost,
      highVoltageCost,
    };

    try {
      const res = await fetch('/api/minigrids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to save mini-grid');
      }

      alert('Mini-grid saved successfully!');

      // ────────────────────────────────────────────────
      // Automatically refresh the saved runs list
      // ────────────────────────────────────────────────
      const refreshRes = await fetch('/api/minigrids');
      if (refreshRes.ok) {
        const updatedRuns = await refreshRes.json();
        setSavedRuns(updatedRuns);
        // console.log('Saved runs refreshed:', updatedRuns.length, 'items');
      } else {
        console.warn(
          'Could not refresh saved runs after save',
          refreshRes.status
        );
      }
    } catch (err) {
      console.error('Save error:', err);
      alert(
        'Failed to save mini-grid: ' +
          (err instanceof Error ? err.message : 'Unknown error')
      );
    }
  };

  // For space, I'll note: Paste all remaining functions from your original file here
  // (handleDragOver, handleDrop, handleResetMap, generateRandomCosts, etc.)

  const headerLiveTotal = computeLiveTotal({
    poleCount: miniGridNodes.filter((n) => n.type === 'pole').length,
    lowMeters: costBreakdown.lowVoltageMeters,
    highMeters: costBreakdown.highVoltageMeters,
    poleCost,
    lowVoltageCost,
    highVoltageCost,
  });

  // ==================== RENDER ====================
  return (
    <div className='fixed inset-0 z-50 overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-white'>
      {/* 1. Sidebar Toggle Button (Hamburger) */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className='fixed top-4 left-4 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-2xl transition-all hover:scale-110 hover:bg-emerald-500 active:scale-95'
        aria-label='Toggle Sidebar'
      >
        {sidebarOpen ? (
          // Close (X) icon
          <svg
            className='h-6 w-6'
            fill='none'
            stroke='currentColor'
            viewBox='0 0 24 24'
            strokeWidth={2.5}
          >
            <path strokeLinecap='round' strokeLinejoin='round' d='M6 18L18 6' />
          </svg>
        ) : (
          // Hamburger icon
          <svg
            className='h-6 w-6'
            fill='none'
            stroke='currentColor'
            viewBox='0 0 24 24'
            strokeWidth={2.5}
          >
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              d='M4 6h16M4 12h16M4 18h16'
            />
          </svg>
        )}
      </button>

      <HelpDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        onStartTour={startTour}
        onLoadExample={() => {
          setSidebarOpen(true);
          processFile(
            new File([EXAMPLE_CSV], EXAMPLE_FILE_NAME, { type: 'text/csv' })
          );
        }}
      />

      {/* MAIN CONTAINER - Full Screen Map */}
      <div className='relative h-full overflow-hidden pt-16'>
        {/* FULL-BLEED MAP - Now fills the entire screen */}
        <div
          ref={mapRef}
          className='absolute inset-y-0 right-0 bg-zinc-50 transition-[left] duration-300 dark:bg-zinc-950'
          style={{ left: sidebarOpen ? `${sidebarWidth}px` : 0 }}
        />

        {/* Sidebar Drawer - Extended to Top with Sign In Button */}
        <div
          className={`md:w-autoborder-r fixed top-0 left-0 z-40 h-full w-full max-w-[100vw] border-zinc-200 bg-white text-zinc-900 shadow-2xl transition-transform duration-300 ease-in-out md:max-w-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-white ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          style={{ width: `${sidebarWidth}px` }}
        >
          {/* Resize Handle */}
          <div
            className='absolute top-0 right-0 bottom-0 z-50 w-1.5 cursor-col-resize bg-zinc-300 transition-colors hover:bg-purple-500 active:bg-purple-600 dark:bg-zinc-700'
            onMouseDown={handleMouseDown}
          />

          {/* Header Bar - Contains Hamburger (outside) + Sign In Button */}
          <div className='flex h-20 items-center justify-between border-b border-zinc-200 bg-white px-6 dark:border-zinc-700 dark:bg-zinc-950'>
            <div className='flex items-center gap-4 pl-12 text-xs'>
              <div>
                <p className='text-[10px] font-semibold tracking-wide text-purple-600 uppercase dark:text-purple-400'>
                  Solver
                </p>
                <p className='text-sm font-bold'>
                  $
                  {solverOriginalCost.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </p>
              </div>
              <div>
                <p className='text-[10px] font-semibold tracking-wide text-emerald-600 uppercase dark:text-emerald-400'>
                  Yours
                </p>
                <p className='text-sm font-bold'>
                  $
                  {headerLiveTotal.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </p>
              </div>
              <div>
                <p className='text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400'>
                  Δ
                </p>
                <p
                  className={`text-sm font-bold ${
                    headerLiveTotal - solverOriginalCost <= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {headerLiveTotal - solverOriginalCost > 0 ? '+' : '-'}$
                  {Math.abs(
                    headerLiveTotal - solverOriginalCost
                  ).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </p>
              </div>
            </div>

            {/* User Menu */}
            <div
              data-tour='account'
              className='flex flex-shrink-0 items-center gap-2'
            >
              <HelpButton onClick={() => setHelpOpen(true)} />
              <SidebarUserMenu />
            </div>
          </div>

          {/* Scrollable Content */}
          <div className='h-[calc(100%-4rem)] overflow-y-auto p-6'>
            <div className='space-y-12'>
              {shouldShowMapsKeyLoginPrompt && (
                <div className='rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm dark:border-emerald-900/70 dark:bg-emerald-950/40'>
                  <p className='text-zinc-800 dark:text-zinc-100'>
                    Sign in to set your own Google Maps API key. The map still
                    works without one, but it will show a &ldquo;For development
                    purposes only&rdquo; watermark.
                  </p>
                  <button
                    type='button'
                    onClick={() => signIn()}
                    className='mt-3 inline-flex rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700'
                  >
                    Sign In
                  </button>
                </div>
              )}
              <div className='space-y-6'>
                {/* 1. Define Marker Section */}
                <div data-tour='define-markers'>
                  <DefineMarkersSection
                    map={map}
                    // TestDataGenerator
                    selectedCount={selectedCount}
                    onCountChange={setSelectedCount}
                    onGenerate={handleGenerateTestData}
                    loading={loading}
                    error={error}
                    // FileUploadArea
                    isDragOver={isDragOver}
                    fileName={fileName}
                    dataPointsLength={miniGridNodes.length}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragOver(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      setIsDragOver(false);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragOver(false);
                      const files = e.dataTransfer.files;
                      if (files.length === 0) return;
                      const file = files[0];
                      const name = file.name.toLowerCase();
                      if (
                        file.type === 'text/csv' ||
                        name.endsWith('.csv') ||
                        name.endsWith('.kml') ||
                        file.type === 'application/vnd.google-earth.kml+xml'
                      ) {
                        processFile(file);
                      } else {
                        setError('Please drop a CSV or KML file.');
                      }
                    }}
                    onFileSelect={handleFileUpload}
                    // MapSearchBar
                    onPlaceSelected={(lat, lng, name) => {
                      setPendingPoint({ lat, lng });
                      setNewPointDetails({
                        name: name,
                        type: 'terminal' as const,
                      });
                      setIsAddPointDialogOpen(true);
                    }}
                  />
                </div>

                <hr className='border-zinc-200 dark:border-zinc-700' />
                {/* 2. Costs Section */}
                <div data-tour='costs'>
                  <CostsSection
                    lowVoltagePoleToPoleMaxLength={
                      lowVoltagePoleToPoleMaxLength
                    }
                    lowVoltagePoleToTerminalMaxLength={
                      lowVoltagePoleToTerminalMaxLength
                    }
                    lowVoltagePoleToTerminalMinLength={
                      lowVoltagePoleToTerminalMinLength
                    }
                    highVoltagePoleToPoleLengthConstraint={
                      highVoltagePoleToPoleLengthConstraint
                    }
                    highVoltagePoleToTerminalMaxLength={
                      highVoltagePoleToTerminalMaxLength
                    }
                    highVoltagePoleToTerminalMinLength={
                      highVoltagePoleToTerminalMinLength
                    }
                    onLowVoltagePoleToPoleChange={
                      setLowVoltagePoleToPoleLengthConstraint
                    }
                    onLowVoltagePoleToTerminalChange={
                      setLowVoltagePoleToTerminalLengthConstraint
                    }
                    onLowVoltagePoleToTerminalMinimumChange={
                      setLowVoltagePoleToTerminalMinimumLength
                    }
                    onHighVoltagePoleToPoleChange={
                      setHighVoltagePoleToPoleLengthConstraint
                    }
                    onHighVoltagePoleToTerminalChange={
                      setHighVoltagePoleToTerminalLengthConstraint
                    }
                    onHighVoltagePoleToTerminalMinimumChange={
                      setHighVoltagePoleToTerminalMinimumLength
                    }
                  />
                </div>

                <hr className='border-zinc-200 dark:border-zinc-700' />
                {/* 3. Solver Section */}
                <div data-tour='solver'>
                  <SolverSection
                    solvers={solvers}
                    selectedSolverName={selectedSolverName}
                    onSolverChange={setSelectedSolverName}
                    paramValues={paramValues}
                    onParamChange={updateParam}
                    useExistingPoles={useExistingPoles}
                    onUseExistingPolesChange={setUseExistingPoles}
                    poleCount={
                      miniGridNodes.filter((n) => n.type === 'pole').length
                    }
                    onRunSolver={handleRunSolver}
                    computing={computingMiniGrid}
                    calcError={calcError}
                    miniGridNodes={miniGridNodes}
                    solverElapsedSeconds={
                      computingMiniGrid
                        ? solverElapsedDisplaySeconds
                        : solverElapsedSeconds
                    }
                  />
                </div>
                <hr className='border-zinc-200 dark:border-zinc-700' />
                {/* 3. Export & Summary Section */}
                <div className='space-y-6'>
                  <div data-tour='export'>
                    <ExportAndSummarySection
                      solverSnapshot={solverSnapshot}
                      // ExportSummary props
                      costBreakdown={costBreakdown}
                      solverElapsedSeconds={solverElapsedSeconds}
                      solverOriginalCost={solverOriginalCost}
                      poleCost={poleCost}
                      lowVoltageCost={lowVoltageCost}
                      highVoltageCost={highVoltageCost}
                      onPoleCostChange={setPoleCost}
                      onLowVoltageCostChange={setLowVoltageCost}
                      onHighVoltageCostChange={setHighVoltageCost}
                      onRandomCosts={generateRandomCosts}
                      miniGridNodes={miniGridNodes}
                      allowDragTerminals={allowDragTerminals}
                      insertPolesOnDrag={insertPolesOnDrag}
                      onInsertPolesOnDragChange={setInsertPolesOnDrag}
                      onAllowDragTerminalsChange={setAllowDragTerminals}
                      showEdgeLengths={showEdgeLengths}
                      onShowEdgeLengthsChange={setShowEdgeLengths}
                      showMarkerLabels={showMarkerLabels}
                      onShowMarkerLabelsChange={setShowMarkerLabels}
                      onDownloadKml={downloadKml}
                      onDownloadExcel={downloadExcel}
                      computingMiniGrid={computingMiniGrid}
                      networkCheck={
                        <div data-tour='network-check'>
                          <NetworkValidationSection
                            nodes={miniGridNodes}
                            edges={miniGridEdges}
                            limits={validationLimits}
                            onFocusNodes={focusNodes}
                          />
                        </div>
                      }
                    />
                  </div>

                  <hr className='border-zinc-200 dark:border-zinc-700' />
                  {/* 4. Saved Mini-grids Section */}
                  <div data-tour='saved'>
                    <SavedGridsSection
                      savedRuns={savedRuns}
                      loadingSaved={loadingSaved}
                      onLoadRun={loadSavedRun}
                      onDeleteRun={handleDeleteRun}
                      onSave={handleSaveToDatabase}
                      isAuthenticated={!!session?.user}
                      saving={computingMiniGrid}
                    />
                  </div>
                </div>
              </div>
            </div>
            <br />
            <hr className='border-zinc-200 dark:border-zinc-700' />
            <br />
            <p className='text-center text-xs text-zinc-500 dark:text-zinc-400'>
              <a
                href={
                  'https://docs.google.com/document/d/1pUWcXN9O8WqFoxtYhJPWGU3ujsP9fYLeI0qmc3sjQdc/edit?usp=sharing'
                }
                target='_blank'
              >
                User Manual |
              </a>
              <a href={'https://forms.gle/8raMH5mGBkNRZuUb7'} target='_blank'>
                {' '}
                Give Feedback |
              </a>
              <a
                href={
                  'https://github.com/c4g-renewvia/mini-grid-optimization-tool'
                }
                target='_blank'
              >
                {' '}
                Contribute to the Project{' '}
              </a>
            </p>
          </div>
        </div>

        {/* Floating Action Buttons - Map Controls */}
        <MapControls
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={() => {
            const s = undo();
            if (s) {
              applyHistoryState(s);
            }
          }}
          onRedo={() => {
            const s = redo();
            if (s) {
              applyHistoryState(s);
            }
          }}
          onLocalOptimize={handleLocalOptimization}
          onReconnectGraph={handleReconnectGraph}
          onRestoreBaseline={handleRestoreBaseline}
          canRestoreBaseline={canRestoreBaseline}
          onReset={handleResetMap}
          onClear={handleClearMap}
          canClear={canClear && !loading}
          hasData={miniGridNodes.length > 0}
          isOptimizing={computingMiniGrid}
        />

        {/* FOOTER - Minimal */}
        <footer className='border-t border-zinc-200 bg-white py-4 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400'>
          © 2026 • CS 6150 Computing For Good • Mini-Grid Solver Tool
        </footer>

        {mapsApiKey && (
          <Script
            key={mapsApiKey}
            src={`https://maps.googleapis.com/maps/api/js?key=${mapsApiKey}&libraries=marker,places&v=weekly&loading=async&callback=__initMiniGridMap`}
            strategy='afterInteractive'
          />
        )}
      </div>
      {/* Dialog for adding a point via map click */}
      <AddPointDialog
        isOpen={isAddPointDialogOpen}
        onOpenChange={setIsAddPointDialogOpen}
        newPointDetails={newPointDetails}
        onNewPointDetailsChange={setNewPointDetails}
        onConfirm={handleConfirmNewPoint}
      />
    </div>
  );
}
