'use client';

import React from 'react';
import SectionHeader from '../SectionHeader';
import ExportSummary, { type SolverSnapshot } from './ExportSummary';
import type { CostBreakdown, MiniGridNode } from '@/types/minigrid';

interface ExportAndSummarySectionProps {
  // ExportSummary props
  solverSnapshot?: SolverSnapshot | null;
  costBreakdown: CostBreakdown;
  solverOriginalCost: number;
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
  onPoleCostChange: (_value: number) => void;
  onLowVoltageCostChange: (_value: number) => void;
  onHighVoltageCostChange: (_value: number) => void;
  onRandomCosts: () => void;
  miniGridNodes: MiniGridNode[];
  solverElapsedSeconds: number | null;
  allowDragTerminals: boolean;
  onAllowDragTerminalsChange: (value: boolean) => void;
  insertPolesOnDrag: boolean;
  onInsertPolesOnDragChange: (_insert: boolean) => void;
  showEdgeLengths: boolean; // ← NEW
  onShowEdgeLengthsChange: (_show: boolean) => void; // ← NEW
  showMarkerLabels: boolean;
  onShowMarkerLabelsChange: (_show: boolean) => void;
  onDownloadKml: () => void;
  onDownloadExcel: () => void;
  computingMiniGrid: boolean;
  networkCheck?: React.ReactNode;
}

export default function ExportAndSummarySection({
  solverSnapshot,
  costBreakdown,
  solverOriginalCost,
  poleCost,
  lowVoltageCost,
  highVoltageCost,
  onPoleCostChange,
  onLowVoltageCostChange,
  onHighVoltageCostChange,
  onRandomCosts,
  miniGridNodes,
  solverElapsedSeconds,
  allowDragTerminals,
  showEdgeLengths,
  onShowEdgeLengthsChange,
  showMarkerLabels,
  onShowMarkerLabelsChange,
  onAllowDragTerminalsChange,
  insertPolesOnDrag,
  onInsertPolesOnDragChange,
  onDownloadKml,
  onDownloadExcel,
  computingMiniGrid,
  networkCheck,
}: ExportAndSummarySectionProps) {
  return (
    <section id='cost-summary' className='scroll-mt-4'>
      <SectionHeader
        step={4}
        title='Cost Summary'
        subtitle='Edit unit costs and see totals update live'
      />
      <ExportSummary
        solverSnapshot={solverSnapshot}
        costBreakdown={costBreakdown}
        solverOriginalCost={solverOriginalCost}
        poleCost={poleCost}
        lowVoltageCost={lowVoltageCost}
        highVoltageCost={highVoltageCost}
        onPoleCostChange={onPoleCostChange}
        onLowVoltageCostChange={onLowVoltageCostChange}
        onHighVoltageCostChange={onHighVoltageCostChange}
        onRandomCosts={onRandomCosts}
        miniGridNodes={miniGridNodes}
        solverElapsedSeconds={solverElapsedSeconds}
        allowDragTerminals={allowDragTerminals}
        onAllowDragTerminalsChange={onAllowDragTerminalsChange}
        insertPolesOnDrag={insertPolesOnDrag}
        onInsertPolesOnDragChange={onInsertPolesOnDragChange}
        showEdgeLengths={showEdgeLengths}
        onShowEdgeLengthsChange={onShowEdgeLengthsChange}
        showMarkerLabels={showMarkerLabels}
        onShowMarkerLabelsChange={onShowMarkerLabelsChange}
        onDownloadKml={onDownloadKml}
        onDownloadExcel={onDownloadExcel}
        computingMiniGrid={computingMiniGrid}
        networkCheck={networkCheck}
      />
    </section>
  );
}
