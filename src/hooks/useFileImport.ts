'use client';

import { useCallback, type ChangeEvent, type RefObject } from 'react';
import Papa from 'papaparse';

import { createEmptyCostBreakdown } from '@/lib/minigrid/costBreakdown';
import { parseCsvRows } from '@/lib/minigrid/csvParser';
import { parseKml } from '@/lib/minigrid/kmlParser';
import { generateTestNodes } from '@/lib/minigrid/testData';
import type { MiniGridGraph } from '@/hooks/useMiniGridGraph';
import type { BaselineLayout } from '@/hooks/useBaselineLayout';
import type { HistoryState } from '@/hooks/useMiniGridHistory';
import type { MiniGridNode } from '@/types/minigrid';
import { logger } from '@/lib/logger';

interface Options {
  graph: MiniGridGraph;
  shouldAutoFit: RefObject<boolean>;
  selectedCount: number;
  setAllowDragTerminals: (_allow: boolean) => void;
  setPoleCost: (_cost: number) => void;
  setLowVoltageCost: (_cost: number) => void;
  setHighVoltageCost: (_cost: number) => void;
  captureBaseline: (_layout: BaselineLayout) => void;
  saveState: (_state: HistoryState) => void;
}

/** Loading a network from a CSV/KML file or generating random test data. */
export function useFileImport({
  graph,
  shouldAutoFit,
  selectedCount,
  setAllowDragTerminals,
  setPoleCost,
  setLowVoltageCost,
  setHighVoltageCost,
  captureBaseline,
  saveState,
}: Options) {
  const {
    setMiniGridNodes,
    setMiniGridEdges,
    setOriginalMiniGridNodes,
    setOriginalFileName,
    setFileName,
    setCostBreakdown,
    setSolverOriginalCost,
    setError,
    setCalcError,
    setLoading,
  } = graph;

  const importKml = useCallback(
    (file: File) => {
      const reader = new FileReader();

      reader.onload = () => {
        try {
          const parsed = parseKml(reader.result as string);

          if (parsed.nodes.length === 0 && parsed.edges.length === 0) {
            setError('No valid data found in the KML file.');
            return;
          }

          const validNodes = parsed.nodes
            .filter((n) => !isNaN(n.lat) && !isNaN(n.lng))
            .map((n, idx) => ({ ...n, index: n.index >= 0 ? n.index : idx }));

          const originalPoints: MiniGridNode[] = validNodes
            .filter((n) => n.type !== 'pole')
            .map(({ index, name, type, lat, lng }) => ({
              index,
              name,
              type,
              lat,
              lng,
            }));

          const newCostBreakdown =
            parsed.costBreakdown ?? createEmptyCostBreakdown();
          newCostBreakdown.solverTerminalCount = validNodes.filter(
            (n) => n.type === 'terminal'
          ).length;

          setMiniGridNodes(validNodes);
          setMiniGridEdges(parsed.edges);
          setOriginalMiniGridNodes(originalPoints);
          setCostBreakdown(newCostBreakdown);
          setSolverOriginalCost(newCostBreakdown.grandTotal);

          // Restore per-unit costs if they were saved in the KML
          if (parsed.costBreakdown) {
            const cb = parsed.costBreakdown;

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
          const layout = {
            nodes: validNodes,
            edges: parsed.edges,
            costBreakdown: newCostBreakdown,
            solverOriginalCost: newCostBreakdown.grandTotal,
          };
          captureBaseline(layout);
          saveState({
            miniGridNodes: layout.nodes,
            miniGridEdges: layout.edges,
            costBreakdown: layout.costBreakdown,
            solverOriginalCost: layout.solverOriginalCost,
          });
        } catch (err) {
          setError('Error parsing KML file.');
          logger.error(err);
        } finally {
          setLoading(false);
        }
      };

      reader.onerror = () => {
        setError('Failed to read KML file.');
        setLoading(false);
      };
      reader.readAsText(file);
    },
    [
      captureBaseline,
      saveState,
      shouldAutoFit,
      setCostBreakdown,
      setError,
      setHighVoltageCost,
      setLoading,
      setLowVoltageCost,
      setMiniGridEdges,
      setMiniGridNodes,
      setOriginalMiniGridNodes,
      setPoleCost,
      setSolverOriginalCost,
    ]
  );

  const importCsv = useCallback(
    (file: File) => {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        transformHeader: (h) => h.trim().toLowerCase(),
        complete: (result) => {
          try {
            const parsedPoints = parseCsvRows(
              result.data as Record<string, string>[]
            );

            if (parsedPoints.length === 0) {
              setError(
                'No valid rows found. Expected columns: Name, Type (source/terminal), Latitude, Longitude.'
              );
              return;
            }

            setOriginalMiniGridNodes(parsedPoints);
            setMiniGridNodes(parsedPoints);
            shouldAutoFit.current = true;

            // A CSV has no poles or edges yet
            saveState({
              miniGridNodes: [],
              miniGridEdges: [],
              costBreakdown: createEmptyCostBreakdown(),
              solverOriginalCost: 0,
            });
          } catch (err) {
            setError('Error parsing CSV file.');
            logger.error(err);
          } finally {
            setLoading(false);
          }
        },
        error: (err) => {
          setError('Failed to read file.');
          logger.error(err);
          setLoading(false);
        },
      });
    },
    [
      saveState,
      shouldAutoFit,
      setError,
      setLoading,
      setMiniGridNodes,
      setOriginalMiniGridNodes,
    ]
  );

  const processFile = useCallback(
    (file: File) => {
      // Clear old visuals immediately; history is saved once parsing succeeds
      setMiniGridEdges([]);
      setMiniGridNodes([]);
      setCostBreakdown(createEmptyCostBreakdown());
      setCalcError(null);
      setError(null);
      setFileName(file.name);
      setOriginalFileName(file.name);
      setLoading(true);
      setSolverOriginalCost(0);

      if (file.name.toLowerCase().endsWith('.kml')) importKml(file);
      else importCsv(file);
    },
    [
      importCsv,
      importKml,
      setCalcError,
      setCostBreakdown,
      setError,
      setFileName,
      setLoading,
      setMiniGridEdges,
      setMiniGridNodes,
      setOriginalFileName,
      setSolverOriginalCost,
    ]
  );

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow uploading the same file name again
    if (!file) return;

    processFile(file);
    setAllowDragTerminals(true);
  };

  const handleDroppedFile = (file: File) => {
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
  };

  const handleGenerateTestData = () => {
    setLoading(true);
    setError(null);

    try {
      const nodes = generateTestNodes(selectedCount);
      const emptyCosts = createEmptyCostBreakdown();

      setMiniGridEdges([]);
      setSolverOriginalCost(0);
      setCalcError(null);
      setFileName(null);
      setOriginalMiniGridNodes(nodes);
      setMiniGridNodes(nodes);
      setCostBreakdown(emptyCosts);
      setAllowDragTerminals(true);
      shouldAutoFit.current = true;

      saveState({
        miniGridNodes: nodes,
        miniGridEdges: [],
        costBreakdown: emptyCosts,
        solverOriginalCost: 0,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate test data'
      );
      logger.error('Test data generation failed:', err);
    } finally {
      setLoading(false);
    }
  };

  return {
    processFile,
    handleFileUpload,
    handleDroppedFile,
    handleGenerateTestData,
  };
}
