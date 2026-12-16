'use client';

import { useRef, useState } from 'react';
import Script from 'next/script';
import { useDialogs } from '@/components/layout/dialogs-provider';
import { useSession } from 'next-auth/react';

import { useAddPoint } from '@/hooks/useAddPoint';
import { useBaselineLayout } from '@/hooks/useBaselineLayout';
import { useEdgeLayer } from '@/hooks/useEdgeLayer';
import { useExport } from '@/hooks/useExport';
import { useFileImport } from '@/hooks/useFileImport';
import { useGoogleMap } from '@/hooks/useGoogleMap';
import { useGraphEdits, type LiveMiniGridState } from '@/hooks/useGraphEdits';
import { useLatestRef } from '@/hooks/useLatestRef';
import { useLengthLimits } from '@/hooks/useLengthLimits';
import { useMapDisplayOptions } from '@/hooks/useMapDisplayOptions';
import { useMapsApiKey } from '@/hooks/useMapsApiKey';
import { useMarkerLayer } from '@/hooks/useMarkerLayer';
import { useMiniGridGraph } from '@/hooks/useMiniGridGraph';
import { useMiniGridHistory } from '@/hooks/useMiniGridHistory';
import { useResizableSidebar } from '@/hooks/useResizableSidebar';
import { useSavedRuns } from '@/hooks/useSavedRuns';
import { useSolverActions } from '@/hooks/useSolverActions';
import { useSolverCatalog } from '@/hooks/useSolverCatalog';
import { useUndoRedoShortcuts } from '@/hooks/useUndoRedoShortcuts';
import { useUnitCosts } from '@/hooks/useUnitCosts';
import { useWorkspaceActions } from '@/hooks/useWorkspaceActions';
import { createEmptyCostBreakdown } from '@/lib/minigrid/costBreakdown';
import { EXAMPLE_CSV, EXAMPLE_FILE_NAME } from '@/lib/minigrid/exampleData';

import CostsSection from '@/components/minigrid-tool/costs-solver/CostsSection';
import SolverSection from '@/components/minigrid-tool/costs-solver/SolverSection';
import AddPointDialog from '@/components/minigrid-tool/define-markers/AddPointDialog';
import DefineMarkersSection from '@/components/minigrid-tool/define-markers/DefineMarkersSection';
import { computeLiveTotal } from '@/components/minigrid-tool/export-summary/costs';
import ExportAndSummarySection from '@/components/minigrid-tool/export-summary/ExportAndSummarySection';
import MapControls from '@/components/minigrid-tool/MapControls';
import NetworkValidationSection from '@/components/minigrid-tool/network-validation/NetworkValidationSection';
import HelpDialog from '@/components/minigrid-tool/onboarding/HelpDialog';
import { useOnboardingTour } from '@/components/minigrid-tool/onboarding/useOnboardingTour';
import SavedGridsSection from '@/components/minigrid-tool/SavedGridsSection';
import MapsKeyLoginPrompt from '@/components/minigrid-tool/sidebar/MapsKeyLoginPrompt';
import SidebarDrawer from '@/components/minigrid-tool/sidebar/SidebarDrawer';
import SidebarHeader from '@/components/minigrid-tool/sidebar/SidebarHeader';
import SidebarLinks from '@/components/minigrid-tool/sidebar/SidebarLinks';
import SidebarToggleButton from '@/components/minigrid-tool/sidebar/SidebarToggleButton';

const Divider = () => <hr className='border-zinc-200 dark:border-zinc-700' />;

/** Client-side orchestrator: wires the state hooks to the map and sidebar sections. */
export default function MiniGridTool() {
  const { data: session } = useSession();
  const { mapsApiKey, shouldShowLoginPrompt } = useMapsApiKey();
  const { sidebarOpen, setSidebarOpen, sidebarWidth, startResize } =
    useResizableSidebar();

  const sidebarScrollRef = useRef<HTMLDivElement>(null);
  const { confirm } = useDialogs();

  const graph = useMiniGridGraph();
  const unitCosts = useUnitCosts();
  const limits = useLengthLimits();
  const display = useMapDisplayOptions();
  const catalog = useSolverCatalog();
  const baseline = useBaselineLayout();
  const savedRuns = useSavedRuns();
  const { mapRef, map, shouldAutoFit } = useGoogleMap();

  const [selectedCount, setSelectedCount] = useState(10);
  const [useExistingPoles, setUseExistingPoles] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const { saveState, undo, redo, canUndo, canRedo } = useMiniGridHistory({
    miniGridNodes: [],
    miniGridEdges: [],
    costBreakdown: createEmptyCostBreakdown(),
    solverOriginalCost: 0,
  });

  const {
    miniGridNodes,
    miniGridEdges,
    costBreakdown,
    solverOriginalCost,
    solverSnapshot,
    fileName,
    error,
    calcError,
    loading,
    computingMiniGrid,
    solverElapsedSeconds,
    solverElapsedDisplaySeconds,
  } = graph;
  const { poleCost, lowVoltageCost, highVoltageCost } = unitCosts;

  // Read by long-lived map listeners that would otherwise see stale state
  const live = useLatestRef<LiveMiniGridState>({
    miniGridNodes,
    miniGridEdges,
    costBreakdown,
    solverOriginalCost,
    poleCost,
    lowVoltageCost,
    highVoltageCost,
    lengthConstraints: limits.lengthConstraints,
    allowDragTerminals: display.allowDragTerminals,
    insertPolesOnDrag: display.insertPolesOnDrag,
    showMarkerLabels: display.showMarkerLabels,
    saveState,
  });

  const { removePointByName, deleteEdge } = useGraphEdits({ graph, live });
  const { polylinesRef } = useEdgeLayer({
    map,
    edges: miniGridEdges,
    showEdgeLengths: display.showEdgeLengths,
    onEdgeClick: deleteEdge,
  });
  const { resetDrag } = useMarkerLayer({
    map,
    graph,
    live,
    polylinesRef,
    shouldAutoFit,
    showMarkerLabels: display.showMarkerLabels,
    removePointByName,
  });

  const addPoint = useAddPoint({ map, graph, poleCost, saveState });

  const fileImport = useFileImport({
    graph,
    shouldAutoFit,
    selectedCount,
    setAllowDragTerminals: display.setAllowDragTerminals,
    setPoleCost: unitCosts.setPoleCost,
    setLowVoltageCost: unitCosts.setLowVoltageCost,
    setHighVoltageCost: unitCosts.setHighVoltageCost,
    captureBaseline: baseline.captureBaseline,
    saveState,
  });

  const loadExample = () => {
    setSidebarOpen(true);
    fileImport.processFile(
      new File([EXAMPLE_CSV], EXAMPLE_FILE_NAME, { type: 'text/csv' })
    );
    sidebarScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const { startTour } = useOnboardingTour(
    () => setSidebarOpen(true),
    async () => {
      sidebarScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      const load = await confirm({
        title: 'Load example data?',
        description:
          'Want to try the tool with a sample mini-grid? You can also load it later from the ? help menu.',
        confirmText: 'Load example',
        cancelText: 'No thanks',
      });
      if (load) loadExample();
    }
  );

  const solverActions = useSolverActions({
    graph,
    shouldAutoFit,
    selectedSolverName: catalog.selectedSolverName,
    paramValues: catalog.paramValues,
    useExistingPoles,
    lengthConstraints: limits.lengthConstraints,
    poleCost,
    lowVoltageCost,
    highVoltageCost,
    setAllowDragTerminals: display.setAllowDragTerminals,
    captureBaseline: baseline.captureBaseline,
    saveState,
  });

  const workspace = useWorkspaceActions({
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
    resetMarkerDrag: resetDrag,
    onCleared: () => {
      addPoint.resetAddPoint();
      setIsDragOver(false);
    },
  });

  const { downloadKml, downloadExcel } = useExport({
    graph,
    solverName: catalog.selectedSolverName,
    limits: limits.validationLimits,
    poleCost,
    lowVoltageCost,
    highVoltageCost,
  });

  const handleUndo = () => {
    const state = undo();
    if (state) workspace.applyHistoryState(state);
  };
  const handleRedo = () => {
    const state = redo();
    if (state) workspace.applyHistoryState(state);
  };
  useUndoRedoShortcuts({
    canUndo,
    canRedo,
    onUndo: handleUndo,
    onRedo: handleRedo,
  });

  const handleSaveToDatabase = () =>
    savedRuns.saveRun(miniGridNodes.length > 0, (name) => ({
      name,
      fileName: fileName || null,
      miniGridNodes,
      miniGridEdges,
      costBreakdown,
      poleCost,
      lowVoltageCost,
      highVoltageCost,
      lengthConstraints: limits.lengthConstraints,
    }));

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

  const headerLiveTotal = computeLiveTotal({
    poleCount: miniGridNodes.filter((n) => n.type === 'pole').length,
    lowMeters: costBreakdown.lowVoltageMeters,
    highMeters: costBreakdown.highVoltageMeters,
    poleCost,
    lowVoltageCost,
    highVoltageCost,
  });

  return (
    <div className='fixed inset-0 z-50 overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-white'>
      <SidebarToggleButton
        open={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <HelpDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        onStartTour={startTour}
        onLoadExample={loadExample}
      />

      <div className='relative h-full overflow-hidden pt-16'>
        <div
          ref={mapRef}
          className='absolute inset-y-0 right-0 bg-zinc-50 transition-[left] duration-300 dark:bg-zinc-950'
          style={{ left: sidebarOpen ? `${sidebarWidth}px` : 0 }}
        />

        <SidebarDrawer
          open={sidebarOpen}
          width={sidebarWidth}
          onResizeStart={startResize}
          scrollRef={sidebarScrollRef}
          header={
            <SidebarHeader
              solverCost={solverOriginalCost}
              liveCost={headerLiveTotal}
              onOpenHelp={() => setHelpOpen(true)}
            />
          }
          footer={<SidebarLinks />}
        >
          {shouldShowLoginPrompt && <MapsKeyLoginPrompt />}
          <div className='space-y-6'>
            <div data-tour='define-markers'>
              <DefineMarkersSection
                map={map}
                selectedCount={selectedCount}
                onCountChange={setSelectedCount}
                onGenerate={fileImport.handleGenerateTestData}
                loading={loading}
                error={error}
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
                  const file = e.dataTransfer.files[0];
                  if (file) fileImport.handleDroppedFile(file);
                }}
                onFileSelect={fileImport.handleFileUpload}
                onPlaceSelected={(lat, lng, name) =>
                  addPoint.openForLocation(lat, lng, name)
                }
              />
            </div>

            <Divider />
            <div data-tour='costs'>
              <CostsSection
                lowVoltagePoleToPoleMaxLength={
                  limits.lowVoltagePoleToPoleMaxLength
                }
                lowVoltagePoleToTerminalMaxLength={
                  limits.lowVoltagePoleToTerminalMaxLength
                }
                lowVoltagePoleToTerminalMinLength={
                  limits.lowVoltagePoleToTerminalMinLength
                }
                highVoltagePoleToPoleLengthConstraint={
                  limits.highVoltagePoleToPoleLengthConstraint
                }
                highVoltagePoleToTerminalMaxLength={
                  limits.highVoltagePoleToTerminalMaxLength
                }
                highVoltagePoleToTerminalMinLength={
                  limits.highVoltagePoleToTerminalMinLength
                }
                onLowVoltagePoleToPoleChange={
                  limits.setLowVoltagePoleToPoleLengthConstraint
                }
                onLowVoltagePoleToTerminalChange={
                  limits.setLowVoltagePoleToTerminalLengthConstraint
                }
                onLowVoltagePoleToTerminalMinimumChange={
                  limits.setLowVoltagePoleToTerminalMinimumLength
                }
                onHighVoltagePoleToPoleChange={
                  limits.setHighVoltagePoleToPoleLengthConstraint
                }
                onHighVoltagePoleToTerminalChange={
                  limits.setHighVoltagePoleToTerminalLengthConstraint
                }
                onHighVoltagePoleToTerminalMinimumChange={
                  limits.setHighVoltagePoleToTerminalMinimumLength
                }
              />
            </div>

            <Divider />
            <div data-tour='solver'>
              <SolverSection
                solvers={catalog.solvers}
                selectedSolverName={catalog.selectedSolverName}
                onSolverChange={catalog.setSelectedSolverName}
                paramValues={catalog.paramValues}
                onParamChange={catalog.updateParam}
                useExistingPoles={useExistingPoles}
                onUseExistingPolesChange={setUseExistingPoles}
                poleCount={
                  miniGridNodes.filter((n) => n.type === 'pole').length
                }
                onRunSolver={solverActions.handleRunSolver}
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

            <Divider />
            <div className='space-y-6'>
              <div data-tour='export'>
                <ExportAndSummarySection
                  solverSnapshot={solverSnapshot}
                  costBreakdown={costBreakdown}
                  solverElapsedSeconds={solverElapsedSeconds}
                  solverOriginalCost={solverOriginalCost}
                  poleCost={poleCost}
                  lowVoltageCost={lowVoltageCost}
                  highVoltageCost={highVoltageCost}
                  onPoleCostChange={unitCosts.setPoleCost}
                  onLowVoltageCostChange={unitCosts.setLowVoltageCost}
                  onHighVoltageCostChange={unitCosts.setHighVoltageCost}
                  onRandomCosts={unitCosts.generateRandomCosts}
                  miniGridNodes={miniGridNodes}
                  allowDragTerminals={display.allowDragTerminals}
                  insertPolesOnDrag={display.insertPolesOnDrag}
                  onInsertPolesOnDragChange={display.setInsertPolesOnDrag}
                  onAllowDragTerminalsChange={display.setAllowDragTerminals}
                  showEdgeLengths={display.showEdgeLengths}
                  onShowEdgeLengthsChange={display.setShowEdgeLengths}
                  showMarkerLabels={display.showMarkerLabels}
                  onShowMarkerLabelsChange={display.setShowMarkerLabels}
                  onDownloadKml={downloadKml}
                  onDownloadExcel={downloadExcel}
                  computingMiniGrid={computingMiniGrid}
                  networkCheck={
                    <div data-tour='network-check'>
                      <NetworkValidationSection
                        nodes={miniGridNodes}
                        edges={miniGridEdges}
                        limits={limits.validationLimits}
                        onFocusNodes={focusNodes}
                      />
                    </div>
                  }
                />
              </div>

              <Divider />
              <div data-tour='saved'>
                <SavedGridsSection
                  savedRuns={savedRuns.savedRuns}
                  loadingSaved={savedRuns.loadingSaved}
                  onLoadRun={workspace.loadSavedRun}
                  onDeleteRun={savedRuns.deleteRun}
                  onSave={handleSaveToDatabase}
                  isAuthenticated={!!session?.user}
                  saving={computingMiniGrid}
                />
              </div>
            </div>
          </div>
        </SidebarDrawer>

        <MapControls
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onLocalOptimize={solverActions.handleLocalOptimization}
          onReconnectGraph={solverActions.handleReconnectGraph}
          onRestoreBaseline={workspace.handleRestoreBaseline}
          canRestoreBaseline={workspace.canRestoreBaseline}
          onReset={workspace.handleResetMap}
          onClear={workspace.handleClearMap}
          canClear={workspace.canClear && !loading}
          hasData={miniGridNodes.length > 0}
          isOptimizing={computingMiniGrid}
        />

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

      <AddPointDialog
        isOpen={addPoint.isAddPointDialogOpen}
        onOpenChange={addPoint.setIsAddPointDialogOpen}
        newPointDetails={addPoint.newPointDetails}
        onNewPointDetailsChange={addPoint.setNewPointDetails}
        onConfirm={addPoint.confirmNewPoint}
        hasSource={miniGridNodes.some((n) => n.type === 'source')}
      />
    </div>
  );
}
