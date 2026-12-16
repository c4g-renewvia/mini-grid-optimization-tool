'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchSolvers as fetchSolversApi } from '@/lib/api/solver';
import { useToast } from '@/hooks/use-toast';
import type { ParamValues, Solvers } from '@/types/minigrid';
import { logger } from '@/lib/logger';

/** Accepts the several response shapes the solver backend has used. */
function extractSolvers(rawData: unknown): unknown[] {
  if (Array.isArray(rawData)) return rawData;
  const data = rawData as { solvers?: unknown; data?: unknown } | null;
  if (Array.isArray(data?.solvers)) return data.solvers;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

/** Available solvers, the current selection, and its parameter values. */
export function useSolverCatalog() {
  const { toast } = useToast();
  const [solvers, setSolvers] = useState<Solvers[]>([]);
  const [selectedSolverName, setSelectedSolverName] = useState(
    'DiskBasedSteinerSolver'
  );
  const [paramValues, setParamValues] = useState<ParamValues>({});
  // Set when a restored workspace supplies its own params, so they aren't reset to defaults
  const restoredSolverName = useRef<string | null>(null);

  const selectedSolver = solvers.find((s) => s.name === selectedSolverName);

  useEffect(() => {
    const fetchSolvers = async () => {
      try {
        const list = extractSolvers(
          await fetchSolversApi()
        ) as Partial<Solvers>[];
        setSolvers(
          list.map((s) => ({
            name: s.name || String(s),
            params: Array.isArray(s.params) ? s.params : [],
            info: s.info ?? null,
          }))
        );
      } catch (err) {
        logger.error('Failed to fetch solvers:', err);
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

    void fetchSolvers();
  }, [toast]);

  useEffect(() => {
    if (!selectedSolver) {
      // Params are reset whenever the selection changes
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setParamValues({});
      return;
    }

    if (restoredSolverName.current === selectedSolverName) {
      restoredSolverName.current = null;
      return;
    }

    const initial: ParamValues = {};
    selectedSolver.params.forEach((param) => {
      initial[param.name] = param.default;
    });
    setParamValues(initial);
  }, [selectedSolver, selectedSolverName]);

  const updateParam = useCallback(
    (paramName: string, value: unknown) => {
      const paramDef = selectedSolver?.params.find((p) => p.name === paramName);
      if (!paramDef) return;

      let parsedValue: string | number | boolean;
      if (paramDef.type === 'bool') {
        parsedValue = Boolean(value);
      } else if (paramDef.type === 'int' || paramDef.type === 'float') {
        parsedValue = Number(value);
        if (isNaN(parsedValue)) return;
      } else {
        parsedValue = String(value);
      }

      setParamValues((prev) => ({ ...prev, [paramName]: parsedValue }));
    },
    [selectedSolver]
  );

  const restoreSelection = useCallback(
    (solverName: string, params: Record<string, unknown>) => {
      restoredSolverName.current = solverName;
      setSelectedSolverName(solverName);
      setParamValues(params as ParamValues);
    },
    []
  );

  return {
    solvers,
    selectedSolverName,
    setSelectedSolverName,
    paramValues,
    updateParam,
    restoreSelection,
  };
}
