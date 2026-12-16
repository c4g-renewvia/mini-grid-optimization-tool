'use client';

import { buildKml } from '@/lib/minigrid/kmlExport';
import { downloadBlob, todayStamp } from '@/lib/download';
import type { SolverSnapshot } from '@/components/minigrid-tool/export-summary/ExportSummary';
import type { MiniGridGraph } from '@/hooks/useMiniGridGraph';

interface Options {
  graph: MiniGridGraph;
  solverName: string;
  limits: {
    poleToPoleMax: number;
    poleToTerminalMax: number;
    poleToTerminalMin: number;
  };
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
}

/** KML and Excel downloads of the current network. */
export function useExport({
  graph,
  solverName,
  limits,
  poleCost,
  lowVoltageCost,
  highVoltageCost,
}: Options) {
  const {
    miniGridNodes,
    miniGridEdges,
    costBreakdown,
    solverOriginalCost,
    solverSnapshot,
  } = graph;

  const downloadKml = () => {
    const kml = buildKml({
      nodes: miniGridNodes,
      edges: miniGridEdges,
      costBreakdown,
      poleCost,
      lowVoltageCost,
      highVoltageCost,
    });
    downloadBlob(
      new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' }),
      `minigrid_${todayStamp()}.kml`
    );
  };

  const downloadExcel = async () => {
    const { buildWorkbook } =
      await import('@/components/minigrid-tool/export-summary/buildWorkbook');
    // Only compare against the solver's result while it still matches the baseline
    const baseline: SolverSnapshot | null =
      solverSnapshot &&
      Math.abs(solverSnapshot.total - solverOriginalCost) < 0.01
        ? solverSnapshot
        : null;

    const wb = await buildWorkbook({
      nodes: miniGridNodes,
      edges: miniGridEdges,
      solverName,
      limits,
      poleCost,
      lowVoltageCost,
      highVoltageCost,
      baseline,
      generatedAt: new Date(),
    });
    const buffer = await wb.xlsx.writeBuffer();
    downloadBlob(
      new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `minigrid_${todayStamp()}.xlsx`
    );
  };

  return { downloadKml, downloadExcel };
}
